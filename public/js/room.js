// The wall of the internet café. Neon, a clock that's right, and the price list.
import { colour, MOTIF, carpet } from './kilim.js';
import { SPRITE, sprite } from './sprites.js';
import { write, width } from './font.js';
import { craiovaClock } from './town.js';
import { L } from './site.js';

const box = document.querySelector('.room');
if (box) {
  const c = box.querySelector('canvas'), g = c.getContext('2d'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const H = 74; let s, w, back, seen = true, t = 0;
  const R = (x, y, a, b, col) => { g.fillStyle = colour(col); g.fillRect(Math.round(x), Math.round(y), a, b); };
  const T = (m, x, y, col, k) => write(g, m, Math.round(x), Math.round(y), colour(col), k);
  const rug = carpet('sala de net', 61, 89);
  function still() { // everything that doesn't move, drawn once
    R(0, 0, w, H, '#1d1440'); for (let y = 0; y < H; y += 6) for (let x = (y / 6 % 2) * 6; x < w; x += 12) R(x, y, 11, 5, '#221849');
    R(0, H - 12, w, 12, 'u'); R(0, H - 13, w, 2, '#8a5238'); for (let x = 0; x < w; x += 16) R(x, H - 9, 1, 9, '#5a2f25');
    // a carpet on the wall, because of course there is
    const rx = w > 260 ? w - 74 : w - 1e3; for (let y = 0; y < 56; y++) for (let x = 0; x < 38; x++) R(rx + x, 3 + y, 1, 1, rug.get(Math.floor(x * 61 / 38), Math.floor(y * 89 / 56)));
    if (w > 330) { // the price list
      const p = w - 164; R(p, 8, 78, 46, 'u'); R(p + 1, 9, 76, 44, 'f'); T(L('PRICES', 'PREȚURI'), p + 5, 13, 'w'); [[L('1 HOUR', '1 ORĂ'), L('1 LEEK', '1 PRAZ')], [L('1 NIGHT', '1 NOAPTE'), L('5 LEEKS', '5 PRAJI')], [L('COFFEE', 'CAFEA'), 'HARVEST'], [L('PRINTER', 'IMPRIMANTĂ'), L('NO', 'NU')]].forEach(([a, b], i) => { T(a, p + 5, 22 + i * 8, 'o'); T(b, p + 74 - width(b), 22 + i * 8, 'l'); });
    }
    const f = document.createElement('canvas'); f.width = w; f.height = H; f.getContext('2d').drawImage(c, 0, 0); back = f;
  }
  function draw() {
    g.drawImage(back, 0, 0); const on = calm || !((t > 60 && t < 66) || (t > 71 && t < 73) || t % 460 > 454), name = 'SALA DE NET', k = Math.max(2, Math.min(5, Math.floor((w > 330 ? w - 184 : w > 260 ? w - 90 : w - 12) / 43))), nx = w > 260 ? 12 : Math.round((w - Math.max(115, width(name, k))) / 2), ny = k < 3 ? 16 : 12;
    if (on) { g.globalAlpha = .16; for (const d of [6, 4, 2]) R(nx - d, ny - d, width(name, k) + d * 2, 5 * k + d * 2, 'r'); g.globalAlpha = 1; }
    T(name, nx + 1, ny + 1, 'k', k); T(name, nx, ny, on ? 'r' : '#5b2438', k); if (on) for (const [dx, dy] of [[1, 1]]) if (k > 2) T(name, nx + dx, ny + dy, 'p', k); if (on && k > 2) T(name, nx, ny, 'r', k);
    const clock = craiovaClock(), time = `${String(Math.floor(clock.hour)).padStart(2, '0')}${(t >> 5) % 2 || calm ? ':' : ' '}${String(clock.minute).padStart(2, '0')}`, sub = 'NON-STOP', sy = ny + 5 * k + 7;
    T(sub, nx, sy, (t % 120 < 60) || calm ? 'l' : 'g', 2); R(nx + 70, sy - 3, 45, 16, 'k'); T(time, nx + 74, sy, 'y', 2);
    if (w > 200) { const x = calm ? 40 : ((t * .35) % (w + 60)) - 30; g.drawImage(sprite((t >> 3) % 2 && !calm ? SPRITE.cat : [...SPRITE.cat.slice(0, 7), '...w.w.w.w..', '...w.w.w.w..'], true), x, H - 21); }
  }
  const fit = () => { const W = box.clientWidth; s = W >= 900 ? 4 : 3; w = Math.ceil(W / s); c.width = w; c.height = H; c.style.width = w * s + 'px'; box.style.height = H * s + 'px'; box.style.setProperty('--s', s + 'px'); still(); draw(); };
  let last = 0; const loop = (now) => { if (!seen || document.hidden) { last = 0; return; } if (now - last > 30) { last = now; t += 2; draw(); } requestAnimationFrame(loop); };
  fit(); let timer; addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(fit, 80); });
  if (!calm) { new IntersectionObserver(([e]) => { const was = seen; seen = e.isIntersecting; if (seen && !was) requestAnimationFrame(loop); }).observe(box); document.addEventListener('visibilitychange', () => { if (!document.hidden) requestAnimationFrame(loop); }); requestAnimationFrame(loop); }
}
