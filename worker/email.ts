// Confirmation email sent to the customer after a quote request is saved, through Resend.
// It never blocks or fails the request: if mail is not set up or Resend is down, the request is
// still saved and the problem is only logged (without the customer's address).
import { site } from '../src/data/site.ts';
import { dailyTotal, eachWatts, isEstimate, useLabel, type Item } from '../src/lib/loads.ts';
import type { Quote } from '../src/lib/quote.ts';
import { html, Safe } from './html.ts';

export interface MailEnv {
  RESEND_API_KEY?: string;
  MAIL_FROM?: string;
  MAIL_REPLY_TO?: string;
}
export interface SentBill { name: string | null; size: number | null }

const num = (n: number, d = 2) => n.toLocaleString('en-US', { maximumFractionDigits: d });
const power = (w: number) => (w >= 1000 ? `${num(w / 1000)}\u00a0kW` : `${num(w, 1)}\u00a0W`);
const money = (n: number) => `TT$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fileSize = (b: number) => (b < 1_048_576 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${num(b / 1_048_576, 1)} MB`);

function rating(i: Item): string {
  const parts: string[] = [];
  if (i.watts !== null) parts.push(`${num(i.watts)} W`);
  if (i.amps !== null) parts.push(`${num(i.amps)} A`);
  if (i.volts !== null) parts.push(`${num(i.volts)} V`);
  if (i.btu) parts.push(`${num(i.btu)} BTU`);
  return parts.join(' × ');
}

function billLines(q: Quote, bill: SentBill | null): string[] {
  const months = q.billMonths ? ` for ${q.billMonths === 1 ? 'one month' : 'two months'}` : '';
  const out: string[] = [];
  if (q.billKwh !== null) out.push(`${num(q.billKwh)} kWh${months}`);
  if (q.billAmount !== null) out.push(`${money(q.billAmount)}${months}`);
  if (bill?.name) out.push(`Bill uploaded: ${bill.name}${bill.size ? ` (${fileSize(bill.size)})` : ''}`);
  return out;
}

const reply = () => (site.responseTime ? `within ${site.responseTime}` : 'shortly');

// ---- Look ----------------------------------------------------------------------------------
// Every colour is written inline for the light version, which is what every mail app can show.
// Apps that support dark mode (Apple Mail, iOS Mail, Outlook for Mac, iOS and Android, Outlook.com)
// then pick up the DARK table below through a class on each element. The class names are the
// contract between the markup and the table: tx text, mu quiet text, ey green label or link,
// bg page, card card, hr hairlines, pn reference panel, tl stat tile, ft footer.
const FONT = '-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,Helvetica,Arial,sans-serif';
const MONO = 'SFMono-Regular,Menlo,Consolas,Liberation Mono,monospace';
const WRAP = 'word-break:break-word;overflow-wrap:anywhere;';

const DARK: Array<[cls: string, prop: string, value: string]> = [
  ['bg', 'background-color', '#0d1411'],
  ['card', 'background-color', '#151e19'],
  ['tx', 'color', '#e8efe9'],
  ['mu', 'color', '#9fb0a5'],
  ['ey', 'color', '#84d394'],
  ['hr', 'border-color', '#27352d'],
  ['pn', 'background-color', '#1a2a20'],
  ['pn', 'border-color', '#2d4637'],
  ['tl', 'background-color', '#1b2620'],
  ['tl', 'border-color', '#27352d'],
  ['ft', 'background-color', '#101813'],
];

const darkRules = () => {
  const media = DARK.map(([c, p, v]) => `.${c}{${p}:${v}!important}`).join('');
  // Outlook.com marks the page with data-ogsc (text colours) and data-ogsb (backgrounds).
  const outlook = DARK.map(([c, p, v]) => `[data-ogs${p.startsWith('background') ? 'b' : 'c'}] .${c}{${p}:${v}!important}`).join('');
  return `@media (prefers-color-scheme:dark){${media}}${outlook}`;
};

const CSS = `
body,table,td,a{-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%}
table{border-collapse:collapse}
a{text-decoration:underline}
@media only screen and (max-width:620px){
.outer{padding:0!important}
.card{border-radius:0!important}
.px{padding-left:20px!important;padding-right:20px!important}
.h1{font-size:25px!important;line-height:31px!important}
.hide{display:none!important}
.k,.v{display:block!important;width:100%!important;border-bottom:0!important}
.k{padding:14px 0 0!important}
.v{padding:2px 0 14px!important;border-bottom:1px solid #e3ebe5!important}
.last .v{border-bottom:0!important}
.btnc{display:block!important;width:100%!important;padding:0 0 10px!important}
.btnc a{display:block!important;text-align:center!important}
.sp{display:none!important}
.refv{font-size:26px!important}
.tv{font-size:24px!important}
.tilec{display:block!important;width:100%!important;margin-bottom:12px!important;box-sizing:border-box!important}
}
${darkRules()}
`;

export function confirmation(q: Quote, ref: string, bill: SentBill | null): { subject: string; html: string; text: string } {
  const subject = `We received your quote request (${ref})`;
  const bills = billLines(q, bill);
  const day = dailyTotal(q.items);
  const calls = [site.phone.label, site.mobile.label].join(' or ');

  const eyebrow = (t: string) => html`<h2 class="ey" style="margin:32px 0 10px;font-size:12px;line-height:16px;letter-spacing:0.08em;text-transform:uppercase;color:#1d5f2f;font-weight:700;">${t}</h2>`;

  // One label and value per row. Side by side on a wide screen, stacked on a phone.
  const row = (k: string, v: unknown, last: boolean) => {
    const edge = last ? '' : 'border-bottom:1px solid #e3ebe5;';
    return html`<tr class="${last ? 'last' : ''}"><td class="k mu hr" width="132" style="${`width:132px;padding:12px 16px 12px 0;font-size:13px;line-height:20px;color:#5a6a60;vertical-align:top;${edge}`}">${k}</td><td class="v tx hr" style="${`padding:12px 0;font-size:15px;line-height:20px;color:#1f2a24;vertical-align:top;${edge}${WRAP}`}">${v}</td></tr>`;
  };
  const details: Array<[string, unknown]> = [['Name', q.name], ['Phone', q.phone], ['Email', q.email]];
  if (q.location) details.push(['Location', q.location]);
  if (q.pin) details.push(['Pin location', html`<a class="ey" href="${q.pin}" style="color:#1d5f2f;font-weight:600;">Open in maps</a>`]);
  if (q.need) details.push(['What you need', q.need]);

  const item = (i: Item, n: number) => {
    const w = eachWatts(i);
    const bits = [`Qty ${i.qty}`, rating(i) || 'No rating given', i.hours ? `${num(i.hours, 1)} hours a day` : ''].filter(Boolean).join('  ·  ');
    const top = n ? 'border-top:1px solid #e3ebe5;' : '';
    const total = w === null
      ? html`<span style="font-size:13px;line-height:18px;font-weight:600;">to be confirmed</span>`
      : html`<span style="font-size:16px;line-height:20px;font-weight:700;${WRAP}">${isEstimate(i) ? '≈ ' : ''}${power(w * i.qty)}</span>`;
    return html`<tr><td class="tx hr" style="${`padding:14px 8px 14px 16px;color:#1f2a24;vertical-align:top;${top}${WRAP}`}"><div style="font-size:15px;line-height:20px;font-weight:600;">${i.name}</div>${useLabel(i) ? html`<div class="mu" style="font-size:12px;line-height:18px;color:#5a6a60;">${useLabel(i)} (your estimate)</div>` : ''}<div class="mu" style="margin-top:2px;font-size:13px;line-height:19px;color:#5a6a60;">${bits}</div></td><td class="tx hr" align="right" width="96" style="${`width:96px;padding:14px 16px 14px 8px;color:#1f2a24;vertical-align:top;text-align:right;${top}`}">${total}<div class="mu" style="font-size:11px;line-height:16px;color:#5a6a60;">total</div></td></tr>`;
  };

  // Two figures at a glance, when there is something to show.
  const tile = (value: string, label: string) => html`<td class="tl tilec" valign="top" style="background:#f4f8f5;border:1px solid #e3ebe5;border-radius:14px;padding:14px 16px;"><div class="tv tx" style="font-size:22px;line-height:28px;font-weight:700;color:#1f2a24;${WRAP}">${value}</div><div class="mu" style="margin-top:2px;font-size:12px;line-height:17px;color:#5a6a60;">${label}</div></td>`;
  const tiles: Safe[] = [];
  // A total that includes any size worked out from BTU is only a rough figure, so it gets the same ≈ as the line.
  const wattsAbout = q.items.some(isEstimate) ? '≈ ' : '';
  const kwhAbout = q.items.some((i) => isEstimate(i) && i.hours) ? '≈ ' : '';
  if (q.totalWatts) tiles.push(tile(wattsAbout + power(q.totalWatts), 'if everything is on at once'));
  if (day.counted) tiles.push(tile(`${kwhAbout}${num(day.kwh, 1)} kWh`, 'a day, from appliances with a rating and hours'));
  const gap = html`<td class="sp" width="12" style="width:12px;font-size:0;line-height:0;">&nbsp;</td>`;

  const call = (c: { label: string; href: string }) => html`<td class="btnc" style="padding:0 10px 0 0;"><table role="presentation" cellpadding="0" cellspacing="0" width="100%"><tr><td align="center" bgcolor="#f8bd26" style="background:#f8bd26;border-radius:999px;"><a href="${c.href}" style="display:inline-block;padding:13px 22px;font-size:15px;line-height:20px;font-weight:700;color:#1a2b1f;text-decoration:none;white-space:nowrap;">${c.label}</a></td></tr></table></td>`;

  const body = html`<!doctype html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark">
<title>${subject}</title>
<style>${new Safe(CSS)}</style>
</head>
<body class="bg" style="margin:0;padding:0;background:#eef3f0;font-family:${FONT};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">We received your request, reference ${ref}. We will reply ${reply()}.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="bg" style="background:#eef3f0;"><tr><td class="outer bg" align="center" style="padding:28px 12px;background:#eef3f0;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" class="card" style="max-width:600px;width:100%;background:#ffffff;border-radius:20px;overflow:hidden;border-collapse:separate;">

<tr><td style="background:#144221;padding:20px 32px;" class="px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td style="font-size:20px;line-height:24px;font-weight:800;letter-spacing:0.06em;color:#ffffff;">ELCICS <span style="font-weight:500;letter-spacing:0;color:#cfe6d4;">Ltd.</span></td>
<td class="hide" align="right" style="font-size:12px;line-height:16px;color:#cfe6d4;">Solar &amp; battery backup</td>
</tr></table></td></tr>

<tr><td class="px" style="padding:32px 32px 36px;">

<h1 class="h1 tx" style="margin:0 0 10px;font-size:28px;line-height:34px;letter-spacing:-0.01em;color:#1f2a24;">Thank you. We have your request.</h1>
<p class="tx" style="margin:0;font-size:16px;line-height:25px;color:#1f2a24;">A member of our team will reply to you ${reply()}. You don't need to do anything else.</p>

<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="pn" style="margin-top:24px;background:#eef6f0;border:1px solid #d3e6d8;border-radius:14px;border-collapse:separate;"><tr><td style="padding:16px 20px;">
<div class="mu" style="font-size:12px;line-height:16px;letter-spacing:0.08em;text-transform:uppercase;color:#5a6a60;">Your reference</div>
<div class="refv tx" style="margin-top:4px;font-family:${MONO};font-size:24px;line-height:30px;font-weight:700;letter-spacing:0.04em;color:#1f2a24;">${ref}</div>
<div class="mu" style="margin-top:2px;font-size:13px;line-height:19px;color:#5a6a60;">Mention it if you call or reply.</div>
</td></tr></table>

<p class="tx" style="margin:24px 0 12px;font-size:15px;line-height:22px;color:#1f2a24;"><b>In a hurry?</b> Call us.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${call(site.phone)}${call(site.mobile)}</tr></table>

${eyebrow('Your details')}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${details.map(([k, v], n) => row(k, v, n === details.length - 1))}</table>

${eyebrow('Your appliances')}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="hr" style="border:1px solid #e3ebe5;border-radius:14px;border-collapse:separate;overflow:hidden;">
${q.items.map(item)}
</table>
${tiles.length ? html`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:12px;border-collapse:separate;"><tr>${tiles.map((t, n) => html`${n ? gap : ''}${t}`)}</tr></table>` : html`<p class="tx" style="margin:12px 0 0;font-size:14px;line-height:21px;color:#1f2a24;">We will work out your total load from the details above.</p>`}
${q.unrated ? html`<p class="mu" style="margin:12px 0 0;font-size:13px;line-height:20px;color:#5a6a60;">${q.unrated} ${q.unrated === 1 ? 'appliance has' : 'appliances have'} no power rating yet, so we'll confirm ${q.unrated === 1 ? 'it' : 'those'} with you.</p>` : ''}
${q.items.some(isEstimate) ? html`<p class="mu" style="margin:12px 0 0;font-size:13px;line-height:20px;color:#5a6a60;">≈ means we worked the size out from the BTU rating, so it is a rough figure. We will check it against the nameplate.</p>` : ''}

${bills.length ? html`${eyebrow('Your electricity bill')}<p class="tx" style="${`margin:0;font-size:15px;line-height:23px;color:#1f2a24;${WRAP}`}">${bills.map((b, n) => html`${n ? new Safe('<br>') : ''}${b}`)}</p>` : ''}
${q.info ? html`${eyebrow('Additional information')}<p class="tx" style="${`margin:0;font-size:15px;line-height:23px;color:#1f2a24;white-space:pre-wrap;${WRAP}`}">${q.info}</p>` : ''}

<p class="tx" style="margin:32px 0 0;font-size:15px;line-height:23px;color:#1f2a24;">Something wrong or missing? Just reply to this email or call us, and mention <b>${ref}</b>.</p>
</td></tr>

<tr><td class="px ft mu" style="padding:22px 32px 26px;background:#f4f8f5;font-size:12px;line-height:19px;color:#5a6a60;"><b class="tx" style="font-size:13px;color:#1f2a24;">ELCICS Ltd.</b><br>Chaguanas, Trinidad<br><a class="ey" href="${site.phone.href}" style="color:#1d5f2f;">${site.phone.label}</a> or <a class="ey" href="${site.mobile.href}" style="color:#1d5f2f;">${site.mobile.label}</a><br><br>You are getting this because someone entered this address on our quote form. If that wasn't you, you can ignore this email.</td></tr>
</table></td></tr></table></body></html>`.s;

  const lines = [
    'Thank you. We have your request.', '',
    `We received your quote request and a member of our team will reply to you ${reply()}. You don't need to do anything else.`,
    `Your reference is ${ref}. In a hurry? Call us on ${calls}.`, '',
    'YOUR DETAILS', `Name: ${q.name}`, `Phone: ${q.phone}`, `Email: ${q.email}`,
    ...(q.location ? [`Location: ${q.location}`] : []), ...(q.pin ? [`Pin location: ${q.pin}`] : []), ...(q.need ? [`What you need: ${q.need}`] : []), '',
    'YOUR APPLIANCES',
    ...q.items.map((i) => { const w = eachWatts(i); return `- ${i.name}, quantity ${i.qty}, rating ${rating(i) || 'none given'}${i.hours ? `, ${num(i.hours, 1)} hours a day` : ''}${useLabel(i) ? `, ${useLabel(i)} (your estimate)` : ''}${w === null ? ', total to be confirmed' : `, total ${isEstimate(i) ? 'about ' : ''}${power(w * i.qty)}`}`; }),
    q.totalWatts ? `Total if everything is on at once: ${q.items.some(isEstimate) ? 'about ' : ''}${power(q.totalWatts)}` : 'We will work out your total load from the details above.',
    ...(q.unrated ? [`${q.unrated} of ${q.items.length} have no power rating yet, so we'll confirm them with you.`] : []),
    ...(q.items.some(isEstimate) ? ['Where a figure says "about", we worked the size out from the BTU rating, so it is rough. We will check it against the nameplate.'] : []),
    ...(day.counted ? [`About ${num(day.kwh, 1)} kWh a day from the appliances with a rating and hours of use.`] : []),
    ...(bills.length ? ['', 'YOUR ELECTRICITY BILL', ...bills] : []),
    ...(q.info ? ['', 'ADDITIONAL INFORMATION', q.info] : []),
    '', `Something wrong or missing? Reply to this email or call us, and mention ${ref}.`, '',
    `ELCICS Ltd., Chaguanas, Trinidad. ${calls}`,
    "You are getting this because someone entered this address on our quote form. If that wasn't you, you can ignore this email.",
  ];
  return { subject, html: body, text: lines.join('\n') };
}

/** Sends the confirmation. Resolves to a short status for the log; never throws. */
export async function sendConfirmation(env: MailEnv, q: Quote, ref: string, bill: SentBill | null, send: typeof fetch = fetch): Promise<string> {
  if (!env.RESEND_API_KEY || !env.MAIL_FROM) return 'skipped: mail not set up';
  try {
    const m = confirmation(q, ref, bill);
    const res = await send('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json', 'Idempotency-Key': `quote-${q.id}` },
      body: JSON.stringify({ from: env.MAIL_FROM, to: [q.email], ...(env.MAIL_REPLY_TO ? { reply_to: env.MAIL_REPLY_TO } : {}), subject: m.subject, html: m.html, text: m.text }),
    });
    if (res.ok) return 'sent';
    const detail = (await res.text().catch(() => '')).slice(0, 200).replace(q.email, '[email]');
    return `failed: ${res.status} ${detail}`;
  } catch (e) {
    return `failed: ${e instanceof Error ? e.message : String(e)}`.replace(q.email, '[email]');
  }
}
