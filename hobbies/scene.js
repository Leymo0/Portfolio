// Low-resolution pixel sunset over the Jeddah corniche, drawn on any <canvas data-scene>.
{
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const SKY = [[27,18,51],[66,30,98],[150,44,112],[244,96,108],[255,179,122]];
const BAYER = [0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
const rnd = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
for (const c of document.querySelectorAll('canvas[data-scene]')) {
  const g = c.getContext('2d'), P = 4;
  let W, H, hz, back, stars, tick = 0;
  const build = () => {
    W = Math.max(40, Math.ceil(c.clientWidth / P)); H = Math.max(30, Math.ceil(c.clientHeight / P));
    c.width = W; c.height = H; hz = Math.round(H * .74);
    back = document.createElement('canvas'); back.width = W; back.height = H;
    const b = back.getContext('2d'), im = b.createImageData(W, hz), r = rnd(77);
    for (let y = 0; y < hz; y++) for (let x = 0; x < W; x++) {
      const v = y / hz * (SKY.length - 1), i = Math.min(SKY.length - 2, Math.floor(v)), steps = 5;
      const q = Math.min(1, Math.floor((v - i) * steps + BAYER[(y % 4) * 4 + x % 4] / 16) / steps), k = mix(SKY[i], SKY[i + 1], q), o = (y * W + x) * 4;
      im.data.set([...k, 255], o);
    }
    b.putImageData(im, 0, 0);
    const sx = Math.round(W * .7), R = Math.max(9, Math.round(Math.min(W, H) * .15));
    for (let y = -R; y <= R; y++) { const w = Math.round(Math.sqrt(R * R - y * y)); if (y > R * .15 && (y % 4 === 0)) continue; b.fillStyle = y < -R * .2 ? '#fff0b8' : '#ffd36b'; b.fillRect(sx - w, hz - Math.round(R * .55) + y, w * 2, 1); }
    // far then near buildings
    for (const [col, lit, min, max, seed] of [['#7d2c68','#c4587f',.06,.2,5],['#2c1950','#ffd36b',.04,.15,21]]) {
      const q = rnd(seed);
      for (let x = -3; x < W;) { const w = 5 + Math.floor(q() * 9), h = Math.round(H * (min + q() * (max - min))); b.fillStyle = col; b.fillRect(x, hz - h, w, h);
        if (q() < .3) b.fillRect(x + (w >> 1), hz - h - 5, 1, 5);
        b.fillStyle = lit; for (let yy = hz - h + 2; yy < hz - 2; yy += 3) for (let xx = x + 1; xx < x + w - 1; xx += 2) if (q() < .3) b.fillRect(xx, yy, 1, 1);
        x += w + (q() < .3 ? 2 : 0); }
    }
    // the tall fountain on the corniche
    const fx = Math.round(W * .9), fh = Math.round(H * .4);
    for (let y = 0; y < fh; y++) { b.fillStyle = y % 3 ? '#ffe7ea' : '#ffc4cf'; const w = y < fh * .3 ? 1 : 2; b.fillRect(fx + Math.round((1 - y / fh) * (1 - y / fh) * 5), hz - fh + y, w, 1); }
    stars = Array.from({ length: Math.round(W * hz / 420) }, () => [Math.floor(r() * W), Math.floor(r() * hz * .5), r() * 6]);
    back.sx = sx; back.R = R; back.fx = fx;
  };
  const draw = () => {
    g.drawImage(back, 0, 0);
    for (const [x, y, p] of stars) { if (Math.sin(tick * .35 + p) > -.4) { g.fillStyle = '#ffe9d6'; g.fillRect(x, y, 1, 1); } }
    for (let y = hz; y < H; y++) {
      const d = (y - hz) / (H - hz); g.fillStyle = `rgb(${mix([122,42,110],[30,19,62], Math.min(1, d * 1.3))})`; g.fillRect(0, y, W, 1);
      const w = back.R * (1.1 - d * .5) * (.55 + .45 * Math.sin(y * 1.9 + tick * .5));
      if (y % 2 === 0) { g.fillStyle = d < .5 ? '#ffc46b' : '#e8708a'; g.fillRect(Math.round(back.sx - w), y, Math.round(w * 2), 1); }
      const off = (y * 37 + Math.floor(tick * .4) * (y % 2 ? 1 : -1)); g.fillStyle = '#a24a8c';
      for (let x = 0; x < W; x += 29) g.fillRect(((x + off) % W + W) % W, y, 3 + y % 4, y % 3 ? 0 : 1);
    }
  };
  const ro = new ResizeObserver(() => { build(); draw(); }); ro.observe(c);
  if (!matchMedia('(prefers-reduced-motion:reduce)').matches) setInterval(() => { if (!document.hidden && W) { tick++; draw(); } }, 140);
}
}
