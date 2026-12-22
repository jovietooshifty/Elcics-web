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
const power = (w: number) => (w >= 1000 ? `${num(w / 1000)} kW` : `${num(w, 1)} W`);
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

export function confirmation(q: Quote, ref: string, bill: SentBill | null): { subject: string; html: string; text: string } {
  const subject = `We received your quote request (${ref})`;
  const first = q.name.split(/\s+/)[0] || q.name;
  const bills = billLines(q, bill);
  const day = dailyTotal(q.items);
  const calls = [site.phone.label, site.mobile.label].join(' or ');

  const th = 'padding:8px 10px;text-align:left;font-size:12px;color:#5f6176;border-bottom:1px solid #dde7e0;font-weight:600;';
  const td = 'padding:10px;font-size:14px;color:#33343f;border-bottom:1px solid #eef2ef;vertical-align:top;';
  const h2 = 'margin:28px 0 8px;font-size:13px;letter-spacing:0.04em;text-transform:uppercase;color:#1d5f2f;font-weight:700;';
  const row = (k: string, v: string) => html`<tr><td style="${'padding:4px 12px 4px 0;font-size:14px;color:#5f6176;white-space:nowrap;vertical-align:top;'}">${k}</td><td style="${'padding:4px 0;font-size:14px;color:#33343f;'}">${v}</td></tr>`;

  const body = html`<!doctype html><html lang="en"><body style="margin:0;background:#f1f5f3;font-family:Arial,Helvetica,sans-serif;">
<div style="display:none;max-height:0;overflow:hidden;">We received your request, reference ${ref}. We will reply ${reply()}.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f3;"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:16px;overflow:hidden;">
<tr><td style="background:#144221;padding:20px 28px;color:#ffffff;font-size:20px;font-weight:700;">ELCICS Ltd.</td></tr>
<tr><td style="padding:28px;">
<h1 style="margin:0 0 12px;font-size:24px;line-height:30px;color:#33343f;">Thank you, ${first}. We have your request.</h1>
<p style="margin:0 0 12px;font-size:16px;line-height:24px;color:#33343f;">We received your quote request and a member of our team will reply to you ${reply()}. You don't need to do anything else.</p>
<p style="margin:0;font-size:14px;line-height:22px;color:#5f6176;">Your reference is <b style="color:#33343f;">${ref}</b>. In a hurry? Call us on ${calls}.</p>

<h2 style="${h2}">Your details</h2>
<table role="presentation" cellpadding="0" cellspacing="0">${row('Name', q.name)}${row('Phone', q.phone)}${row('Email', q.email)}${q.location ? row('Location', q.location) : ''}${q.need ? row('What you need', q.need) : ''}</table>

<h2 style="${h2}">Your appliances</h2>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #dde7e0;border-radius:8px;border-collapse:separate;">
<tr><th style="${th}">Appliance</th><th style="${th}text-align:right;">Qty</th><th style="${th}">Rating given</th><th style="${th}text-align:right;">Hours a day</th><th style="${th}text-align:right;">Total</th></tr>
${q.items.map((i) => { const w = eachWatts(i); return html`<tr><td style="${td}">${i.name}${useLabel(i) ? html`<br><span style="font-size:12px;color:#5f6176;">${useLabel(i)} (your estimate)</span>` : ''}</td><td style="${td}text-align:right;">${i.qty}</td><td style="${td}">${rating(i) || 'None given'}</td><td style="${td}text-align:right;">${i.hours ? num(i.hours, 1) : '-'}</td><td style="${td}text-align:right;white-space:nowrap;">${w === null ? 'To be confirmed' : `${isEstimate(i) ? '≈ ' : ''}${power(w * i.qty)}`}</td></tr>`; })}
</table>
<p style="margin:8px 0 0;font-size:14px;color:#33343f;">${q.totalWatts ? html`<b>${power(q.totalWatts)}</b> if everything is on at once.` : 'We will work out your total load from the details above.'}${q.unrated ? ` ${q.unrated} ${q.unrated === 1 ? 'appliance has' : 'appliances have'} no power rating yet, so we'll confirm ${q.unrated === 1 ? 'it' : 'those'} with you.` : ''}${day.counted ? html` About <b>${num(day.kwh, 1)} kWh</b> a day from the appliances with a rating and hours of use.` : ''}</p>

${bills.length ? html`<h2 style="${h2}">Your electricity bill</h2><p style="margin:0;font-size:14px;line-height:22px;color:#33343f;">${bills.map((b, n) => html`${n ? new Safe('<br>') : ''}${b}`)}</p>` : ''}
${q.info ? html`<h2 style="${h2}">Additional information</h2><p style="margin:0;font-size:14px;line-height:22px;color:#33343f;white-space:pre-wrap;">${q.info}</p>` : ''}

<p style="margin:28px 0 0;font-size:14px;line-height:22px;color:#33343f;">Something wrong or missing? Just reply to this email or call us, and mention <b>${ref}</b>.</p>
</td></tr>
<tr><td style="padding:18px 28px;background:#f1f5f3;font-size:12px;line-height:18px;color:#5f6176;">ELCICS Ltd., Chaguanas, Trinidad<br>${calls}<br>You are getting this because someone entered this address on our quote form. If that wasn't you, you can ignore this email.</td></tr>
</table></td></tr></table></body></html>`.s;

  const lines = [
    `Thank you, ${first}. We have your request.`, '',
    `We received your quote request and a member of our team will reply to you ${reply()}. You don't need to do anything else.`,
    `Your reference is ${ref}. In a hurry? Call us on ${calls}.`, '',
    'YOUR DETAILS', `Name: ${q.name}`, `Phone: ${q.phone}`, `Email: ${q.email}`,
    ...(q.location ? [`Location: ${q.location}`] : []), ...(q.need ? [`What you need: ${q.need}`] : []), '',
    'YOUR APPLIANCES',
    ...q.items.map((i) => { const w = eachWatts(i); return `- ${i.name}, quantity ${i.qty}, rating ${rating(i) || 'none given'}${i.hours ? `, ${num(i.hours, 1)} hours a day` : ''}${useLabel(i) ? `, ${useLabel(i)} (your estimate)` : ''}${w === null ? ', total to be confirmed' : `, total ${isEstimate(i) ? 'about ' : ''}${power(w * i.qty)}`}`; }),
    q.totalWatts ? `Total if everything is on at once: ${power(q.totalWatts)}` : 'We will work out your total load from the details above.',
    ...(q.unrated ? [`${q.unrated} of ${q.items.length} have no power rating yet, so we'll confirm them with you.`] : []),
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
