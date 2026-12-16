// Tagged template that escapes every value, so customer text can never become page code.
export class Safe { readonly s: string; constructor(s: string) { this.s = s; } }
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const show = (v: unknown): string =>
  v instanceof Safe ? v.s : Array.isArray(v) ? v.map(show).join('') : v === null || v === undefined || v === false ? '' : esc(String(v));
export function html(parts: TemplateStringsArray, ...vals: unknown[]): Safe {
  return new Safe(parts.reduce((out, p, i) => out + p + (i < vals.length ? show(vals[i]) : ''), ''));
}
