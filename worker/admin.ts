import { endSession, note, samePassword, signedIn, startSession, tooMany } from './auth.ts';
import { html, Safe } from './html.ts';
import { BTU_PER_WATT, dailyByUse, dailyKwh, dailyTotal, eachWatts, isEstimate, useLabel, type Item } from '../src/lib/loads.ts';
import { css } from './admin-css.ts';
import type { AppEnv } from './index.ts';

const MIN_PASSWORD = 12;
const PAGE = 50;
const STATUSES = { new: 'New', contacted: 'Contacted', quoted: 'Quoted', closed: 'Closed' } as const;
type Status = keyof typeof STATUSES;
const isStatus = (s: unknown): s is Status => typeof s === 'string' && Object.hasOwn(STATUSES, s);

interface Row {
  id: string; ref: string; created_at: number; status: Status; name: string; phone: string; phone_digits: string; email: string;
  location: string; pin?: string; need: string; items: string; item_count: number; total_watts: number; unrated: number;
  bill_kwh: number | null; bill_amount: number | null; bill_months: number | null;
  bill_key: string | null; bill_name: string | null; bill_type: string | null; bill_size: number | null; info: string; notes: string;
}

const num = (n: number, d = 2) => n.toLocaleString('en-US', { maximumFractionDigits: d });
export const power = (w: number) => (w >= 1000 ? `${num(w / 1000)}\u00a0kW` : `${num(w, 1)}\u00a0W`);
const fileSize = (b: number) => (b < 1_048_576 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${num(b / 1_048_576, 1)} MB`);
const when = (ms: number) => new Date(ms).toLocaleString('en-GB', { timeZone: 'America/Port_of_Spain', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true });

/** Full international digits. Seven digits are taken as a Trinidad and Tobago number. */
export function intl(digits: string): string {
  if (digits.length === 7) return `1868${digits}`;
  if (digits.length === 10) return `1${digits}`;
  return digits.replace(/^00/, '');
}

function page(title: string, body: Safe, opts: { status?: number; nav?: boolean; cookie?: string } = {}): Response {
  const nonce = crypto.randomUUID();
  const doc = html`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><title>${title} | ELCICS admin</title><style nonce="${nonce}">${new Safe(css)}</style></head><body>
<header class="top"><a class="mark" href="/admin">ELCICS <span>quote requests</span></a>${opts.nav === false ? '' : html`<form method="post" action="/admin/logout"><button class="link">Sign out</button></form>`}</header>
<main>${body}</main>
<script nonce="${nonce}">document.querySelector('[data-print]')?.addEventListener('click',()=>print());</script>
</body></html>`;
  const headers = new Headers({
    'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'same-origin', 'X-Robots-Tag': 'noindex',
    'Content-Security-Policy': `default-src 'none'; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}'; img-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'`,
  });
  if (opts.cookie) headers.set('Set-Cookie', opts.cookie);
  return new Response(doc.s, { status: opts.status ?? 200, headers });
}
const go = (to: string, cookie?: string) => new Response(null, { status: 303, headers: { Location: to, 'Cache-Control': 'no-store', ...(cookie ? { 'Set-Cookie': cookie } : {}) } });

const loginPage = (error = '', status = 200) => page('Sign in', html`<form class="card login" method="post" action="/admin/login">
<h1>Sign in</h1>${error && html`<p class="error" role="alert">${error}</p>`}
<label>Password<input type="password" name="password" autocomplete="current-password" required autofocus></label>
<button class="btn">Sign in</button></form>`, { status, nav: false });

export async function admin(req: Request, env: AppEnv): Promise<Response> {
  const url = new URL(req.url);
  const path = url.pathname.replace(/\/+$/, '');
  const post = req.method === 'POST';
  if (!post && req.method !== 'GET' && req.method !== 'HEAD') return new Response('Not allowed', { status: 405 });
  if (post && req.headers.get('Origin') !== url.origin) return new Response('Not allowed', { status: 403 });

  const password = env.ADMIN_PASSWORD ?? '';
  if (password.length < MIN_PASSWORD) {
    return page('Not set up', html`<div class="card login"><h1>Admin is not set up yet</h1><p>Add a secret named <b>ADMIN_PASSWORD</b> to the elcics-web worker in Cloudflare, at least ${MIN_PASSWORD} characters long. Then reload this page.</p></div>`, { status: 503, nav: false });
  }

  if (path === '/admin/login') {
    if (!post) return (await signedIn(env.DB, req, password)) ? go('/admin') : loginPage();
    if (await tooMany(env.DB, req, 'login', 8, 900_000)) return loginPage('Too many wrong passwords. Wait 15 minutes and try again.', 429);
    const given = (await req.formData()).get('password');
    if (typeof given !== 'string' || !(await samePassword(given, password))) {
      await note(env.DB, req, 'login');
      return loginPage('That password is not right.', 401);
    }
    return go('/admin', await startSession(env.DB, req, password));
  }

  if (!(await signedIn(env.DB, req, password))) return go('/admin/login');
  if (path === '/admin/logout') return post ? go('/admin/login', await endSession(env.DB, req, password)) : go('/admin');
  if (path === '/admin') return list(url, env);

  const m = /^\/admin\/q\/([0-9a-f-]{36})(?:\/(bill|delete))?$/.exec(path);
  const row = m && (await env.DB.prepare('SELECT * FROM quotes WHERE id = ?').bind(m[1]!).first<Row>());
  if (!m || !row) return page('Not found', html`<p class="back"><a href="/admin">All requests</a></p><h1>That request is not here</h1><p>It may have been deleted.</p>`, { status: 404 });

  if (m[2] === 'bill') return bill(row, url, env);
  if (m[2] === 'delete') {
    if (!post) return page(`Delete ${row.ref}`, html`<div class="card narrow"><h1>Delete this request?</h1><p>${row.name}, ${row.ref}. The details, loads, notes and uploaded bill are removed for good. This can't be undone.</p>
<form method="post" class="row"><button class="btn danger">Delete request</button><a class="btn ghost" href="/admin/q/${row.id}">Keep it</a></form></div>`);
    await env.DB.prepare('DELETE FROM quotes WHERE id = ?').bind(row.id).run();
    if (row.bill_key) await env.BILLS.delete(row.bill_key);
    return go('/admin');
  }
  if (post) {
    const form = await req.formData();
    const status = form.get('status');
    const notes = form.get('notes');
    if (!isStatus(status) || typeof notes !== 'string') return new Response('Bad request', { status: 400 });
    await env.DB.prepare('UPDATE quotes SET status = ?, notes = ? WHERE id = ?').bind(status, notes.slice(0, 10_000), row.id).run();
    return go(`/admin/q/${row.id}?saved=1`);
  }
  return detail(row, url.searchParams.has('saved'));
}

async function list(url: URL, env: AppEnv): Promise<Response> {
  const q = (url.searchParams.get('q') ?? '').trim().slice(0, 100);
  const status = url.searchParams.get('status');
  const at = Math.max(1, Math.floor(Number(url.searchParams.get('page'))) || 1);
  const where: string[] = [];
  const args: (string | number)[] = [];
  if (isStatus(status)) { where.push('status = ?'); args.push(status); }
  if (q) {
    // The database refuses LIKE patterns over 50 bytes, so a long search is cut to fit.
    const like = (s: string) => {
      let t = s;
      const make = () => `%${t.replace(/[\\%_]/g, '\\$&')}%`;
      while (new TextEncoder().encode(make()).length > 48) t = t.slice(0, -1);
      return make();
    };
    const digits = q.replace(/\D/g, '').slice(0, 40);
    where.push(`(name LIKE ? ESCAPE '\\' OR ref LIKE ? ESCAPE '\\' OR email LIKE ? ESCAPE '\\'${digits.length >= 3 ? ' OR phone_digits LIKE ?' : ''})`);
    args.push(like(q), like(q), like(q));
    if (digits.length >= 3) args.push(`%${digits}%`);
  }
  const sql = where.length ? ` WHERE ${where.join(' AND ')}` : '';
  const [rows, counts] = await Promise.all([
    env.DB.prepare(`SELECT * FROM quotes${sql} ORDER BY created_at DESC LIMIT ? OFFSET ?`).bind(...args, PAGE + 1, (at - 1) * PAGE).all<Row>(),
    env.DB.prepare('SELECT status, COUNT(*) AS n FROM quotes GROUP BY status').all<{ status: string; n: number }>(),
  ]);
  const n = (s: string) => counts.results.find((c) => c.status === s)?.n ?? 0;
  const all = counts.results.reduce((t, c) => t + c.n, 0);
  const more = rows.results.length > PAGE;
  const shown = rows.results.slice(0, PAGE);
  const link = (over: Record<string, string>) => {
    const p = new URLSearchParams();
    if (q) p.set('q', q);
    if (isStatus(status)) p.set('status', status);
    for (const [k, v] of Object.entries(over)) v ? p.set(k, v) : p.delete(k);
    const s = p.toString();
    return `/admin${s ? `?${s}` : ''}`;
  };
  const tab = (key: string, label: string, count: number) => html`<a href="${link({ status: key, page: '' })}"${(isStatus(status) ? status : '') === key ? new Safe(' aria-current="page"') : ''}>${label} <span>${num(count, 0)}</span></a>`;
  return page(n('new') ? `(${n('new')} new) Requests` : 'Requests', html`
<h1>Quote requests</h1>
<nav class="tabs" aria-label="Filter by status">${tab('', 'All', all)}${Object.entries(STATUSES).map(([k, v]) => tab(k, v, n(k)))}</nav>
<form class="search" method="get" action="/admin" role="search">${isStatus(status) ? html`<input type="hidden" name="status" value="${status}">` : ''}
<input type="search" name="q" value="${q}" aria-label="Search by name, phone, email or reference" placeholder="Name, phone, email or reference"><button class="btn small">Search</button></form>
${shown.length ? html`<div class="tablewrap"><table class="list"><thead><tr><th>Customer</th><th>Phone</th><th>Received</th><th class="r">Appliances</th><th class="r">Load</th><th>Bill</th><th>Status</th></tr></thead><tbody>
${shown.map((r) => html`<tr><td data-l="Customer"><a class="who" href="/admin/q/${r.id}">${r.name}</a><small>${r.ref}${r.location ? `, ${r.location}` : ''}</small></td>
<td data-l="Phone"><a href="tel:+${intl(r.phone_digits)}">${r.phone}</a></td><td data-l="Received">${when(r.created_at)}</td>
<td data-l="Appliances" class="r">${r.item_count}</td><td data-l="Load" class="r">${r.total_watts ? power(r.total_watts) : 'No ratings'}${r.total_watts && r.unrated ? html`<small>${r.unrated} not rated</small>` : ''}</td>
<td data-l="Bill">${r.bill_key ? 'Uploaded' : r.bill_kwh !== null || r.bill_amount !== null ? 'Typed' : 'None'}</td><td data-l="Status"><span class="st ${r.status}">${STATUSES[r.status]}</span></td></tr>`)}
</tbody></table></div>` : html`<p class="empty">${q || isStatus(status) ? html`Nothing matches. <a href="/admin">Show all requests</a>` : 'No requests yet. They appear here as soon as someone sends the quote form.'}</p>`}
${at > 1 || more ? html`<nav class="pager" aria-label="Pages">${at > 1 ? html`<a href="${link({ page: at > 2 ? String(at - 1) : '' })}">Newer</a>` : ''}${more ? html`<a href="${link({ page: String(at + 1) })}">Older</a>` : ''}</nav>` : ''}`);
}

function rating(i: Item): string {
  const parts: string[] = [];
  if (i.watts !== null) parts.push(`${num(i.watts)} W`);
  if (i.amps !== null) parts.push(`${num(i.amps)} A`);
  if (i.volts !== null) parts.push(`${num(i.volts)} V`);
  if (i.btu) parts.push(`${num(i.btu)} BTU`);
  return parts.join(' × ');
}

function detail(r: Row, saved: boolean): Response {
  const items = JSON.parse(r.items) as Item[];
  const day = dailyTotal(items);
  const by = dailyByUse(items);
  const tel = intl(r.phone_digits);
  const months = r.bill_months ? ` for ${r.bill_months === 1 ? 'one month' : 'two months'}` : '';
  const typed = [r.bill_kwh !== null && `${num(r.bill_kwh)} kWh${months}`, r.bill_amount !== null && `TT$${r.bill_amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}${months}`].filter(Boolean);
  const perDay = r.bill_kwh !== null && r.bill_months ? r.bill_kwh / (r.bill_months * 30.4) : null;
  return page(`${r.name}, ${r.ref}`, html`
<p class="back"><a href="/admin">All requests</a></p>
${saved ? html`<p class="ok" role="status">Saved.</p>` : ''}
<div class="head"><div><h1>${r.name}</h1><p class="sub">${r.ref}, received ${when(r.created_at)}</p></div><button class="btn ghost small" type="button" data-print>Print</button></div>
<div class="cols"><div>
<section class="card"><h2>Contact</h2><dl>
<dt>Phone</dt><dd class="phones"><a href="tel:+${tel}">${r.phone}</a> <a class="wa" href="https://wa.me/${tel}" rel="noreferrer">Open in WhatsApp</a></dd>
<dt>Email</dt><dd><a href="mailto:${r.email}">${r.email}</a></dd>
${r.location ? html`<dt>Location</dt><dd>${r.location}</dd>` : ''}${r.pin?.startsWith('https://') ? html`<dt>Pin</dt><dd><a href="${r.pin}" target="_blank" rel="noreferrer noopener">Open in maps</a></dd>` : ''}${r.need ? html`<dt>Needs</dt><dd>${r.need}</dd>` : ''}</dl></section>
<section class="card"><h2>Loads</h2>
<div class="tablewrap"><table class="loads"><thead><tr><th>Appliance</th><th class="r">Quantity</th><th>Rating given</th><th class="r">Hours a day</th><th class="r">Each</th><th class="r">Total</th><th class="r">kWh a day</th></tr></thead><tbody>
${items.map((i) => { const w = eachWatts(i), k = dailyKwh(i), est = isEstimate(i) ? '≈ ' : ''; return html`<tr><td data-l="Appliance"><span>${i.name}${useLabel(i) ? html`<br><span class="muted">${useLabel(i)}</span>` : ''}</span></td><td data-l="Quantity" class="r">${i.qty}</td><td data-l="Rating given">${rating(i) || 'None'}</td><td data-l="Hours a day" class="r">${i.hours ? num(i.hours, 1) : 'Not given'}</td>${w === null ? html`<td data-l="Total" class="r need" colspan="2">Needs rating</td>` : html`<td data-l="Each" class="r">${est}${power(w)}</td><td data-l="Total" class="r">${est}${power(w * i.qty)}</td>`}<td data-l="kWh a day" class="r">${k === null ? 'None' : est + num(k, 1)}</td></tr>`; })}
</tbody><tfoot><tr><th scope="row" colspan="5">Total if everything is on at once</th><td class="r">${r.total_watts ? power(r.total_watts) : 'Unknown'}</td><td class="r">${day.counted ? num(day.kwh, 1) : 'None'}</td></tr></tfoot></table></div>
${day.counted ? html`<p class="muted">Energy a day counts ${day.counted} of ${items.length} ${items.length === 1 ? 'appliance' : 'appliances'}: only those with both a rating and hours of use.</p>` : ''}
${day.counted && items.some((i) => i.use) ? html`<p class="muted">By when it is used, from the customer's own estimates: daytime ${num(by.day, 1)} kWh, night ${num(by.night, 1)} kWh, mixed ${num(by.mixed, 1)} kWh${by.unsaid ? `, not said ${num(by.unsaid, 1)} kWh` : ''}. Mixed use is explained in the notes under each appliance.</p>` : ''}
${items.some(isEstimate) ? html`<p class="muted">≈ marks a size worked out from BTU at about ${BTU_PER_WATT} BTU per watt. It is a rough guide, so check it against the nameplate.</p>` : ''}
${r.unrated ? html`<p class="warn">${r.unrated} of ${items.length} ${items.length === 1 ? 'appliance' : 'appliances'} ${r.unrated === 1 ? 'has' : 'have'} no usable rating and ${r.unrated === 1 ? 'is' : 'are'} not in the total.</p>` : ''}</section>
<section class="card"><h2>Additional information</h2>${r.info ? html`<p class="pre">${r.info}</p>` : html`<p class="muted">Nothing added.</p>`}</section>
</div><div>
<section class="card"><h2>Electricity bill</h2>
${typed.length ? html`<p class="big">${typed.map((t, i) => html`${i ? new Safe('<br>') : ''}${t}`)}</p>${perDay !== null ? html`<p class="muted">About ${num(perDay, 1)} kWh a day</p>` : ''}` : ''}
${r.bill_key ? html`${r.bill_type?.startsWith('image/') ? html`<a href="/admin/q/${r.id}/bill"><img class="billimg" src="/admin/q/${r.id}/bill" alt="Uploaded electricity bill"></a>` : ''}
<p class="row"><a class="btn small" href="/admin/q/${r.id}/bill" target="_blank">Open bill</a><a class="btn ghost small" href="/admin/q/${r.id}/bill?download=1">Download</a></p><p class="muted">${r.bill_name}, ${fileSize(r.bill_size ?? 0)}</p>` : typed.length ? html`<p class="muted">No file uploaded.</p>` : html`<p class="muted">No bill given.</p>`}</section>
<form class="card noprint" method="post" action="/admin/q/${r.id}"><h2>Follow-up</h2>
<label>Status<select name="status">${Object.entries(STATUSES).map(([k, v]) => html`<option value="${k}"${k === r.status ? new Safe(' selected') : ''}>${v}</option>`)}</select></label>
<label>Private notes<textarea name="notes" rows="5" maxlength="10000">
${r.notes}</textarea></label><button class="btn">Save</button></form>
<p class="noprint del"><a href="/admin/q/${r.id}/delete">Delete this request</a></p>
</div></div>`);
}

async function bill(r: Row, url: URL, env: AppEnv): Promise<Response> {
  const body = r.bill_key ? await env.BILLS.get(r.bill_key, 'stream') : null;
  if (!body || !r.bill_type) return page('No bill', html`<p class="back"><a href="/admin/q/${r.id}">Back to the request</a></p><h1>No bill file here</h1><p>If it was sent in the last minute, wait a moment and reload.</p>`, { status: 404 });
  const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'application/pdf': 'pdf' }[r.bill_type] ?? 'bin';
  return new Response(body, {
    headers: {
      'Content-Type': r.bill_type, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'X-Robots-Tag': 'noindex',
      'Content-Disposition': `${url.searchParams.has('download') ? 'attachment' : 'inline'}; filename="${r.ref}-bill.${ext}"`,
    },
  });
}
