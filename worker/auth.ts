const enc = new TextEncoder();
const DAY = 86_400_000;
export const SESSION_DAYS = 7;
const COOKIE = '__Host-elcics_admin';
const COOKIE_LOCAL = 'elcics_admin';

export async function sha256(s: string): Promise<ArrayBuffer> {
  return crypto.subtle.digest('SHA-256', enc.encode(s));
}
export async function hex(s: string): Promise<string> {
  return [...new Uint8Array(await sha256(s))].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function samePassword(given: string, real: string): Promise<boolean> {
  const [a, b] = await Promise.all([sha256(given), sha256(real)]);
  return crypto.subtle.timingSafeEqual(a, b);
}

/** A scrambled, daily-changing stand-in for the visitor's address. */
async function who(req: Request): Promise<string> {
  const ip = req.headers.get('CF-Connecting-IP') ?? 'local';
  return (await hex(`${new Date().toISOString().slice(0, 10)}|${ip}`)).slice(0, 32);
}
export async function tooMany(db: D1Database, req: Request, kind: string, max: number, withinMs: number): Promise<boolean> {
  const row = await db.prepare('SELECT COUNT(*) AS n FROM attempts WHERE kind = ? AND who = ? AND at > ?')
    .bind(kind, await who(req), Date.now() - withinMs).first<{ n: number }>();
  return (row?.n ?? 0) >= max;
}
export async function note(db: D1Database, req: Request, kind: string): Promise<void> {
  await db.prepare('INSERT INTO attempts (kind, who, at) VALUES (?, ?, ?)').bind(kind, await who(req), Date.now()).run();
}
/** Daily: forget old attempts and expired sign-ins. */
export async function tidy(db: D1Database): Promise<void> {
  const now = Date.now();
  await db.batch([
    db.prepare('DELETE FROM attempts WHERE at < ?').bind(now - DAY),
    db.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(now),
  ]);
}

const isHttps = (req: Request) => new URL(req.url).protocol === 'https:';
function token(req: Request): string | null {
  const name = isHttps(req) ? COOKIE : COOKIE_LOCAL;
  for (const part of (req.headers.get('Cookie') ?? '').split(';')) {
    const [k, v] = part.trim().split('=');
    if (k === name && v) return v;
  }
  return null;
}
function cookie(req: Request, value: string, maxAge: number): string {
  const https = isHttps(req);
  return `${https ? COOKIE : COOKIE_LOCAL}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${https ? '; Secure' : ''}`;
}

export async function startSession(db: D1Database, req: Request, password: string): Promise<string> {
  const t = [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, '0')).join('');
  // The password is part of the stored hash, so changing it signs everyone out.
  await db.prepare('INSERT INTO sessions (token_hash, expires_at) VALUES (?, ?)').bind(await hex(`${t}|${password}`), Date.now() + SESSION_DAYS * DAY).run();
  return cookie(req, t, SESSION_DAYS * 86_400);
}
export async function signedIn(db: D1Database, req: Request, password: string): Promise<boolean> {
  const t = token(req);
  if (!t || !/^[0-9a-f]{64}$/.test(t)) return false;
  const row = await db.prepare('SELECT 1 AS ok FROM sessions WHERE token_hash = ? AND expires_at > ?')
    .bind(await hex(`${t}|${password}`), Date.now()).first();
  return row !== null;
}
export async function endSession(db: D1Database, req: Request, password: string): Promise<string> {
  const t = token(req);
  if (t) await db.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await hex(`${t}|${password}`)).run();
  return cookie(req, '', 0);
}
