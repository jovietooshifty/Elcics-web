// Appliance load maths, shared by the quote form and the admin.
export interface Item {
  name: string;
  qty: number;
  watts: number | null;
  amps: number | null;
  volts: number | null;
}

/** Watts for one appliance, or null when there isn't enough information. */
export function eachWatts(i: Item): number | null {
  if (i.watts !== null) return i.watts;
  if (i.amps !== null && i.volts !== null) return i.amps * i.volts;
  return null;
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
