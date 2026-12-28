import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseQuote } from '../src/lib/quote.ts';
import { confirmation, sendConfirmation } from '../worker/email.ts';

const quote = (o: Record<string, string> = {}) => {
  const f = new FormData();
  const items = [{ name: 'Air <b>conditioner</b>', qty: '2', watts: '900', amps: '', volts: '' }, { name: 'Pool pump', qty: '1', watts: '', amps: '', volts: '' }];
  for (const [k, v] of Object.entries({ name: 'Ann <script>x</script> Lee', phone: '868-555-0100', email: 'ann@example.com', items: JSON.stringify(items), bill_kwh: '420', bill_months: '1', info: 'Pump runs 6 hours', ...o })) f.set(k, v);
  return parseQuote(f).quote;
};

test('the email lists everything the customer gave and says we will reply', () => {
  const m = confirmation(quote(), 'EQ-ABC123', { name: 'bill.pdf', size: 2048 });
  assert.match(m.subject, /EQ-ABC123/);
  assert.match(m.html, /to be confirmed/); assert.match(m.text, /to be confirmed/);
  for (const s of ['868-555-0100', 'ann@example.com', '1.8\u00a0kW', '420 kWh for one month', 'bill.pdf (2 KB)', 'Pump runs 6 hours', 'shortly']) {
    assert.ok(m.html.includes(s) && m.text.includes(s), s);
  }
});

test('customer text can never become markup in the email', () => {
  const m = confirmation(quote(), 'EQ-ABC123', null);
  assert.ok(!m.html.includes('<script>') && !m.html.includes('<b>conditioner'));
  assert.ok(m.html.includes('&#60;script&#62;'));
});

test('nothing is sent until the key is set, and a failing mailer never throws', async () => {
  let calls = 0;
  const ok = async () => { calls++; return new Response('{}', { status: 200 }); };
  assert.match(await sendConfirmation({ MAIL_FROM: 'a@b.c' }, quote(), 'EQ-1', null, ok as typeof fetch), /skipped/);
  assert.equal(calls, 0);
  const env = { RESEND_API_KEY: 'k', MAIL_FROM: 'ELCICS <q@b.c>', MAIL_REPLY_TO: 'i@b.c' };
  let sent: { url: string; body: any; headers: any } | null = null;
  const spy = async (url: string, init: any) => { sent = { url, body: JSON.parse(init.body), headers: init.headers }; return new Response('{}', { status: 200 }); };
  assert.equal(await sendConfirmation(env, quote(), 'EQ-1', null, spy as unknown as typeof fetch), 'sent');
  assert.equal(sent!.body.to[0], 'ann@example.com');
  assert.equal(sent!.body.reply_to, 'i@b.c');
  assert.equal(sent!.headers.Authorization, 'Bearer k');
  const bad = async () => new Response('domain not verified for ann@example.com', { status: 403 });
  const r = await sendConfirmation(env, quote(), 'EQ-1', null, bad as typeof fetch);
  assert.match(r, /^failed: 403/); assert.ok(!r.includes('ann@example.com'));
  const boom = async () => { throw new Error('network down'); };
  assert.match(await sendConfirmation(env, quote(), 'EQ-1', null, boom as typeof fetch), /network down/);
});

test('the email shows the pin location as a link, and leaves it out when there is none', () => {
  const m = confirmation(quote({ pin: 'https://maps.app.goo.gl/AbC123' }), 'EQ-ABC123', null);
  assert.ok(m.html.includes('href="https://maps.app.goo.gl/AbC123"') && m.html.includes('Pin location'));
  assert.ok(m.text.includes('Pin location: https://maps.app.goo.gl/AbC123'));
  const none = confirmation(quote(), 'EQ-ABC123', null);
  assert.ok(!none.html.includes('Pin location') && !none.text.includes('Pin location'));
});
