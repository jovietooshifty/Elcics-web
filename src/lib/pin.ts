// The pin location on the quote form: a link from a maps app, or a latitude and longitude.
// It is shown to staff as a link, so only web links to known map sites are kept.

export const MAX_PIN = 500;
export const PIN_ERROR = 'Paste a link from Google Maps, or leave this blank.';

const mapHosts = [/(^|\.)goo\.gl$/, /(^|\.)waze\.com$/, /^maps\.apple\.com$/, /(^|\.)what3words\.com$/, /^w3w\.co$/, /(^|\.)openstreetmap\.org$/, /^plus\.codes$/];

function isMapSite(u: URL): boolean {
  const host = u.hostname.toLowerCase();
  if (/(^|\.)google\.[a-z.]+$/.test(host)) return host.startsWith('maps.') || u.pathname.startsWith('/maps');
  return mapHosts.some((re) => re.test(host));
}

/** Returns the cleaned link, '' when nothing was entered, or null when it is not a usable pin. */
export function parsePin(raw: string): string | null {
  const v = raw.trim();
  if (!v) return '';
  if (v.length > MAX_PIN) return null;
  const pair = /^\(?\s*(-?\d{1,2}(?:\.\d+)?)\s*[, ]\s*(-?\d{1,3}(?:\.\d+)?)\s*\)?$/.exec(v);
  if (pair) {
    const lat = Number(pair[1]), lng = Number(pair[2]);
    if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
    return `https://www.google.com/maps?q=${lat},${lng}`;
  }
  if (/\s/.test(v)) return null;
  let u: URL;
  try { u = new URL(/^https?:\/\//i.test(v) ? v : /^[\w.-]+\.[a-z]{2,}(\/|$)/i.test(v) ? `https://${v}` : ''); } catch { return null; }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  if (u.username || u.password) return null;
  if (!isMapSite(u)) return null;
  u.protocol = 'https:';
  return u.href.length <= MAX_PIN ? u.href : null;
}

/** A link for the pin of the place the browser is at now. */
export const pinFromPosition = (lat: number, lng: number) => `https://www.google.com/maps?q=${lat.toFixed(6)},${lng.toFixed(6)}`;
