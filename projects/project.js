// Shared by the project pages: picture viewer, gentle entrances, next cartridge.
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const anim = (el, k, o) => el && !calm ? el.animate(k, { duration: 450, easing: 'cubic-bezier(.2,1.3,.4,1)', ...o }) : null;
const ORDER = [['pokerpglink', 'PokeRPGLink'], ['thorcraft', 'ThorCraft'], ['riftbound-scanner', 'Riftbound Scanner'], ['living-dex', 'Living Dex'], ['conchilla', 'Conchilla'], ['mc-override-studio', 'e=mc^e'], ['lol-draft-tool', 'Roll for the Enemy']];
{
  const i = ORDER.findIndex(o => location.pathname.includes(o[0])), n = ORDER[(i + 1) % ORDER.length], a = $('#next');
  if (a) { a.href = n[0] + '.html'; a.append(Object.assign(document.createElement('b'), { textContent: n[1] })); }
  const shots = $$('.shots figure');
  if (shots.length) {
    const d = document.createElement('dialog'); let at = 0;
    d.innerHTML = '<img alt=""><p></p><div><button data-d="-1">Back</button><button data-d="0">Close</button><button data-d="1">Next</button></div>';
    document.body.append(d);
    const show = (k, dir = 0) => { at = (k + shots.length) % shots.length; const g = $('img', shots[at]); $('img', d).src = g.src; $('img', d).alt = g.alt; $('p', d).textContent = $('figcaption', shots[at]).textContent; if (dir) anim($('img', d), [{ opacity: 0, transform: `translateX(${dir * 50}px)` }, { opacity: 1, transform: 'none' }], { duration: 300 }); };
    shots.forEach((f, k) => $('button', f).onclick = () => { show(k); d.showModal(); });
    d.onclick = e => { const b = e.target.closest('button'); if (b && +b.dataset.d) show(at + +b.dataset.d, +b.dataset.d); else if (b || e.target === d) d.close(); };
    d.onkeydown = e => { const v = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (v) show(at + v, v); };
  }
  const io = new IntersectionObserver(l => l.filter(x => x.isIntersecting).forEach((x, k) => { io.unobserve(x.target); anim(x.target, [{ transform: 'translateY(26px)' }, { transform: 'none' }], { delay: k * 70, duration: 600, fill: 'backwards' }); }), { rootMargin: '0px 0px -8% 0px' });
  $$('.feat div,.steps li').forEach(e => io.observe(e));
}
// Buttons that swap the picture on the lower screen
function screens(box, list) {
  const s = $('.bot .scr'), p = $(box);
  s.innerHTML = list.map((x, i) => `<img src="${x[1]}" alt="${x[2]}" class="${i ? '' : 'on'}">`).join('');
  p.innerHTML = list.map((x, i) => `<button aria-pressed="${!i}">${x[0]}</button>`).join('');
  p.onclick = e => { const b = e.target.closest('button'); if (!b) return; const k = $$('button', p).indexOf(b); $$('button', p).forEach(q => q.setAttribute('aria-pressed', q === b)); $$('img', s).forEach((m, j) => m.classList.toggle('on', j === k)); };
}
