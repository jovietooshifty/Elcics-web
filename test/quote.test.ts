import { test } from 'node:test';
import assert from 'node:assert/strict';
import { eachWatts, readNumber, totals } from '../src/lib/loads.ts';
import { makeRef, parseItems, parseQuote, sniff } from '../src/lib/quote.ts';
import { html } from '../worker/html.ts';

const row = (o: object) => ({ name: 'AC', qty: '1', watts: '', amps: '', volts: '', ...o });
const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries({ name: 'Ann', phone: '868-555-0100', email: 'ann@example.com', items: JSON.stringify([row({ watts: '900' })]), ...o })) f.set(k, v);
  return f;
};

test('watts come from watts, or amps times volts, or stay unknown', () => {
  const i = { name: 'x', qty: 2, watts: null, amps: null, volts: null };
  assert.equal(eachWatts({ ...i, watts: 900 }), 900);
  assert.equal(eachWatts({ ...i, amps: 10, volts: 230 }), 2300);
  assert.equal(eachWatts({ ...i, amps: 10 }), null);
  assert.equal(eachWatts({ ...i, volts: 115 }), null);
  assert.deepEqual(totals([{ ...i, watts: 900 }, { ...i, amps: 10, volts: 230 }, i]), { watts: 6400, unrated: 1 });
});

test('numbers are read the way people type them', () => {
  assert.equal(readNumber('1,250.50'), 1250.5);
  assert.equal(readNumber(' '), null);
  assert.equal(readNumber(undefined), null);
  for (const bad of ['abc', '-5', '1e9', '12 kW', '0x10']) assert.ok(Number.isNaN(readNumber(bad)), bad);
});

test('appliance list: blank rows are skipped, incomplete rows are reported', () => {
  assert.equal(parseItems(JSON.stringify([row({}), row({ name: '', qty: '' })])).items.length, 1);
  assert.match(parseItems('[]').error!, /at least one/);
  assert.match(parseItems('nope').error!, /could not read/);
  assert.match(parseItems('{"a":1}').error!, /could not read/);
  assert.match(parseItems(JSON.stringify([row({ qty: '' })])).error!, /how many/);
  assert.match(parseItems(JSON.stringify([row({ qty: '1.5' })])).error!, /how many/);
  assert.match(parseItems(JSON.stringify([row({ qty: '0' })])).error!, /how many/);
  assert.match(parseItems(JSON.stringify([row({ name: '' })])).error!, /no appliance name/);
  assert.match(parseItems(JSON.stringify([row({ watts: 'lots' })])).error!, /power rating/);
  assert.match(parseItems(JSON.stringify(Array(61).fill(row({})))).error!, /up to 60/);
});

test('a complete request has no errors', () => {
  const { quote, errors } = parseQuote(form({ bill_kwh: '1,200', bill_months: '2', need: 'Off-grid system' }));
  assert.deepEqual(errors, {});
  assert.equal(quote.totalWatts, 900);
  assert.equal(quote.billKwh, 1200);
  assert.equal(quote.billMonths, 2);
  assert.equal(quote.phoneDigits, '8685550100');
  assert.equal(quote.need, 'Off-grid system');
});

test('contact details are required and checked', () => {
  const { errors } = parseQuote(form({ name: ' ', phone: '12', email: 'ann@' }));
  assert.deepEqual(Object.keys(errors).sort(), ['email', 'name', 'phone']);
  assert.ok(parseQuote(form({ bill_kwh: 'x' })).errors.bill_kwh);
  assert.ok(parseQuote(form({ bill_amount: '-1' })).errors.bill_amount);
  assert.equal(parseQuote(form({ bill_months: '2' })).quote.billMonths, null);
  assert.equal(parseQuote(form({ need: 'made up' })).quote.need, '');
});

test('bill type is taken from the file contents', () => {
  const b = (...n: number[]) => new Uint8Array([...n, 0, 0, 0, 0, 0, 0, 0, 0]);
  assert.equal(sniff(b(0xff, 0xd8, 0xff)), 'image/jpeg');
  assert.equal(sniff(b(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a)), 'image/png');
  assert.equal(sniff(new TextEncoder().encode('%PDF-1.7')), 'application/pdf');
  assert.equal(sniff(new TextEncoder().encode('<html>')), null);
  assert.equal(sniff(new Uint8Array()), null);
});

test('references are readable', () => {
  for (let i = 0; i < 200; i++) assert.match(makeRef(), /^EQ-[A-HJKMNP-Z2-9]{6}$/);
});

test('customer text is escaped in the admin', () => {
  assert.equal(html`<p>${'<script>"x"</script>'}</p>`.s, '<p>&#60;script&#62;&#34;x&#34;&#60;/script&#62;</p>');
  assert.equal(html`${[html`<b>${'&'}</b>`, 0, null, false]}`.s, '<b>&#38;</b>0');
});
