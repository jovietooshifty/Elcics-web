import { test } from 'node:test';
import assert from 'node:assert/strict';
import { eachWatts, readNumber, totals } from '../src/lib/loads.ts';
import { parsePin } from '../src/lib/pin.ts';
import { makeRef, parseItems, parseQuote, sniff } from '../src/lib/quote.ts';
import { html } from '../worker/html.ts';

const row = (o: object) => ({ name: 'AC', qty: '1', watts: '', amps: '', volts: '', btu: '', hours: '', use: '', split: '', ...o });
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
  const { quote, errors } = parseQuote(form({ bill_kwh: '1,200', bill_months: '2', need: 'Off grid system' }));
  assert.deepEqual(errors, {});
  assert.equal(quote.totalWatts, 900);
  assert.equal(quote.billKwh, 1200);
  assert.equal(quote.billMonths, 2);
  assert.equal(quote.phoneDigits, '8685550100');
  assert.equal(quote.need, 'Off grid system');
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

test('hours a day are optional, limited to 24, and feed a daily kWh estimate', async () => {
  const { dailyKwh, dailyTotal } = await import('../src/lib/loads.ts');
  const ok = parseItems(JSON.stringify([row({ watts: '1000', qty: '2', hours: '5' }), row({ name: 'Lamp', watts: '', hours: '' })]));
  assert.equal(ok.error, undefined);
  assert.equal(ok.items[0].hours, 5);
  assert.equal(ok.items[1].hours, null);
  assert.equal(dailyKwh(ok.items[0]), 10);
  assert.deepEqual(dailyTotal(ok.items), { kwh: 10, counted: 1 });
  for (const bad of ['25', '0', 'abc', '-3']) {
    const r = parseItems(JSON.stringify([row({ watts: '900', hours: bad })]));
    assert.match(r.error ?? '', /Hours a day/, bad);
    assert.equal(r.row, 0);
  }
});

test('an air conditioner size in BTU gives a marked estimate in watts', async () => {
  const { isEstimate } = await import('../src/lib/loads.ts');
  const r = parseItems(JSON.stringify([row({ name: 'AC', btu: '12,000', hours: '8' }), row({ name: 'Other AC', btu: '12000', watts: '1100' })]));
  assert.equal(r.error, undefined);
  assert.equal(eachWatts(r.items[0]), 1200);
  assert.equal(isEstimate(r.items[0]), true);
  assert.equal(eachWatts(r.items[1]), 1100, 'a real rating beats the BTU estimate');
  assert.equal(isEstimate(r.items[1]), false);
  assert.match(parseItems(JSON.stringify([row({ btu: 'big' })])).error ?? '', /BTU/);
});

test('time of use is day, night or mixed, and only mixed keeps the explanation', async () => {
  const { useLabel, dailyByUse } = await import('../src/lib/loads.ts');
  const r = parseItems(JSON.stringify([
    row({ name: 'Pool pump', watts: '1000', hours: '4', use: 'day', split: 'ignored' }),
    row({ name: 'Heater', watts: '500', hours: '2', use: 'night' }),
    row({ name: 'AC', watts: '1000', hours: '8', use: 'mixed', split: '  3 hours in the day,\n5 at night  ' }),
    row({ name: 'Fan', watts: '100', hours: '10', use: 'whenever' }),
  ]));
  assert.equal(r.error, undefined);
  assert.deepEqual(r.items.map((i) => i.use), ['day', 'night', 'mixed', null]);
  assert.deepEqual(r.items.map((i) => i.split), [null, null, '3 hours in the day, 5 at night', null]);
  assert.equal(useLabel(r.items[2]), 'Mixed day and night: 3 hours in the day, 5 at night');
  assert.equal(useLabel(r.items[3]), '');
  assert.deepEqual(dailyByUse(r.items), { day: 4, night: 1, mixed: 8, unsaid: 1 });
});

test('pin location is optional, and only map links or coordinates are kept', () => {
  assert.equal(parsePin(''), '');
  assert.equal(parsePin('   '), '');
  assert.equal(parsePin('https://maps.app.goo.gl/AbC123xyz'), 'https://maps.app.goo.gl/AbC123xyz');
  assert.equal(parsePin('maps.app.goo.gl/AbC123xyz'), 'https://maps.app.goo.gl/AbC123xyz');
  assert.equal(parsePin('http://www.google.com/maps/place/Couva/@10.4,-61.4,15z'), 'https://www.google.com/maps/place/Couva/@10.4,-61.4,15z');
  assert.equal(parsePin('https://maps.google.com/?q=10.5,-61.4'), 'https://maps.google.com/?q=10.5,-61.4');
  assert.equal(parsePin('10.5167, -61.4167'), 'https://www.google.com/maps?q=10.5167,-61.4167');
  assert.equal(parsePin('(10.5167 -61.4167)'), 'https://www.google.com/maps?q=10.5167,-61.4167');
  for (const bad of ['javascript:alert(1)', 'https://evil.example.com/maps', 'https://www.google.com/search?q=x', 'https://user:pw@maps.app.goo.gl/x', 'my house near the church', '95, 10', '10, 190', 'https://maps.app.goo.gl/' + 'a'.repeat(500), 'data:text/html,hi']) {
    assert.equal(parsePin(bad), null, bad);
  }
});

test('the form keeps a good pin, drops a blank one and rejects a bad one', () => {
  assert.equal(parseQuote(form({ pin: 'https://maps.app.goo.gl/AbC123' })).quote.pin, 'https://maps.app.goo.gl/AbC123');
  const blank = parseQuote(form({}));
  assert.equal(blank.quote.pin, '');
  assert.equal(blank.errors.pin, undefined);
  assert.match(parseQuote(form({ pin: 'javascript:alert(1)' })).errors.pin!, /Google Maps/);
});
