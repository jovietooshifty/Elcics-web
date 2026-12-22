// Appliance load maths, shared by the quote form and the admin.
export interface Item {
  name: string;
  qty: number;
  watts: number | null;
  amps: number | null;
  volts: number | null;
  /** Air conditioner size in BTU an hour. */
  btu?: number | null;
  /** Estimated hours of use a day. Older saved requests don't have it. */
  hours?: number | null;
  /** When it is used, as the customer's estimate. */
  use?: 'day' | 'night' | 'mixed' | null;
  /** For mixed use: the customer's own words on how the use is split. */
  split?: string | null;
}

export const USE_LABELS = { day: 'Mostly daytime', night: 'Mostly night', mixed: 'Mixed day and night' } as const;
export const useLabel = (i: Item) => (i.use ? USE_LABELS[i.use] + (i.use === 'mixed' && i.split ? `: ${i.split}` : '') : '');

/** Rough electrical watts for each BTU an hour of air conditioner size (about 10 BTU per watt). */
export const BTU_PER_WATT = 10;

/** True when the watts only come from a BTU size, so they are an estimate. */
export const isEstimate = (i: Item) => i.watts === null && !(i.amps !== null && i.volts !== null) && !!i.btu;

/** Watts for one appliance, or null when there isn't enough information. */
export function eachWatts(i: Item): number | null {
  if (i.watts !== null) return i.watts;
  if (i.amps !== null && i.volts !== null) return i.amps * i.volts;
  if (i.btu) return i.btu / BTU_PER_WATT;
  return null;
}

/** kWh a day for one appliance line, or null when the rating or the hours are missing. */
export function dailyKwh(i: Item): number | null {
  const each = eachWatts(i);
  return each === null || !i.hours ? null : (each * i.qty * i.hours) / 1000;
}

/** Estimated kWh a day by when it is used, for the lines that have a rating and hours. */
export function dailyByUse(items: Item[]): Record<'day' | 'night' | 'mixed' | 'unsaid', number> {
  const out = { day: 0, night: 0, mixed: 0, unsaid: 0 };
  for (const i of items) {
    const k = dailyKwh(i);
    if (k !== null) out[i.use ?? 'unsaid'] += k;
  }
  return out;
}

/** Estimated kWh a day across the lines that have both a rating and hours, and how many lines that was. */
export function dailyTotal(items: Item[]): { kwh: number; counted: number } {
  let kwh = 0, counted = 0;
  for (const i of items) {
    const k = dailyKwh(i);
    if (k !== null) { kwh += k; counted++; }
  }
  return { kwh, counted };
}

export function totals(items: Item[]): { watts: number; unrated: number } {
  let watts = 0;
  let unrated = 0;
  for (const i of items) {
    const each = eachWatts(i);
    if (each === null) unrated++;
    else watts += each * i.qty;
  }
  return { watts, unrated };
}

/** Reads a typed number, allowing thousands commas. Returns null for blank, NaN for nonsense. */
export function readNumber(v: unknown): number | null {
  const s = String(v ?? '').replace(/,/g, '').trim();
  if (s === '') return null;
  return /^\d*\.?\d+$|^\d+\.$/.test(s) ? Number(s) : NaN;
}
