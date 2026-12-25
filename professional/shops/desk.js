// Staff screen for the demos. A page calls Desk({...}) with its stages, price list and sample data,
// then desk.add(...) whenever a customer sends something. Data stays in this browser and resets each day.
// Two windows of the same demo stay in step, so one can be the customer and the other the shop.
function Desk(cfg) {
  const KEY = 'desk-' + cfg.key, TODAY = new Date().toDateString(), DAY = 864e5;
  const mid = (d = new Date()) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return +x; };
  const dayAt = i => { const d = new Date(mid()); d.setDate(d.getDate() + i); return +d; };
  const at = (day, mins) => { const d = new Date(dayAt(day)); d.setMinutes(mins); return +d; };
  const tx = v => Array.isArray(v) ? t(v[0], v[1]) : v ?? '';
  const hm = ms => { const d = new Date(ms); return clock(`${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`); };
  const typ = x => cfg.types.find(y => y.k === (x.type ?? x));
  const total = x => x.lines.reduce((a, l) => a + l.q * l.p, 0);
  const mins = x => x.lines.reduce((a, l) => a + (l.m || 0) * l.q, 0) || typ(x).len || 30;
  const last = x => typ(x).stages.length - 1;
  const line = (i, q = 1, k = cfg.types[0].k) => { const c = typ(k).items[i]; return { n: [c[0], c[1]], q, p: c[2], m: c[3] || 0 }; };
  let S, type = cfg.types[0].k, view = 'board', tab = 0, day = 0, open = false, known = new Set(), mute = false, undo = null;

  /* ---- data ---- */
  const make = o => ({ id: Math.random().toString(36).slice(2, 9), type: cfg.types[0].k, st: 0, made: Date.now(), who: '', tel: '', at: null, lines: [], info: [], note: '', res: null, paid: '', pics: [], x: {}, no: o.no ?? S.next++, ...o });
  const fresh = () => { S = { day: TODAY, next: cfg.no || 201, list: [] }; cfg.seed(C); };
  const put = o => { const x = make(o); S.list.push(x); return x; };
  // A sample booking: finished, under way or still to come, depending on the clock
  const book = o => { const x = put({ ...o, seed: 1 }), now = Date.now(), end = x.at + mins(x) * 6e4; if (end < now) { x.st = last(x); x.paid = x.no % 2 ? 'card' : 'cash'; x.paidAt = x.at; } else x.st = x.at <= now && last(x) > 2 ? 2 : 1; return x; };
  // First open time from now, and who is free then
  const soon = (k, len) => { const y = typ(k); for (let i = 0; i < 14; i++) for (const s of slots(k, i)) { if (s < Date.now() || (y.closed || []).includes(new Date(s).getDay())) continue; for (let r = 0; r < (y.res?.length || 1); r++) if (!taken(k, y.res ? r : null, s, len || y.len || 30)) return { at: s, res: y.res ? r : null }; } return { at: null, res: null }; };
  const C = { at, line, put, book, soon, taken: (...a) => taken(...a), slots: (...a) => slots(...a) };
  const read = () => { try { const s = JSON.parse(localStorage.getItem(KEY)); if (s?.day === TODAY) { S = s; return true; } } catch {} return false; };
  const write = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { try { localStorage.setItem(KEY, JSON.stringify({ ...S, list: S.list.map(x => ({ ...x, pics: [] })) })); } catch {} } };
  const get = id => S.list.find(x => x.id === id);
  // The booking that blocks this person or room at this time, if any
  const taken = (k, res, from, len, skip) => S.list.find(x => x.type === k && x.res === res && x.id !== skip && x.st >= 0 && x.at !== null && x.at < from + len * 6e4 && from < x.at + mins(x) * 6e4);
  const slots = (k, i) => { const y = typ(k), out = []; for (let m = y.open; m < y.shut; m += y.step || 30) out.push(at(i, m)); return out; };
  if (!read()) { fresh(); write(); }
  S.list.forEach(x => known.add(x.id));
  const changed = () => { write(); draw(); cfg.change?.(); };
  const keepUndo = () => { undo = JSON.stringify(S); };

  /* ---- sound: a small bell made in the browser, so there is no file to load ---- */
  let ctx;
  const wake = () => { try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; ctx ??= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state !== 'running') return ctx.resume().then(sndBtn); } catch {} return Promise.resolve(); };
  const ring = () => { if (mute) return; wake()?.then(() => { if (!ctx || ctx.state !== 'running') return; const v = ctx.createGain(); v.gain.value = .5; v.connect(ctx.destination); desk.rings = (desk.rings || 0) + 1;
    (cfg.tune || [784, 1047, 1319]).forEach((f, i) => [[1, .5], [2.76, .12], [5.4, .05]].forEach(([k, g]) => { const o = ctx.createOscillator(), a = ctx.createGain(), s = ctx.currentTime + .02 + i * .16; o.frequency.value = f * k; a.gain.setValueAtTime(.0001, s); a.gain.exponentialRampToValueAtTime(g, s + .012); a.gain.exponentialRampToValueAtTime(.0001, s + 1.1 / k); o.connect(a).connect(v); o.start(s); o.stop(s + 1.2); })); }); try { navigator.vibrate?.([120, 60, 120]); } catch {} };
  const listen = () => { const n = S.list.filter(x => !known.has(x.id)); n.forEach(x => known.add(x.id)); const loud = n.filter(x => x.hot); if (loud.length) { ring(); toast(tx(loud[0].say) || `${t('وصل الآن: ', 'Just in: ')}${tx(loud[0].who) || '#' + loud[0].no}`); if (loud[0].type !== type) { type = loud[0].type; } tab = loud[0].st; view = 'board'; return true; } };

  /* ---- layout ---- */
  const btn = document.createElement('button'); btn.className = 'deskbtn'; btn.type = 'button'; btn.innerHTML = '<span></span><i></i>'; $('.top').insertBefore(btn, $('#lang'));
  const strip = document.createElement('div'); strip.className = 'live'; strip.hidden = true; strip.style.display = 'none'; strip.setAttribute('role', 'status'); $('.top').after(strip);
  const el = document.createElement('div'); el.id = 'desk'; el.hidden = true; el.setAttribute('role', 'region'); document.body.append(el);
  const note = document.createElement('div'); note.id = 'dtoast'; note.hidden = true; note.setAttribute('role', 'status');
  const sheet = document.createElement('dialog'); sheet.className = 'sheet'; document.body.append(sheet);
  const bell = off => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4"/>${off ? '<path d="M3 3l18 18"/>' : ''}</svg>`;
  el.innerHTML = '<header class="dh"></header><div class="dbar"></div><div class="dtabs"></div><div class="days ddays"></div><div class="dcols"></div>'; el.append(note);
  const [head, bar, tabs, dd, cols] = el.children;
  const quiet = () => mute || !ctx || ctx.state !== 'running';
  const sndBtn = () => { const b = $('[data-a=snd]', head); if (!b) return; b.innerHTML = bell(quiet()); b.classList.toggle('off', quiet()); b.setAttribute('aria-label', quiet() ? t('شغّل الصوت', 'Turn sound on') : t('أوقف الصوت', 'Turn sound off')); };
  const ago = ms => { const m = Math.max(0, Math.round((Date.now() - ms) / 6e4)); return m < 1 ? t('الآن', 'just now') : m < 60 ? t(`قبل ${m} د`, `${m} min ago`) : t(`قبل ${Math.floor(m / 60)} س`, `${Math.floor(m / 60)} h ago`); };
  const when = x => x.at === null ? `<span data-ago="${x.made}">${ago(x.made)}</span>` : `<span>${mid(x.at) === mid() ? t('اليوم', 'Today') : `${dayName(new Date(x.at))} ${dayDate(new Date(x.at))}`}${t('، ', ', ')}${hm(x.at)}</span>`;
  const extras = x => (typ(x).extra || []).filter(e => e.type !== 'color' && x.x[e.k] !== undefined && x.x[e.k] !== '').map(e => e.opts ? tx(e.opts[x.x[e.k]]) : `${tx(e.n)} ${x.x[e.k]}`);
  const PAY = { cash: ['نقدًا', 'Cash'], card: ['بطاقة', 'Card'] };
  const ticket = x => { const y = typ(x), g = y.stages[x.st]?.[1], sub = [...extras(x), view !== 'day' && x.res !== null && y.res?.length > 1 ? tx(y.res[x.res]) : ''].filter(v => v && v !== tx(x.who)).join(t('، ', ', '));
    return `<article class="tk ${x.hot ? 'hot' : ''} ${view === 'day' && !x.st ? 'wait' : ''}" data-id="${x.id}"><header><b>#${x.no}</b>${when(x)}</header><h4>${esc(tx(x.who) || t('زبون', 'Customer'))}</h4>${sub ? `<p><b>${esc(sub)}</b></p>` : ''}${x.tel ? `<p class="inf"><a href="tel:${esc(x.tel.replace(/[^+\d]/g, ''))}" aria-label="${t('اتصل', 'Call')} ${esc(x.tel)}"><bdi dir="ltr">${esc(x.tel)}</bdi></a></p>` : ''}
    ${x.lines.length ? `<ul>${x.lines.map(l => `<li>${l.q > 1 || cfg.kitchen ? `<b>${l.q} ×</b> ` : ''}${esc(tx(l.n))}</li>`).join('')}</ul>` : ''}${x.note ? `<p class="nt">${esc(tx(x.note))}</p>` : ''}
    ${x.info.map(i => `<p class="inf">${esc(tx(i[0]))}: ${/^https:/.test(tx(i[1])) ? `<a href="${esc(tx(i[1]))}" target="_blank" rel="noopener">${t('افتح الخريطة', 'Open map')}</a>` : esc(tx(i[1]))}</p>`).join('')}
    ${x.pics.length ? `<div class="pics">${x.pics.map(p => `<img src="${p}" alt="${t('صورة من الزبون', 'Photo from the customer')}">`).join('')}</div>` : ''}
    <div class="pay"><b>${total(x) ? sar(total(x)) : ''}</b>${total(x) || x.paid ? `<span class="tag ${x.paid ? 'ok' : 'no'}">${x.paid ? `${t('مدفوع', 'Paid')}${t('، ', ', ')}${t(...PAY[x.paid]).toLowerCase()}` : t('لم يُدفع', 'Not paid')}</span>` : ''}</div>
    <div class="act">${g ? `<button class="btn" data-a="go">${tx(g)}</button>` : ''}<button class="s" data-a="edit">${t('عدّل', 'Edit')}</button><button class="s" data-a="bill">${t('إيصال', 'Receipt')}</button>${!x.st && y.no !== false ? `<button class="s" data-a="no">${t('اعتذر', 'Decline')}</button>` : ''}</div></article>`; };
  const hotN = k => S.list.filter(x => x.type === k && x.hot && x.st >= 0).length;
  function chrome() {
    btn.firstChild.textContent = t('الموظفين', 'Staff'); btn.setAttribute('aria-label', t('شاشة الموظفين', 'Staff screen'));
    const n = S.list.filter(x => x.hot && x.st >= 0).length; if (btn.lastChild.textContent !== String(n || '')) { btn.lastChild.textContent = n || ''; bump(btn.lastChild); }
    // Follow-up strip on the customer's side
    let mine = []; try { mine = JSON.parse(sessionStorage.getItem(KEY + '-mine')) || []; } catch {}
    const m = mine.map(get).filter(Boolean), show = m.length && !open; strip.hidden = !show; strip.style.display = show ? '' : 'none';
    if (m.length) { const lo = m.reduce((a, x) => x.st < a.st ? x : a), y = typ(lo), txt = lo.st < 0 ? t('نعتذر، لم نتمكن من قبوله', 'Sorry, we could not accept it') : lo.st ? tx(y.stages[lo.st][0]) : t('وصل وينتظر الرد', 'Received, waiting for a reply'), was = strip.dataset.s;
      strip.innerHTML = `<span>${tx(y.word || ['طلبك', 'Your order'])} #${lo.no}</span><b>${txt}</b><span class="bars" aria-hidden="true">${y.stages.map((_, i) => `<i class="${i <= lo.st ? 'on' : ''}"></i>`).join('')}</span>`; strip.dataset.s = lo.id + lo.st; if (was && was !== strip.dataset.s) anim($('b', strip), [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }]); }
  }
  function draw() {
    chrome(); if (!open) return;
    const y = typ(type), mine = S.list.filter(x => x.type === type && x.st >= 0), end = y.stages.length - 1, old = new Map($$('.tk', cols).map(e => [e.dataset.id, e.getBoundingClientRect()])), had = document.activeElement?.closest?.('.tk')?.dataset.id;
    if (!y.book) view = 'board';
    head.innerHTML = `<b>${tx(cfg.name)}<small>${t('شاشة الموظفين', 'Staff screen')}</small></b><button data-a="snd"></button><button data-a="lang" aria-label="${t('English', 'العربية')}">${t('EN', 'ع')}</button><button data-a="shut">${t('شاشة الزبون', 'Customer')}</button>`; sndBtn();
    const doneToday = S.list.filter(x => x.paid && x.st >= 0 && (x.paidAt || x.made) >= mid()), cash = doneToday.reduce((a, x) => a + total(x), 0), wait = S.list.filter(x => x.st === 0 && typ(x).no !== false).length, prev = $('.cash', bar)?.now;
    bar.innerHTML = `<div class="sum"><span>${t('بانتظار الرد', 'Waiting')}<b>${wait}</b></span><span>${t('دخل اليوم', "Today's sales")}<b class="cash"></b></span></div>${cfg.types.length > 1 ? `<div class="seg">${cfg.types.map(k => `<button class="chip" data-type="${k.k}" aria-pressed="${k.k === type}">${tx(k.n)}${hotN(k.k) ? `<u class="hot">${hotN(k.k)}</u>` : ''}</button>`).join('')}</div>` : ''}${y.book ? `<div class="seg">${[['board', 'المراحل', 'Stages'], ['day', 'اليوميات', 'Diary']].map(v => `<button class="chip" data-view="${v[0]}" aria-pressed="${v[0] === view}">${t(v[1], v[2])}</button>`).join('')}</div>` : ''}<button class="btn alt" data-a="try">${t('جرّب وصول طلب', 'Send a test one')}</button><button class="btn" data-a="new">${tx(y.add || ['أضف طلبًا', 'Add order'])}</button>`;
    const c = $('.cash', bar); c.now = prev ?? cash; count(c, cash, sar);
    const by = (a, b) => (a.at ?? a.made) - (b.at ?? b.made);
    if (view === 'day') {
      tabs.style.display = 'none'; dd.style.display = '';
      const sx = dd.scrollLeft; dd.innerHTML = Array.from({ length: 7 }, (_, i) => { const d = new Date(dayAt(i)); return `<button class="chip" data-day="${i}" aria-pressed="${i === day}"><b>${i ? dayName(d) : t('اليوم', 'Today')}</b><span>${dayDate(d)}</span></button>`; }).join(''); dd.scrollLeft = sx;
      const R = y.res || [y.n]; if (R.length > 1) { tabs.style.display = ''; tabs.innerHTML = R.map((r, i) => `<button class="chip" data-tab="${i}" aria-pressed="${i === Math.min(tab, R.length - 1)}">${tx(r)}</button>`).join(''); }
      cols.innerHTML = R.map((r, i) => { const l = mine.filter(x => (x.res ?? 0) === i && x.at !== null && mid(x.at) === dayAt(day)).sort(by); return `<section class="dcol ${i === Math.min(tab, R.length - 1) ? 'on' : ''}"><header><h3>${tx(r)}</h3><button data-add="${i}" aria-label="${t('أضف موعدًا', 'Add booking')}, ${tx(r)}">+</button></header><div class="dlist">${l.map(ticket).join('') || `<p class="dnone">${t('لا توجد مواعيد في هذا اليوم.', 'No bookings on this day.')}</p>`}</div></section>`; }).join('');
    } else {
      tabs.style.display = ''; dd.style.display = 'none'; tab = Math.min(tab, end);
      const L = y.stages.map((s, i) => { const a = mine.filter(x => x.st === i), near = y.book && i ? a.filter(x => !x.seed || x.at < dayAt(1)) : a; near.sort(i === end ? (p, q) => (q.paidAt || q.at || q.made) - (p.paidAt || p.at || p.made) : i ? by : (p, q) => (q.hot ? 1 : 0) - (p.hot ? 1 : 0) || q.made - p.made); return [near, a.length - near.length]; });
      tabs.innerHTML = y.stages.map((s, i) => `<button class="chip" data-tab="${i}" aria-pressed="${i === tab}">${tx(s[0])}<u class="${L[i][0].some(x => x.hot) ? 'hot' : ''}">${L[i][0].length}</u></button>`).join('');
      cols.innerHTML = y.stages.map((s, i) => `<section class="dcol bd ${i === tab ? 'on' : ''}"><header><h3>${tx(s[0])}</h3><span>${L[i][0].length}</span></header><div class="dlist">${L[i][0].slice(0, 25).map(ticket).join('') || `<p class="dnone">${i ? t('لا يوجد شيء هنا الآن.', 'Nothing here right now.') : t('لا يوجد جديد. الطلب التالي يظهر هنا مع صوت تنبيه.', 'Nothing new. The next one appears here with a sound.')}</p>`}${L[i][1] ? `<button class="dmore" data-view="day">${t(`${L[i][1]} في أيام أخرى`, `${L[i][1]} on other days`)}</button>` : ''}</div></section>`).join('');
    }
    // Cards glide to their new column; new ones drop in
    if (old.size) $$('.tk', cols).forEach(e => { const a = old.get(e.dataset.id), b = e.getBoundingClientRect(); if (!b.width) return; if (!a) anim(e, [{ opacity: 0, transform: 'translateY(-40px) scale(.9)' }, { opacity: 1, transform: 'none' }], { duration: 480 }); else if (a.width && (Math.abs(a.left - b.left) > 2 || Math.abs(a.top - b.top) > 2)) anim(e, [{ transform: `translate(${a.left - b.left}px,${a.top - b.top}px)`, zIndex: 3 }, { transform: 'none', zIndex: 3 }], { duration: 460, easing: 'cubic-bezier(.3,.9,.3,1)' }); });
    if (had) $(`.tk[data-id="${had}"] button`, cols)?.focus({ preventScroll: true });
  }
  let tm; const toast = (s, back) => { clearTimeout(tm); note.innerHTML = `<span>${esc(s)}</span>${back ? `<button data-a="undo">${t('تراجع', 'Undo')}</button>` : ''}`; note.hidden = false; anim(note, [{ opacity: 0, transform: 'translateY(30px)' }, { opacity: 1, transform: 'none' }]); tm = setTimeout(() => note.hidden = true, 5000); };

  /* ---- open and close: grows out of the button that was pressed ---- */
  const main = () => $$('body>header,body>main,body>footer,#cart');
  const show = from => { if (open) return; open = true; const r = (from || btn).getBoundingClientRect(), p = `${r.left + r.width / 2}px ${r.top + r.height / 2}px`; el.hidden = false; document.documentElement.style.overflow = 'hidden'; main().forEach(e => e.inert = true); wake(); draw();
    anim(el, [{ clipPath: `circle(0px at ${p})` }, { clipPath: `circle(150% at ${p})` }], { duration: 620, easing: 'cubic-bezier(.5,0,.2,1)' }); setTimeout(() => { if (listen()) draw(); }, calm ? 0 : 420); $('[data-a=shut]', head).focus({ preventScroll: true }); };
  const hide = () => { if (!open) return; const r = $('[data-a=shut]', head).getBoundingClientRect(), p = `${r.left + r.width / 2}px ${r.top + r.height / 2}px`, end = () => { el.hidden = true; }; open = false; document.documentElement.style.overflow = ''; main().forEach(e => e.inert = false); note.hidden = true; chrome(); cfg.change?.();
    const a = anim(el, [{ clipPath: `circle(150% at ${p})` }, { clipPath: `circle(0px at ${p})` }], { duration: 480, easing: 'cubic-bezier(.5,0,.2,1)' }); a ? a.onfinish = end : end(); btn.focus({ preventScroll: true }); };
  document.addEventListener('click', e => { if (e.target.closest('.deskbtn,[data-desk]')) { e.preventDefault(); show(e.target.closest('.deskbtn,[data-desk]')); $('#msg')?.close?.(); } });

  /* ---- actions ---- */
  const step = (x, to, msg) => { x.st = to; delete x.hot; if (to === 1 && x.res === null && typ(x).res) { const load = typ(x).res.map((_, i) => S.list.filter(z => z.res === i && z.st > 0 && z.st < last(z)).length); x.res = load.indexOf(Math.min(...load)); } cfg.moved?.(x); changed(); toast(msg || `#${x.no}: ${tx(typ(x).stages[to][0])}`, true); };
  el.addEventListener('click', e => { wake(); const b = e.target.closest('button'); if (!b) return; const d = b.dataset, x = get(b.closest('.tk')?.dataset.id);
    if (d.type) { type = d.type; tab = 0; draw(); return; }
    if (d.view) { view = d.view; tab = 0; draw(); $$('.dcol.on .tk,.dcol .tk', cols).slice(0, 12).forEach((c, i) => anim(c, [{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { delay: i * 35, fill: 'backwards' })); return; }
    if (d.tab) { const from = tab; tab = +d.tab; $$('.chip', tabs).forEach((c, i) => c.setAttribute('aria-pressed', i === tab)); $$('.dcol', cols).forEach((c, i) => c.classList.toggle('on', i === tab)); anim($('.dcol.on', cols), [{ opacity: 0, transform: `translateX(${(tab > from ? 1 : -1) * t(-30, 30)}px)` }, { opacity: 1, transform: 'none' }], { duration: 280, easing: 'ease-out' }); b.scrollIntoView({ block: 'nearest', inline: 'center', behavior: calm ? 'auto' : 'smooth' }); return; }
    if (d.day) { day = +d.day; draw(); return; }
    if (d.add) { form(null, { res: +d.add, day }); return; }
    if (d.a === 'shut') hide();
    if (d.a === 'lang') $('#lang').click();
    if (d.a === 'snd') { if (quiet() && !mute) wake().then(ring); else { mute = !mute; if (!mute) ring(); } sndBtn(); bump(b); }
    if (d.a === 'try') { add(cfg.sample(C)); }
    if (d.a === 'new') form();
    if (d.a === 'undo' && undo) { S = JSON.parse(undo); undo = null; note.hidden = true; changed(); }
    if (!x) return;
    if (d.a === 'edit') form(x);
    if (d.a === 'bill') bill(x);
    if (d.a === 'no') { keepUndo(); x.st = -1; delete x.hot; changed(); toast(t(`اعتذرت عن #${x.no}`, `#${x.no} declined`), true); }
    if (d.a === 'go') { if (x.st + 1 === last(x) && !x.paid && total(x)) { bill(x, true); return; } if (x.st + 1 === last(x)) x.paidAt = Date.now(); keepUndo(); step(x, x.st + 1); }
  });

  /* ---- add or edit by hand ---- */
  function form(x, pre = {}) {
    const y = typ(x || type), isNew = !x, f = x ? JSON.parse(JSON.stringify(x)) : { type: y.k, st: y.first ?? 1, who: '', tel: '', at: null, res: y.res ? pre.res ?? 0 : null, lines: [], info: [], note: '', paid: '', pics: [], x: {}, made: Date.now() };
    let di = f.at === null ? pre.day ?? 0 : Math.round((mid(f.at) - mid()) / DAY), err = '', sure = false; const orig = f.at;
    (y.extra || []).forEach(e => { f.x[e.k] ??= e.opts ? 0 : e.def ?? ''; });
    const ok = s => !taken(y.k, f.res, s, mins(f), f.id), nextFree = () => { for (; di < 14; di++) { const s = slots(y.k, di).find(s => s > Date.now() - 6e5 && ok(s)); if (s && !(y.closed || []).includes(new Date(s).getDay())) return s; if (pre.day !== undefined && di === pre.day) break; } return null; };
    if (isNew && y.book) f.at = nextFree();
    const paint = foc => { const sc = $('.sb', sheet)?.scrollTop || 0, all = y.book ? [...new Set([...slots(y.k, di), ...(orig !== null && mid(orig) === dayAt(di) ? [orig] : [])])].sort((a, b) => a - b) : [];
      const chips = (k, a, cur) => `<div class="chips">${a.map((r, i) => `<button type="button" class="chip" data-${k}="${r[2] ?? i}" aria-pressed="${(r[2] ?? i) === cur}">${tx(r)}</button>`).join('')}</div>`;
      sheet.innerHTML = `<div class="sb"><h3>${isNew ? tx(y.add || ['أضف طلبًا', 'Add order']) : `${t('تعديل', 'Edit')} #${x.no}`}</h3>
      <div class="pair"><label>${tx(y.whoL || ['الاسم', 'Name'])}<input data-f="who" autocomplete="off" value="${esc(tx(f.who))}"></label><label>${t('الجوال', 'Mobile')}<input data-f="tel" inputmode="tel" dir="ltr" autocomplete="off" placeholder="05x xxx xxxx" value="${esc(f.tel)}"></label></div>
      ${(y.extra || []).map(e => e.opts ? `<label>${tx(e.n)}<select data-x="${e.k}">${e.opts.map((o, i) => `<option value="${i}" ${+f.x[e.k] === i ? 'selected' : ''}>${tx(o)}</option>`).join('')}</select></label>` : `<label>${tx(e.n)}<input data-x="${e.k}" ${e.type === 'color' ? 'type="color"' : 'inputmode="numeric" dir="ltr" autocomplete="off"'} value="${esc(f.x[e.k])}"></label>`).join('')}
      ${y.res?.length > 1 ? `<div><p class="lb">${tx(y.resL || ['الموظف', 'Staff member'])}</p>${chips('r', y.res, f.res)}</div>` : ''}
      ${y.book ? `<div class="pair"><label>${t('اليوم', 'Day')}<select data-d>${Array.from({ length: 14 }, (_, i) => i).concat(di < 0 ? [di] : []).map(i => { const d = new Date(dayAt(i)); return `<option value="${i}" ${i === di ? 'selected' : ''}>${i ? `${dayName(d)} ${dayDate(d)}` : t('اليوم', 'Today')}</option>`; }).join('')}</select></label><label>${t('الوقت', 'Time')}<select data-t>${f.at === null ? `<option value="">${t('اختر', 'Choose')}</option>` : ''}${all.map(s => { const o = ok(s); return `<option value="${s}" ${s === f.at ? 'selected' : ''} ${o ? '' : 'disabled'}>${hm(s)}${o ? '' : t(' (محجوز)', ' (busy)')}</option>`; }).join('')}</select></label></div>` : ''}
      <div><p class="lb">${tx(y.itemL || ['الأصناف', 'Items'])}</p><div class="cat">${y.items.map((c, i) => `<button type="button" class="chip" data-c="${i}">+ ${t(c[0], c[1])}</button>`).join('')}<button type="button" class="chip" data-c="-1">+ ${t('شيء آخر', 'Something else')}</button></div>
      ${f.lines.map((l, i) => `<div class="ln">${l.own ? `<input data-ln="${i}" aria-label="${t('الاسم', 'Item name')}" placeholder="${t('اكتب الاسم', 'Item name')}" value="${esc(tx(l.n))}">` : `<span>${esc(tx(l.n))}</span>`}<div class="q"><button type="button" data-m="${i}" aria-label="${t('أنقص', 'Remove one')}">−</button><span>${l.q}</span><button type="button" data-p="${i}" aria-label="${t('زد', 'Add one')}">+</button></div><input data-lp="${i}" inputmode="decimal" dir="ltr" aria-label="${t('السعر', 'Price')}" value="${l.p}"></div>`).join('')}</div>
      <p style="font-size:20px"><b>${t('المجموع: ', 'Total: ')}<span class="ft">${sar(total(f))}</span></b></p>
      <div><p class="lb">${t('الدفع', 'Payment')}</p>${chips('pay', [['لم يُدفع', 'Not paid', ''], [...PAY.cash, 'cash'], [...PAY.card, 'card']], f.paid)}</div>
      ${isNew ? '' : `<div><p class="lb">${t('المرحلة', 'Stage')}</p>${chips('s', y.stages.map(s => s[0]), f.st)}</div>`}
      <label>${t('ملاحظة', 'Note')}<input data-f="note" autocomplete="off" value="${esc(tx(f.note))}"></label></div>
      <div class="sf"><p class="err" role="alert" style="flex:1 1 100%;min-height:0">${esc(err)}</p><button class="btn" data-a="save">${t('احفظ', 'Save')}</button><button class="btn alt" data-a="close">${t('إغلاق', 'Close')}</button>${isNew ? '' : `<button class="btn danger" data-a="del">${sure ? t('اضغط مرة ثانية للإلغاء', 'Tap again to cancel it') : tx(y.del || ['ألغِ الطلب', 'Cancel order'])}</button>`}</div>`;
      $('.sb', sheet).scrollTop = sc; if (foc) $(foc, sheet)?.focus({ preventScroll: true }); };
    const say = m => { err = m; const p = $('.err', sheet); p.textContent = m; anim(p, [{ translate: '0' }, { translate: '-6px' }, { translate: '6px' }, { translate: '0' }], { duration: 260 }); };
    const refit = () => { err = ''; if (y.book && f.at !== null && !ok(f.at)) { err = t('هذا الوقت لم يعد مناسبًا، اختر وقتًا آخر.', 'That time no longer fits. Choose another.'); f.at = null; } };
    const num = v => Math.max(0, +v.replace(/[٠-٩]/g, c => c.charCodeAt(0) - 1632).replace('٫', '.') || 0);
    sheet.oninput = e => { const d = e.target.dataset; if (d.f) f[d.f] = e.target.value; if (d.x && !e.target.matches('select')) f.x[d.x] = e.target.value; if (d.ln) f.lines[d.ln].n = e.target.value; if (d.lp) { f.lines[d.lp].p = num(e.target.value); $('.ft', sheet).textContent = sar(total(f)); } };
    sheet.onchange = e => { const d = e.target.dataset; if (d.x && e.target.matches('select')) f.x[d.x] = +e.target.value; if ('d' in d) { di = +e.target.value; const m = f.at === null ? null : at(di, (f.at - mid(f.at)) / 6e4); f.at = m !== null && slots(y.k, di).includes(m) && ok(m) ? m : slots(y.k, di).find(s => s > Date.now() && ok(s)) ?? null; paint('[data-d]'); } if ('t' in d) { f.at = +e.target.value || null; err = ''; } };
    sheet.onclick = e => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
      if (d.r) { f.res = +d.r; refit(); if (f.at === null && y.book) f.at = nextFree(); paint(`[data-r="${d.r}"]`); }
      if (d.c) { const i = +d.c; if (i < 0) { f.lines.push({ n: '', q: 1, p: 0, own: 1 }); paint(`[data-ln="${f.lines.length - 1}"]`); } else { const c = y.items[i], h = f.lines.find(l => l.n[1] === c[1] && !l.own); h ? h.q++ : f.lines.push(line(i, 1, y.k)); refit(); paint(`[data-c="${i}"]`); } bump($('.ft', sheet)); }
      if (d.p || d.m) { const i = +(d.p ?? d.m), l = f.lines[i]; l.q += d.p ? 1 : -1; if (!l.q) f.lines.splice(i, 1); refit(); paint(d.p ? `[data-p="${i}"]` : `[data-m="${i}"]`); }
      if ('pay' in d) { f.paid = d.pay; paint(`[data-pay="${d.pay}"]`); }
      if (d.s) { f.st = +d.s; paint(`[data-s="${d.s}"]`); }
      if (d.a === 'close') sheet.close();
      if (d.a === 'del') { if (!sure) { sure = true; paint('[data-a=del]'); return; } keepUndo(); x.st = -1; delete x.hot; sheet.close(); changed(); toast(t(`أُلغي #${x.no}`, `#${x.no} cancelled`), true); }
      if (d.a === 'save') { const q = (y.extra || []).find(e => e.req && !String(f.x[e.k]).trim()); f.lines = f.lines.filter(l => !l.own || String(tx(l.n)).trim());
        if (q) return say(t(`اكتب ${q.n[0]}`, `Enter the ${q.n[1].toLowerCase()}`)); if (!String(tx(f.who)).trim() && !f.lines.length) return say(t('اكتب الاسم أو أضف صنفًا', 'Enter a name or add an item')); if (y.book && f.at === null) return say(t('اختر وقتًا', 'Choose a time'));
        const c = y.book && taken(y.k, f.res, f.at, mins(f), f.id); if (c) return say(t(`محجوز في هذا الوقت لـ ${tx(c.who)} (${hm(c.at)})`, `Already booked for ${tx(c.who)} (${hm(c.at)})`)); const dup = cfg.check?.(f, S.list); if (dup) return say(dup);
        keepUndo(); if (f.paid && !(x?.paid)) f.paidAt = Date.now(); if (!f.paid) delete f.paidAt; let n = x; if (isNew) { n = make(f); S.list.push(n); known.add(n.id); } else { Object.assign(x, f); if (f.st || f.st < 0) delete x.hot; if (!f.paidAt) delete x.paidAt; } sheet.close(); if (view === 'board') tab = n.st; else { day = Math.max(0, Math.min(6, di)); tab = n.res ?? 0; } cfg.moved?.(n); changed(); toast(isNew ? t(`أُضيف #${n.no}`, `#${n.no} added`) : t(`حُفظ #${n.no}`, `#${n.no} saved`), true); const c2 = $(`.tk[data-id="${n.id}"]`, cols); c2?.scrollIntoView({ block: 'nearest' }); bump(c2); } };
    paint(); if (!sheet.open) sheet.showModal(); $('.sb', sheet).scrollTop = 0;
  }

  /* ---- receipt: preview, payment, print and WhatsApp ---- */
  const SLIP = `.slip{width:100%;max-width:300px;margin:0 auto;background:#fff;color:#000;padding:18px 16px 22px;font:14px/1.5 var(--body,"IBM Plex Sans Arabic"),Tahoma,Arial,sans-serif;position:relative}.slip h4{font-size:21px;line-height:1.25;margin:0;text-align:center}.slip p{margin:0;text-align:center}.slip hr{border:0;border-top:1.5px dashed #000;margin:10px 0}.slip div{display:flex;justify-content:space-between;gap:12px;padding:2px 0}.slip div span:last-child{text-align:end;white-space:nowrap}.slip .w span:last-child{white-space:normal;overflow-wrap:anywhere}.slip .T{font-size:20px;font-weight:700}.slip .K{font-size:19px;font-weight:700;justify-content:flex-start}.slip .pdst{display:block;position:absolute;left:50%;top:46%;padding:4px 18px;border:4px solid #0b7a43;color:#0b7a43;border-radius:8px;font-size:28px;font-weight:800;line-height:1.3;transform:translate(-50%,-50%) rotate(-14deg);opacity:.85;pointer-events:none}`;
  const css = document.createElement('style'); css.textContent = SLIP; document.head.append(css);
  const slip = (x, kitchen, stamp) => { const y = typ(x), T = total(x), v = Math.round(T * 1500 / 115) / 100, R = (a, b, c = '') => `<div class="${c}"><span>${a}</span><span>${b}</span></div>`;
    return `<div class="slip" style="display:block" dir="${t('rtl', 'ltr')}"><h4>${tx(cfg.name)}</h4><p>${kitchen ? t('نسخة المطبخ', 'Kitchen copy') : t('إيصال للعرض، ليس فاتورة ضريبية', 'Sample receipt, not a tax invoice')}</p><hr>${R(t('الرقم', 'Number'), '#' + x.no)}${R(t('التاريخ', 'Date'), `${dayDate(new Date())}${t('، ', ', ')}${hm(Date.now())}`)}${tx(x.who) && !extras(x).includes(tx(x.who)) ? R(t('الاسم', 'Name'), esc(tx(x.who)), 'w') : ''}${x.at !== null ? R(t('الموعد', 'Booking'), `${dayDate(new Date(x.at))}${t('، ', ', ')}${hm(x.at)}`) : ''}${x.res !== null && y.res?.length > 1 ? R(tx(y.resL || ['الموظف', 'Staff']), tx(y.res[x.res]), 'w') : ''}${extras(x).map(e => `<p style="${kitchen ? 'font-size:22px;font-weight:700' : 'text-align:start'}">${esc(e)}</p>`).join('')}<hr>
    ${x.lines.map(l => kitchen ? `<div class="K"><span>${l.q} ×</span><span style="white-space:normal;text-align:start">${esc(tx(l.n))}</span></div>` : R(`${l.q > 1 ? l.q + ' × ' : ''}${esc(tx(l.n))}`, sar(l.q * l.p))).join('') || `<p>${t('لا توجد أصناف بعد', 'No items yet')}</p>`}${kitchen ? (x.note ? `<hr><p style="font-size:18px;font-weight:700">${esc(tx(x.note))}</p>` : '') : `<hr>${cfg.vat === false ? '' : R(t('منها ضريبة 15%', 'Includes 15% VAT'), sar(v))}${R(t('المجموع', 'Total'), sar(T), 'T')}${R(t('الدفع', 'Payment'), x.paid ? t(...PAY[x.paid]) : t('لم يُدفع', 'Not paid'))}<hr><p>${t('شكرًا لزيارتك', 'Thank you for your visit')}</p>`}${stamp && x.paid && !kitchen ? `<b class="pdst">${t('مدفوع', 'PAID')}</b>` : ''}</div>`; };
  const print = (x, kitchen) => { if (!printSlip(slip(x, kitchen), SLIP, $('.slip', sheet)?.offsetHeight)) toast(t('هذا المتصفح لا يدعم الطباعة. افتح الصفحة في Safari أو Chrome.', 'This browser cannot print. Open the page in Safari or Chrome.')); };
  function bill(x, take) {
    let kitchen = false; const wa = () => { let n = x.tel.replace(/\D/g, '').replace(/^00/, ''); n = /^0?5\d{8}$/.test(n) ? '966' + n.replace(/^0/, '') : /^9665\d{8}$/.test(n) ? n : ''; return `https://wa.me/${n}?text=${encodeURIComponent([`${tx(cfg.name)} #${x.no}`, ...x.lines.map(l => `${l.q} × ${tx(l.n)}: ${sar(l.q * l.p)}`), t('المجموع: ', 'Total: ') + sar(total(x)), x.paid ? t('مدفوع', 'Paid') : t('لم يُدفع', 'Not paid'), t('إيصال للعرض', 'Sample receipt')].join('\n'))}`; };
    const paint = stamp => { sheet.innerHTML = `<div class="sb"><h3>${take && !x.paid ? t('استلم المبلغ', 'Take payment') : t('الإيصال', 'Receipt')}</h3>${cfg.kitchen ? `<div class="chips"><button class="chip" data-k="0" aria-pressed="${!kitchen}">${t('إيصال الزبون', 'Customer receipt')}</button><button class="chip" data-k="1" aria-pressed="${kitchen}">${t('نسخة المطبخ', 'Kitchen copy')}</button></div>` : ''}<div class="roll">${slip(x, kitchen, true)}</div></div>
      <div class="sf">${!x.paid && total(x) ? `<button class="btn" data-pay="cash">${t('دفع نقدًا', 'Paid in cash')}</button><button class="btn" data-pay="card">${t('دفع بالبطاقة', 'Paid by card')}</button>` : ''}<button class="btn ${!x.paid && total(x) ? 'alt' : ''}" data-a="print">${t('اطبع', 'Print')}</button><a class="btn wa" target="_blank" rel="noopener" href="${wa()}">${t('واتساب', 'WhatsApp')}</a><button class="btn alt" data-a="close">${t('إغلاق', 'Close')}</button></div>`;
      if (stamp) { const s = $('.pdst', sheet), B = 'translate(-50%,-50%) rotate(-14deg)'; $('.roll', sheet).scrollIntoView({ block: 'center' }); anim(s, [{ transform: B + ' scale(3)', opacity: 0 }, { transform: B + ' scale(2.6)', opacity: 1, offset: .3, easing: 'cubic-bezier(.8,0,1,.5)' }, { transform: B + ' scale(.86)', offset: .6 }, { transform: B + ' scale(1.06)', offset: .8 }, { transform: B, opacity: .85 }], { duration: 560, easing: 'linear' }); anim($('.slip', sheet), [{ translate: '0 0' }, { translate: '0 7px' }, { translate: '0 -3px' }, { translate: '0 0' }], { duration: 300, delay: 330 }); } };
    sheet.oninput = sheet.onchange = null;
    sheet.onclick = e => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset; if (d.k) { kitchen = d.k === '1'; paint(); feed(); } if (d.a === 'close') sheet.close(); if (d.a === 'print') print(x, kitchen); if (d.pay) { keepUndo(); x.paid = d.pay; x.paidAt = Date.now(); kitchen = false; paint(true); if (take) step(x, last(x)); else { changed(); toast(t(`#${x.no} مدفوع`, `#${x.no} paid`), true); } } };
    // The paper feeds out of the printer slot
    const feed = () => anim($('.slip', sheet), [{ transform: 'translateY(-100%)' }, { transform: 'none' }], { duration: 750, easing: 'cubic-bezier(.3,.7,.3,1)' });
    paint(); if (!sheet.open) sheet.showModal(); feed();
  }
  sheet.addEventListener('close', unprint);

  /* ---- what the pages use ---- */
  function add(o, mine) { const a = [o].flat().map(q => make({ hot: 1, ...q })); S.list.push(...a); if (mine) try { sessionStorage.setItem(KEY + '-mine', JSON.stringify(a.map(x => x.id))); } catch {} if (open) listen(); changed(); return a; }
  const desk = { get shown() { return open; }, add, get, at, line, soon, taken, slots, total, mins, open: show, ring, all: k => S.list.filter(x => x.st >= 0 && (!k || x.type === k)), alert(x, say, msg) { if (msg) x.note = msg; x.say = say; x.hot = 1; known.delete(x.id); if (open) listen(); changed(); }, change: changed, reset() { try { sessionStorage.removeItem(KEY + '-mine'); } catch {} fresh(); known = new Set(S.list.map(x => x.id)); changed(); } };
  addEventListener('storage', e => { if (e.key !== KEY || !e.newValue) return; read(); if (open) listen(); draw(); cfg.change?.(); });
  setInterval(() => $$('[data-ago]', cols).forEach(e => e.textContent = ago(+e.dataset.ago)), 3e4);
  ready(() => { if (sheet.open) sheet.close(); draw(); });
  if (location.hash === '#staff') setTimeout(() => show(), 60);
  return desk;
}
// Names for sample bookings
const FOLK = [['فهد', 'Fahad'], ['ماجد', 'Majed'], ['تركي', 'Turki'], ['نواف', 'Nawaf'], ['هاني', 'Hani'], ['بدر', 'Badr'], ['زياد', 'Ziad'], ['سلمان', 'Salman'], ['منى', 'Mona'], ['ريم', 'Reem'], ['نورة', 'Noura'], ['لمى', 'Lama']];
