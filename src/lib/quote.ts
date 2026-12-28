import { readNumber, totals, type Item } from './loads.ts';
import { needs } from './needs.ts';
import { PIN_ERROR, parsePin } from './pin.ts';

export const MAX_BILL_BYTES = 10 * 1024 * 1024;
export const MAX_ITEMS = 60;

export interface Quote {
  id: string;
  name: string;
  phone: string;
  phoneDigits: string;
  email: string;
  location: string;
  pin: string;
  need: string;
  items: Item[];
  totalWatts: number;
  unrated: number;
  billKwh: number | null;
  billAmount: number | null;
  billMonths: number | null;
  info: string;
}
export type Errors = Record<string, string>;

const text = (v: unknown, max: number) =>
  (typeof v === 'string' ? v : '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim().slice(0, max);

const inRange = (n: number | null, max: number) => n === null || (n > 0 && n <= max);

/** `row` is the position of the row that needs fixing, so the form can point at it. */
export function parseItems(raw: unknown): { items: Item[]; error?: string; row?: number } {
  let rows: unknown;
  try { rows = JSON.parse(String(raw ?? '[]')); } catch { return { items: [], error: 'We could not read your appliance list. Please try again.' }; }
  if (!Array.isArray(rows)) return { items: [], error: 'We could not read your appliance list. Please try again.' };
  if (rows.length > MAX_ITEMS) return { items: [], error: `List up to ${MAX_ITEMS} appliances. Put any others under additional information.` };
  const items: Item[] = [];
  for (const [at, row] of rows.entries()) {
    if (typeof row !== 'object' || row === null) continue;
    const r = row as Record<string, unknown>;
    const name = text(r.name, 100);
    const qty = readNumber(r.qty);
    const watts = readNumber(r.watts), amps = readNumber(r.amps), volts = readNumber(r.volts);
    const hours = readNumber(r.hours), btu = readNumber(r.btu);
    if (!name && qty === null && watts === null && amps === null && volts === null && hours === null && btu === null) continue;
    if (!name) return { items, error: 'One of your rows has no appliance name.', row: at };
    if (qty === null || !Number.isInteger(qty) || qty < 1 || qty > 999) return { items, error: `Enter how many you have of "${name}".`, row: at };
    if (!inRange(watts, 1_000_000) || !inRange(amps, 5_000) || !inRange(volts, 50_000)) return { items, error: `Check the power rating for "${name}", or leave it blank.`, row: at };
    if (!inRange(btu, 1_000_000)) return { items, error: `Check the BTU size for "${name}", or leave it blank.`, row: at };
    if (!inRange(hours, 24)) return { items, error: `Hours a day for "${name}" must be a number up to 24, or leave it blank.`, row: at };
    const use = r.use === 'day' || r.use === 'night' || r.use === 'mixed' ? r.use : null;
    const split = use === 'mixed' ? text(r.split, 200).replace(/\n+/g, ' ') : '';
    items.push({ name, qty, watts, amps, volts, btu, hours, use, split: split || null });
  }
  if (!items.length) return { items, error: 'Add at least one appliance.' };
  return { items };
}

export function parseQuote(form: FormData): { quote: Quote; errors: Errors; row?: number } {
  const errors: Errors = {};
  const name = text(form.get('name'), 100);
  if (!name) errors.name = 'Enter your name.';
  const phone = text(form.get('phone'), 40);
  const phoneDigits = phone.replace(/\D/g, '');
  if (phoneDigits.length < 7 || phoneDigits.length > 15) errors.phone = 'Enter a phone number we can reach you on.';
  const email = text(form.get('email'), 200);
  if (!/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/.test(email)) errors.email = 'Enter your email address, like name@example.com.';
  const pin = parsePin(text(form.get('pin'), 600));
  if (pin === null) errors.pin = PIN_ERROR;
  const { items, error, row } = parseItems(form.get('items'));
  if (error) errors.items = error;
  const billKwh = readNumber(form.get('bill_kwh'));
  if (!inRange(billKwh, 10_000_000)) errors.bill_kwh = 'Enter the kWh as a number, or leave it blank.';
  const billAmount = readNumber(form.get('bill_amount'));
  if (!inRange(billAmount, 100_000_000)) errors.bill_amount = 'Enter the price as a number, or leave it blank.';
  const months = form.get('bill_months');
  const needRaw = text(form.get('need'), 100);
  const t = totals(items);
  const idRaw = text(form.get('id'), 40);
  return {
    errors,
    row,
    quote: {
      id: /^[0-9a-f-]{36}$/i.test(idRaw) ? idRaw.toLowerCase() : crypto.randomUUID(),
      name, phone, phoneDigits, email, items,
      location: text(form.get('location'), 150),
      pin: pin ?? '',
      need: needs.includes(needRaw) ? needRaw : '',
      totalWatts: t.watts, unrated: t.unrated,
      billKwh, billAmount,
      billMonths: billKwh === null && billAmount === null ? null : months === '1' ? 1 : months === '2' ? 2 : null,
      info: text(form.get('info'), 5000),
    },
  };
}

/** The real file type from its first bytes. The name and claimed type are not trusted. */
export function sniff(b: Uint8Array): 'image/jpeg' | 'image/png' | 'application/pdf' | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 && b[4] === 0x0d && b[5] === 0x0a) return 'image/png';
  if (b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46 && b[4] === 0x2d) return 'application/pdf';
  return null;
}

export function makeRef(): string {
  const abc = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const out: string[] = [];
  while (out.length < 6) {
    for (const b of crypto.getRandomValues(new Uint8Array(12))) {
      if (b < abc.length * 8 && out.length < 6) out.push(abc[b % abc.length]!);
    }
  }
  return 'EQ-' + out.join('');
}
