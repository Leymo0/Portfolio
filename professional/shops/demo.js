// Shared helpers: language switch, money, day/time picker, WhatsApp message box.
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
let lang = 'ar';
try { lang = localStorage.getItem('demo-lang') === 'en' ? 'en' : 'ar'; } catch {}
const t = (a, e) => lang === 'ar' ? a : e;
const sar = n => {
  const v = n.toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
  return t(v + ' ر.س', 'SAR ' + v);
};
// Small motions: anim() plays keyframes once, count() rolls a number to its new value
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const anim = (el, frames, opt) => el && !calm ? el.animate(frames, { duration: 400, easing: 'cubic-bezier(.2,1.4,.4,1)', ...opt }) : null;
const bump = el => anim(el, [{ transform: 'scale(1)' }, { transform: 'scale(1.16)' }, { transform: 'scale(1)' }], { duration: 300 });
function count(el, to, show) {
  const from = el.now ?? to, t0 = performance.now(); el.now = to; el.run = (el.run || 0) + 1; const run = el.run;
  if (calm || from === to) { el.textContent = show(to); return; }
  const step = n => { if (el.run !== run) return; const k = Math.min(1, (n - t0) / 420), v = from + (to - from) * (1 - (1 - k) ** 3); el.textContent = show(k < 1 ? Math.round(v) : to); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
const renders = [];
// ready(fn) draws now and again whenever the language changes
const ready = fn => { renders.push(fn); fn(); };
function applyLang() {
  document.documentElement.lang = lang;
  document.documentElement.dir = t('rtl', 'ltr');
  $$('[data-en]').forEach(e => { e.dataset.ar ??= e.textContent; e.textContent = t(e.dataset.ar, e.dataset.en); });
  $$('[data-pen]').forEach(e => { e.dataset.par ??= e.placeholder; e.placeholder = t(e.dataset.par, e.dataset.pen); });
  if ($('#lang')) $('#lang').textContent = t('English', 'العربية');
}
applyLang();
$('#lang')?.addEventListener('click', () => {
  lang = t('en', 'ar');
  try { localStorage.setItem('demo-lang', lang); } catch {}
  applyLang(); renders.forEach(f => f());
});

const loc = () => t('ar-SA-u-ca-gregory-nu-latn', 'en-GB');
const dayName = d => d.toLocaleDateString(loc(), { weekday: 'long' });
const dayDate = d => d.toLocaleDateString(loc(), { day: 'numeric', month: 'short' });
const clock = s => { const [h, m] = s.split(':'); return `${h % 12 || 12}:${m} ${+h < 12 ? t('ص', 'AM') : t('م', 'PM')}`; };

// Day and time picker. closed = weekday numbers with no bookings (5 = Friday)
function picker(el, { times, closed = [], key = () => 0, change = () => {}, taken }) {
  const st = { day: 0, time: null }, days = [];
  for (let i = 0; days.length < 7; i++) {
    const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + i);
    if (closed.includes(d.getDay())) continue;
    const last = times[times.length - 1].split(':');
    const end = new Date(d); end.setHours(last[0], last[1]);
    if (end > new Date()) days.push(d);
  }
  const free = (d, s, i) => {
    const at = new Date(d); at.setHours(...s.split(':'));
    return at > new Date() && (taken ? !taken(+at) : (d.getDate() * 3 + i * 5 + key()) % 4 !== 0);
  };
  st.draw = () => {
    const d = days[st.day];
    if (st.time && !free(d, st.time, times.indexOf(st.time))) st.time = null;
    el.innerHTML = `<div class="days">${days.map((x, i) => `<button type="button" class="chip" data-d="${i}" aria-pressed="${i === st.day}"><b>${dayName(x)}</b><span>${dayDate(x)}</span></button>`).join('')}</div>
      <div class="chips">${times.map((s, i) => `<button type="button" class="chip" data-s="${s}" aria-pressed="${s === st.time}" ${free(d, s, i) ? '' : 'disabled'}>${clock(s)}</button>`).join('')}</div>`;
  };
  el.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const x = $('.days', el).scrollLeft;
    if (b.dataset.d) { st.day = +b.dataset.d; st.time = null; } else st.time = b.dataset.s;
    st.draw(); $('.days', el).scrollLeft = x;
    $(b.dataset.d ? `[data-d="${b.dataset.d}"]` : `[data-s="${b.dataset.s}"]`, el)?.focus({ preventScroll: true });
    change();
  });
  st.at = () => { const d = new Date(days[st.day]); d.setHours(...st.time.split(':')); return +d; };
  st.text = () => `${dayName(days[st.day])} ${dayDate(days[st.day])}، ${clock(st.time)}`.replace('،', t('،', ','));
  ready(st.draw);
  return st;
}

const canSend = f => { try { return !!f.length && navigator.canShare?.({ files: f }); } catch { return false; } };
// Shows the exact message the business would receive, ready to open in WhatsApp
// desk: also offer a look at the staff screen, where it has just arrived
function message(title, text, files = [], desk = false) {
  let d = $('#msg');
  if (!d) { d = document.createElement('dialog'); d.id = 'msg'; document.body.append(d); }
  d.innerHTML = `<h3>${esc(title)}</h3><pre dir="auto">${esc(text)}</pre><div class="chips">${desk ? `<button class="btn" data-desk style="flex-basis:100%">${t('شوف كيف وصل للموظفين', 'See it arrive on the staff screen')}</button>` : ''}${canSend(files) ? `<button class="btn wa" id="share">${t('أرسل مع الصور', 'Send with photos')}</button>` : ''}
    <a class="btn wa" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(text)}">${t('افتح في واتساب', 'Open in WhatsApp')}</a>
    <button class="btn alt" id="copy">${t('انسخ', 'Copy')}</button><button class="btn alt" id="shut">${t('إغلاق', 'Close')}</button></div>`;
  $('#shut', d).onclick = () => d.close();
  $('#copy', d).onclick = async e => {
    try { await navigator.clipboard.writeText(text); e.target.textContent = t('تم النسخ', 'Copied'); }
    catch { getSelection().selectAllChildren($('pre', d)); }
  };
  if ($('#share', d)) $('#share', d).onclick = async e => {
    try { await navigator.share({ files, text }); }
    catch (x) { if (x.name !== 'AbortError') e.target.replaceWith(Object.assign(document.createElement('p'), { textContent: t('لم تُرفق الصور هنا. افتح واتساب ثم أضفها في المحادثة.', 'Photos could not be attached here. Open WhatsApp and add them in the chat.') })); }
  };
  d.showModal(); return d;
}

// Prints a receipt. The demos open inside a frame and iPhones print the outer page, so it is handed to that page.
const host = () => { try { if (parent !== window && parent.document.body) return parent; } catch {} return window; };
const unprint = () => $$('[data-slip]', host().document).forEach(e => e.remove());
function printSlip(html, css, px = 500) {
  unprint();
  const W = host(), D = W.document, s = D.createElement('style'), d = D.createElement('div'), font = $('link[href*="fonts.googleapis"]')?.href;
  s.textContent = `${css}@media screen{.slip-print{display:none}}@media print{@page{size:80mm ${Math.max(90, Math.ceil(px * .2646 * 1.06) + 14)}mm;margin:3mm}html,body{height:auto!important;overflow:visible!important;background:#fff!important;padding:0!important;margin:0!important}body>*:not(.slip-print){display:none!important}.slip-print{display:block!important;--body:${getComputedStyle(document.documentElement).getPropertyValue('--body')}}.slip{padding:0!important}}`;
  s.dataset.slip = d.dataset.slip = 1; d.className = 'slip-print'; d.innerHTML = html;
  if (font && W !== window && ![...D.querySelectorAll('link')].some(l => l.href === font)) { const l = D.createElement('link'); l.rel = 'stylesheet'; l.href = font; D.head.append(l); }
  D.head.append(s); D.body.append(d);
  if (typeof W.print !== 'function') return false;
  W.print(); return true;
}

// Keep typed text if the page reloads; the home page clears it between visits
{
  const k = 'demo-form' + location.pathname, saved = (() => { try { return JSON.parse(sessionStorage.getItem(k)) || {}; } catch { return {}; } })();
  $$('input[id]:not([type=file],[type=checkbox]),textarea[id]').forEach(e => { if (saved[e.id]) e.value = saved[e.id]; });
  addEventListener('input', e => { if (e.target.id && !/file|checkbox/.test(e.target.type)) { saved[e.target.id] = e.target.value; try { sessionStorage.setItem(k, JSON.stringify(saved)); } catch {} } });
}
