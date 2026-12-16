import { admin } from './admin.ts';
import { note, tidy, tooMany } from './auth.ts';
import { makeRef, MAX_BILL_BYTES, parseQuote, sniff, type Errors } from '../src/lib/quote.ts';

// The password may not be set yet, and the admin handles that case.
export type AppEnv = Omit<Env, 'ADMIN_PASSWORD'> & { ADMIN_PASSWORD?: string };

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });

const CALL = 'Please call us on (868) 682-1490.';

async function submit(req: Request, env: AppEnv): Promise<Response> {
  if (req.method !== 'POST') return json({ error: 'Not found' }, 404);
  const origin = req.headers.get('Origin');
  if (origin && origin !== new URL(req.url).origin) return json({ error: 'Not allowed' }, 403);
  const size = Number(req.headers.get('Content-Length'));
  if (!size) return json({ error: 'Nothing was sent.' }, 411);
  if (size > MAX_BILL_BYTES + 1_000_000) return json({ errors: { bill: 'That file is over 10 MB. Choose a smaller one or type in the totals.' } }, 413);
  if (await tooMany(env.DB, req, 'quote', 20, 3_600_000)) return json({ error: `Too many requests from your connection. ${CALL}` }, 429);

  let form: FormData;
  try { form = await req.formData(); } catch { return json({ error: 'We could not read the form. Please try again.' }, 400); }
  // Hidden field people never see. Bots fill it in; they get a normal-looking answer.
  if (form.get('website')) return json({ ok: true, ref: makeRef() });

  const { quote: q, errors } = parseQuote(form);
  const file = form.get('bill');
  let bill: { bytes: ArrayBuffer; type: string; name: string } | null = null;
  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_BILL_BYTES) errors.bill = 'That file is over 10 MB. Choose a smaller one or type in the totals.';
    else {
      const bytes = await file.arrayBuffer();
      const type = sniff(new Uint8Array(bytes, 0, Math.min(16, bytes.byteLength)));
      if (!type) errors.bill = 'Upload your bill as a JPG, PNG or PDF.';
      else bill = { bytes, type, name: file.name.replace(/[^\w .()-]/g, '_').slice(-80) || 'bill' };
    }
  }
  if (Object.keys(errors).length) return json({ errors } satisfies { errors: Errors }, 422);

  // The browser reuses the same id when someone presses Send again, so nothing is saved twice.
  const saved = () => env.DB.prepare('SELECT ref FROM quotes WHERE id = ?').bind(q.id).first<{ ref: string }>();
  const before = await saved();
  if (before) return json({ ok: true, ref: before.ref });

  const ref = makeRef();
  const key = bill ? `bill/${crypto.randomUUID()}` : null;
  try {
    if (bill && key) await env.BILLS.put(key, bill.bytes);
    await env.DB.prepare(
      `INSERT INTO quotes (id, ref, created_at, name, phone, phone_digits, email, location, need, items, item_count,
        total_watts, unrated, bill_kwh, bill_amount, bill_months, bill_key, bill_name, bill_type, bill_size, info)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    ).bind(q.id, ref, Date.now(), q.name, q.phone, q.phoneDigits, q.email, q.location, q.need, JSON.stringify(q.items), q.items.length,
      q.totalWatts, q.unrated, q.billKwh, q.billAmount, q.billMonths, key, bill?.name ?? null, bill?.type ?? null, bill?.bytes.byteLength ?? null, q.info).run();
  } catch (e) {
    if (key) await env.BILLS.delete(key).catch(() => {});
    const twin = await saved().catch(() => null);
    if (twin) return json({ ok: true, ref: twin.ref });
    console.error(JSON.stringify({ event: 'quote_save_failed', message: e instanceof Error ? e.message : String(e) }));
    return json({ error: `We could not save your request. Nothing you typed is lost: press Send again, or call us on (868) 682-1490.` }, 500);
  }
  await note(env.DB, req, 'quote').catch(() => {});
  return json({ ok: true, ref });
}

export default {
  async fetch(req, env): Promise<Response> {
    const url = new URL(req.url);
    const { pathname } = url;
    // Passwords and customer details only travel over https (except on this computer).
    if (url.protocol === 'http:' && !['localhost', '127.0.0.1'].includes(url.hostname)) {
      url.protocol = 'https:';
      return Response.redirect(url.href, 308);
    }
    try {
      if (pathname === '/api/quote') return await submit(req, env);
      if (pathname === '/admin' || pathname.startsWith('/admin/')) return await admin(req, env);
    } catch (e) {
      console.error(JSON.stringify({ event: 'unhandled', path: pathname, message: e instanceof Error ? e.message : String(e) }));
      if (pathname.startsWith('/api/')) return json({ error: `Something went wrong on our side. ${CALL}` }, 500);
      return new Response('Something went wrong. Please try again.', { status: 500, headers: { 'Content-Type': 'text/plain' } });
    }
    if (pathname.startsWith('/api/')) return json({ error: 'Not found' }, 404);
    return env.ASSETS.fetch(req);
  },
  async scheduled(_event, env): Promise<void> {
    await tidy(env.DB);
  },
} satisfies ExportedHandler<AppEnv>;
