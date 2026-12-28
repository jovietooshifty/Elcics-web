// Behaviour of the quote form (src/pages/quote.astro).
import { dailyTotal, eachWatts, readNumber } from './loads';
import { pinFromPosition } from './pin';
import { MAX_BILL_BYTES, MAX_ITEMS, parseQuote } from './quote';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const form = $<HTMLFormElement>('quote');
const rows = $('rows');
const template = $<HTMLTemplateElement>('row');
const bill = $<HTMLInputElement>('bill');
const send = $<HTMLButtonElement>('send');
const formError = $('form-error');
let id = crypto.randomUUID();
let file: File | null = null;

// ---- Appliance rows ----
const START_ROWS = 1;
const examples = [['e.g. Air conditioner', 'e.g. 2', '900', '8'], ['e.g. Refrigerator', 'e.g. 1', '150', '24'], ['e.g. Pool pump', 'e.g. 1', '1100', '6']] as const;
type Field = 'name' | 'qty' | 'value' | 'unit' | 'other' | 'hours' | 'use' | 'split';
const f = (row: Element, k: Field) => row.querySelector(`[data-f="${k}"]`) as HTMLInputElement;

function labelRows() {
  [...rows.children].forEach((row, i) => {
    const n = `row ${i + 1}`;
    f(row, 'name').setAttribute('aria-label', `Appliance, ${n}`);
    f(row, 'qty').setAttribute('aria-label', `Quantity, ${n}`);
    f(row, 'value').setAttribute('aria-label', `Power rating, ${n}, optional`);
    f(row, 'unit').setAttribute('aria-label', `Rating unit, ${n}`);
    f(row, 'hours').setAttribute('aria-label', `Hours a day, ${n}, optional`);
    f(row, 'use').setAttribute('aria-label', `When it is used, ${n}, optional estimate`);
    f(row, 'split').setAttribute('aria-label', `How the use is split between day and night, ${n}, estimate`);
    row.querySelector('[data-del]')!.setAttribute('aria-label', `Remove ${f(row, 'name').value.trim() || n}`);
  });
  $('add').hidden = rows.children.length >= MAX_ITEMS;
}

function setUnit(row: HTMLElement) {
  const unit = f(row, 'unit').value;
  const second = row.querySelector<HTMLElement>('.second')!;
  const single = unit === 'watts' || unit === 'btu';
  second.hidden = single;
  if (single) f(row, 'other').value = '';
  second.querySelector('[data-second]')!.textContent = unit === 'amps' ? 'Volts, if shown' : 'Amps, if shown';
  f(row, 'other').placeholder = unit === 'amps' ? 'e.g. 230' : 'e.g. 8';
  f(row, 'value').placeholder = unit === 'watts' ? `e.g. ${row.dataset.eg ?? '100'}` : unit === 'amps' ? 'e.g. 8' : unit === 'btu' ? 'e.g. 12000' : 'e.g. 230';
}

/** The split box only appears for mixed use. */
function setUse(row: Element) {
  const mixed = f(row, 'use').value === 'mixed';
  const box = row.querySelector<HTMLElement>('.split')!;
  box.hidden = !mixed;
  if (!mixed) f(row, 'split').value = '';
}

function addRow(): HTMLElement {
  const row = (template.content.cloneNode(true) as DocumentFragment).firstElementChild as HTMLElement;
  const eg = examples[rows.children.length];
  if (eg) {
    f(row, 'name').placeholder = eg[0];
    f(row, 'qty').placeholder = eg[1];
    f(row, 'hours').placeholder = `e.g. ${eg[3]}`;
    row.dataset.eg = eg[2];
  }
  rows.append(row);
  setUnit(row);
  labelRows();
  return row;
}

function readRow(row: Element) {
  const unit = f(row, 'unit').value, value = f(row, 'value').value.trim(), other = f(row, 'other').value.trim();
  const r = { name: f(row, 'name').value.trim(), qty: f(row, 'qty').value.trim(), watts: '', amps: '', volts: '', btu: '', hours: f(row, 'hours').value.trim(), use: f(row, 'use').value, split: f(row, 'split').value.trim() };
  if (unit === 'watts') r.watts = value;
  else if (unit === 'btu') r.btu = value;
  else if (unit === 'amps') { r.amps = value; r.volts = other; } else { r.volts = value; r.amps = other; }
  return r;
}

function showTotal() {
  const positive = (v: string) => { const n = readNumber(v); return n !== null && n > 0 ? n : null; };
  let watts = 0, rated = 0, listed = 0;
  const lines: Parameters<typeof dailyTotal>[0] = [];
  for (const row of rows.children) {
    const r = readRow(row);
    if (!r.name) continue;
    listed++;
    const qty = positive(r.qty);
    const each = eachWatts({ name: r.name, qty: 1, watts: positive(r.watts), amps: positive(r.amps), volts: positive(r.volts), btu: positive(r.btu) });
    if (each !== null && qty !== null) { watts += each * qty; rated++; }
    const hours = positive(r.hours);
    if (qty !== null && hours !== null && hours <= 24) lines.push({ name: r.name, qty, watts: positive(r.watts), amps: positive(r.amps), volts: positive(r.volts), btu: positive(r.btu), hours });
  }
  const out = $('total');
  out.textContent = '';
  if (!rated) return;
  const strong = document.createElement('strong');
  strong.textContent = watts >= 1000
    ? `${(watts / 1000).toLocaleString('en-US', { maximumFractionDigits: 2 })}\u00a0kW`
    : `${Math.round(watts).toLocaleString('en-US')}\u00a0W`;
  out.append('With everything on: ', strong);
  if (rated < listed) out.append(` (${rated} of ${listed} rated)`);
  const day = dailyTotal(lines);
  if (day.counted) out.append(` · about ${day.kwh.toLocaleString('en-US', { maximumFractionDigits: 1 })}\u00a0kWh a day`);
}

$('add').addEventListener('click', () => f(addRow(), 'name').focus());
/** Quantity takes whole numbers. Power ratings take digits and one decimal point. */
function numbersOnly(el: HTMLInputElement) {
  let v = el.value.replace(/[^\d.]/g, '');
  if (el.dataset.f === 'qty') v = v.replace(/\./g, '');
  else { const i = v.indexOf('.'); if (i >= 0) v = v.slice(0, i + 1) + v.slice(i + 1).replace(/\./g, ''); }
  if (v !== el.value) el.value = v;
}

// ---- Appliance suggestions (own list, so the arrow always works) ----
const common = [...document.querySelectorAll<HTMLOptionElement>('#appliance-names option')].map((o) => o.value);
let openBox: HTMLElement | null = null;
const boxOf = (row: Element) => row.querySelector('.combo') as HTMLElement;
function closeSugg() {
  if (!openBox) return;
  openBox.querySelector<HTMLElement>('.sugg')!.hidden = true;
  openBox.querySelector('input')!.setAttribute('aria-expanded', 'false');
  openBox = null;
}
function showSugg(box: HTMLElement, all: boolean) {
  const input = box.querySelector('input')!, list = box.querySelector<HTMLElement>('.sugg')!;
  const q = input.value.trim().toLowerCase();
  const hits = all || !q ? common : common.filter((n) => n.toLowerCase().includes(q));
  if (openBox && openBox !== box) closeSugg();
  if (!hits.length || (!all && hits.length === 1 && hits[0].toLowerCase() === q)) return closeSugg();
  list.replaceChildren(...hits.map((n) => { const li = document.createElement('li'); li.role = 'option'; li.textContent = n; return li; }));
  list.hidden = false;
  input.setAttribute('aria-expanded', 'true');
  openBox = box;
}
function pickName(box: HTMLElement, name: string) {
  const input = box.querySelector('input')!;
  input.value = name;
  closeSugg();
  input.dispatchEvent(new Event('input', { bubbles: true }));
  f(box.closest('tr')!, 'qty').focus();
}
const moveSugg = (box: HTMLElement, d: number) => {
  const items = [...box.querySelectorAll<HTMLElement>('.sugg li')];
  const at = items.findIndex((li) => li.getAttribute('aria-selected') === 'true');
  items.forEach((li) => li.removeAttribute('aria-selected'));
  const next = items[(at + d + items.length) % items.length];
  next.setAttribute('aria-selected', 'true');
  next.scrollIntoView({ block: 'nearest' });
};
rows.addEventListener('mousedown', (e) => {
  const t = e.target as HTMLElement;
  const li = t.closest('.sugg li'), chev = t.closest('.chev');
  if (li) { e.preventDefault(); pickName(li.closest('.combo') as HTMLElement, li.textContent!); }
  else if (chev) {
    e.preventDefault();
    const box = chev.closest('.combo') as HTMLElement;
    if (openBox === box) closeSugg(); else { box.querySelector('input')!.focus(); showSugg(box, true); }
  }
});
rows.addEventListener('keydown', (e) => {
  const t = e.target as HTMLElement;
  if (t.dataset.f !== 'name') return;
  const box = boxOf(t.closest('tr')!);
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    if (openBox !== box) showSugg(box, true);
    if (openBox) moveSugg(box, e.key === 'ArrowDown' ? 1 : -1);
  } else if (e.key === 'Enter' && openBox === box) {
    const on = box.querySelector('.sugg li[aria-selected=true]');
    if (on) { e.preventDefault(); pickName(box, on.textContent!); }
  } else if (e.key === 'Escape' && openBox) { e.stopPropagation(); closeSugg(); }
});
rows.addEventListener('focusout', (e) => { if (openBox && !openBox.contains((e as FocusEvent).relatedTarget as Node)) closeSugg(); });
document.addEventListener('mousedown', (e) => { if (openBox && !openBox.contains(e.target as Node)) closeSugg(); });

rows.addEventListener('input', (e) => {
  const t = e.target as HTMLElement;
  const row = t.closest('tr')!;
  if (['qty', 'value', 'other', 'hours'].includes(t.dataset.f ?? '')) numbersOnly(t as HTMLInputElement);
  if (t.dataset.f === 'name' && (e as InputEvent).inputType !== undefined) showSugg(boxOf(row), false);
  if (t.dataset.f === 'unit') setUnit(row);
  if (t.dataset.f === 'use') setUse(row);
  if (t.dataset.f === 'name') labelRows();
  clear('items');
  showTotal();
});
rows.addEventListener('click', (e) => {
  const row = (e.target as HTMLElement).closest('[data-del]')?.closest('tr');
  if (!row) return;
  const next = row.nextElementSibling ?? row.previousElementSibling;
  row.remove();
  clear('items');
  const focus = next ?? addRow();
  labelRows();
  showTotal();
  f(focus, 'name').focus({ preventScroll: true });
});

// ---- Bill ----
/** Large phone photos are shrunk before sending, so they upload on a weak signal. */
async function shrink(original: File): Promise<File> {
  if (!original.type.startsWith('image/') || original.size < 1_200_000) return original;
  try {
    const image = await createImageBitmap(original);
    const scale = Math.min(1, 2200 / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.85));
    if (!blob || blob.size >= original.size) return original;
    return new File([blob], `${original.name.replace(/\.\w+$/, '')}.jpg`, { type: 'image/jpeg' });
  } catch {
    return original;
  }
}

let picking: Promise<void> = Promise.resolve();
async function pick(chosen: File | undefined) {
  clear('bill');
  file = null;
  bill.value = '';
  if (chosen) {
    if (!['image/jpeg', 'image/png', 'application/pdf'].includes(chosen.type)) fail('bill', 'Upload your bill as a JPG, PNG or PDF.');
    else {
      $('bill-name').textContent = 'Getting your file ready';
      const ready = await shrink(chosen);
      if (ready.size > MAX_BILL_BYTES) fail('bill', 'That file is over 10 MB. Choose a smaller one or type in the totals.');
      else file = ready;
    }
  }
  $('bill-name').textContent = file ? file.name : 'Choose a photo or PDF of your bill';
  $('drop').classList.toggle('has', file !== null);
  $('bill-clear').hidden = file === null;
}
bill.addEventListener('change', () => { picking = pick(bill.files?.[0]); });
$('bill-clear').addEventListener('click', () => { picking = pick(undefined); bill.focus(); });
const drop = $('drop');
for (const type of ['dragenter', 'dragover']) drop.addEventListener(type, (e) => { e.preventDefault(); drop.classList.add('over'); });
for (const type of ['dragleave', 'drop']) drop.addEventListener(type, () => drop.classList.remove('over'));
drop.addEventListener('drop', (e) => { e.preventDefault(); picking = pick(e.dataTransfer?.files[0]); });

// ---- Errors ----
const ORDER = ['name', 'phone', 'email', 'pin', 'items', 'bill', 'bill_kwh', 'bill_amount'];
const input = (k: string) => form.elements.namedItem(k) as HTMLInputElement | null;
const hasOwnLine = (k: string) => k === 'items' || k === 'bill';

function clear(k: string) {
  if (hasOwnLine(k)) {
    $(`${k}-error`).hidden = true;
    if (k === 'items') {
      for (const el of rows.querySelectorAll('[aria-invalid]')) { el.removeAttribute('aria-invalid'); el.removeAttribute('aria-describedby'); }
    }
    return;
  }
  document.getElementById(`${k}-error`)?.remove();
  input(k)?.removeAttribute('aria-invalid');
  input(k)?.removeAttribute('aria-describedby');
}
function fail(k: string, message: string) {
  if (hasOwnLine(k)) {
    $(`${k}-error`).textContent = message;
    $(`${k}-error`).hidden = false;
    return;
  }
  const el = input(k);
  if (!el) return;
  const p = document.createElement('span');
  p.className = 'field-error';
  p.id = `${k}-error`;
  p.textContent = message;
  el.setAttribute('aria-invalid', 'true');
  el.setAttribute('aria-describedby', p.id);
  el.after(p);
}
function showErrors(errors: Record<string, string>, badRow = 0) {
  ORDER.forEach(clear);
  for (const [k, message] of Object.entries(errors)) fail(k, message);
  const first = ORDER.find((k) => errors[k]);
  if (first === 'items') {
    const row = rows.children[badRow] ?? rows.children[0]!;
    const cell = f(row, !readRow(row).name ? 'name' : errors.items!.startsWith('Enter how many') ? 'qty' : errors.items!.startsWith('Hours a day') ? 'hours' : 'value');
    cell.setAttribute('aria-invalid', 'true');
    cell.setAttribute('aria-describedby', 'items-error');
    cell.focus();
  } else if (first) input(first)?.focus();
}
form.addEventListener('input', (e) => {
  const { name } = e.target as HTMLInputElement;
  if (ORDER.includes(name) && !hasOwnLine(name)) clear(name);
});

// ---- Pin location ----
const here = $<HTMLButtonElement>('pin-here');
const pinStatus = $('pin-status');
if (!('geolocation' in navigator)) here.hidden = true;
here.addEventListener('click', () => {
  here.disabled = true;
  pinStatus.textContent = 'Finding your location. Your browser may ask for permission.';
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      input('pin')!.value = pinFromPosition(coords.latitude, coords.longitude);
      clear('pin');
      pinStatus.textContent = 'Added. Only use this if you are at the property right now.';
      here.disabled = false;
    },
    () => {
      pinStatus.textContent = 'We could not get your location. You can paste a Google Maps link instead.';
      here.disabled = false;
    },
    { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
  );
});

// ---- Start ----
for (let i = 0; i < START_ROWS; i++) addRow();
try {
  // Details typed on the home page.
  const start = JSON.parse(sessionStorage.getItem('elcics-quote-start') ?? '{}') as Record<string, unknown>;
  sessionStorage.removeItem('elcics-quote-start');
  for (const k of ['name', 'phone', 'email']) {
    const v = start[k];
    if (typeof v === 'string' && !input(k)!.value) input(k)!.value = v;
  }
} catch { /* nothing carried over */ }

// ---- Send ----
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (send.disabled) return;
  formError.hidden = true;
  send.disabled = true;
  await picking;
  const data = new FormData(form);
  data.delete('bill');
  if (file) data.set('bill', file);
  data.set('id', id);
  data.set('items', JSON.stringify([...rows.children].map(readRow)));
  const { quote, errors, row } = parseQuote(data);
  if (Object.keys(errors).length) {
    send.disabled = false;
    showErrors(errors, row);
    return;
  }

  send.textContent = 'Sending';
  let problem = 'We could not reach our server. Nothing you typed is lost: check your connection and press Send again.';
  try {
    const res = await fetch('/api/quote', { method: 'POST', body: data });
    const reply = (await res.json()) as { ok?: boolean; ref?: string; error?: string; errors?: Record<string, string> };
    if (res.ok && reply.ok && reply.ref) {
      $('done-name').textContent = quote.name;
      $('done-phone').textContent = quote.phone;
      $('done-email').textContent = quote.email;
      $('done-ref').textContent = reply.ref;
      form.hidden = true;
      $('done').hidden = false;
      $('done').scrollIntoView({ block: 'center' });
      $('done-title').focus({ preventScroll: true });
      return;
    }
    if (reply.errors) { problem = ''; showErrors(reply.errors); } else if (reply.error) problem = reply.error;
  } catch { /* the message above covers it */ } finally {
    send.disabled = false;
    send.textContent = 'Send my quote request';
  }
  if (problem) {
    formError.textContent = problem;
    formError.hidden = false;
    formError.focus();
  }
});

$('again').addEventListener('click', () => {
  form.reset();
  rows.textContent = '';
  for (let i = 0; i < START_ROWS; i++) addRow();
  id = crypto.randomUUID();
  picking = pick(undefined);
  showTotal();
  $('done').hidden = true;
  form.hidden = false;
  input('name')!.focus();
});
