import { L } from '../site.js';
import { SPRITE } from '../sprites.js';
import { parked } from '../posters.js';
// A cat, Calea București, and dinner on whichever side it isn't.
export const size = (tall) => (tall ? [143, 169] : [208, 143]);
const C = 13;
export function make(m) {
  const rows = Math.floor(m.h / C), cols = Math.floor(m.w / C), mid = rows >> 1;
  let x, y, up, cars, lives, hurt, fed, owed;
  const kind = (r) => (r === 0 || r === rows - 1 ? 'side' : r === mid ? 'tram' : Math.abs(r - mid) === 3 ? 'grass' : 'road');
  // the traffic stays where it is when you get across, it only gets faster, and now and then a car joins
  const pace = () => (m.w < 180 ? .72 : 1) + Math.min(1.1, m.score * .045), car = (r, x) => { const tram = kind(r) === 'tram'; return { r, v: (tram ? 1.5 : .42 + ((r * 7) % 5) * .13) * (r % 2 ? 1 : -1), w: tram ? 60 : 20, x, c: 'yrbgpom'[Math.random() * 7 | 0], tram }; };
  const fill = () => { cars = []; for (let r = 1; r < rows - 1; r++) { if (kind(r) === 'grass') continue; const n = kind(r) === 'tram' ? 1 : 2, gap = (m.w + 40) / n; for (let i = 0; i < n; i++) cars.push(car(r, i * gap + Math.random() * gap * .3 - 30)); } };
  const join = () => { const r = 1 + (Math.random() * (rows - 2) | 0), row = cars.filter((c) => c.r === r), x = r % 2 ? -30 : m.w + 10; if (kind(r) !== 'road' || row.length > 2 || row.some((c) => Math.abs(c.x - x) < 48 || Math.abs(c.x - x) > m.w - 8)) return false; cars.push(car(r, x)); return true; };
  const home = () => { x = cols >> 1; y = up ? rows - 1 : 0; };
  return {
    start() { up = true; lives = 3; hurt = 0; fed = 0; owed = 0; home(); fill(); },
    press(k) {
      if (m.ended || hurt) return; const d = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1], fire: [0, up ? -1 : 1] }[k]; if (!d) return;
      x = Math.max(0, Math.min(cols - 1, x + d[0])); y = Math.max(0, Math.min(rows - 1, y + d[1])); m.beep(260, .03);
      if (y === (up ? 0 : rows - 1)) { m.add(); m.beep([520, 660, 880]); fed = 40; up = !up; if (m.score % 2 === 0) owed++; }
    },
    auto() { if (hurt || m.t % 7) return; const d = up ? -1 : 1, safe = (r) => cars.every((c) => { if (c.r !== r) return true; for (let t = 0; t <= 16; t += 4) { const q = c.x + c.v * pace() * t; if (q < x * C + 14 && q + c.w > x * C - 2) return false; } return true; }); if (safe(y + d)) this.press(d < 0 ? 'up' : 'down'); else if (!safe(y)) this.press(safe(y - d) && y - d > 0 && y - d < rows - 1 ? (d < 0 ? 'down' : 'up') : m.t % 2 ? 'left' : 'right'); },
    step() {
      if (fed) fed--; if (owed && m.t % 20 === 0 && join()) owed--;
      const fast = pace(); for (const c of cars) { c.x += c.v * fast; if (c.v > 0 && c.x > m.w + 10) { c.x = -c.w - 10; if (c.tram) m.beep([1320, 1320], .08, 'triangle'); } if (c.v < 0 && c.x + c.w < -10) { c.x = m.w + 10; if (c.tram) m.beep([1320, 1320], .08, 'triangle'); } } if (m.ended) return;
      if (hurt) { if (--hurt === 0) { if (lives <= 0) m.over(L("The cat is fine. It's offended, and it has six lives left.", 'Pisica e bine. E doar ofensată și mai are șase vieți.')); else home(); } return; }
      const X = x * C + 1; if (cars.some((c) => c.r === y && c.x < X + 10 && c.x + c.w > X + 1)) { hurt = 50; lives--; m.beep([900, 500, 300], .06); }
    },
    draw() {
      for (let r = 0; r < rows; r++) { const Y = r * C, k = kind(r); m.rect(0, Y, m.w, C, k === 'side' ? 't' : k === 'grass' ? 'g' : k === 'tram' ? '#4a5380' : '#59638f'); if (k === 'side') for (let i = 0; i < m.w; i += 10) { m.rect(i, Y + 4, 5, 1, 'a'); m.rect(i + 5, Y + 9, 5, 1, 'a'); } if (k === 'grass') { m.rect(0, Y, m.w, 1, 'a'); m.rect(0, Y + C - 1, m.w, 1, 'a'); for (let i = 5; i < m.w; i += 17) { m.rect(i, Y + 5, 1, 4, 'f'); m.rect(i - 1, Y + 3, 3, 2, 'ryp'[(i / 17 | 0) % 3]); m.rect(i + 8, Y + 7, 4, 1, 'l'); } } if (k === 'tram') { for (let i = 0; i < m.w; i += 6) m.rect(i, Y + 1, 2, 11, 'u'); m.rect(0, Y + 3, m.w, 1, 'a'); m.rect(0, Y + 9, m.w, 1, 'a'); } if (k === 'road' && kind(r + 1) === 'road') for (let i = 0; i < m.w; i += 14) m.rect(i, Y + C - 1, 7, 1, 'o'); }
      const bowl = up ? 0 : rows - 1; for (let i = 1; i < cols; i += 5) { m.rect(i * C + 2, bowl * C + 6, 9, 4, 'm'); m.rect(i * C + 3, bowl * C + 5, 7, 2, 'u'); m.rect(i * C + 4, bowl * C + 4, 2, 1, 'p'); m.rect(i * C + 7, bowl * C + 4, 2, 1, 'p'); }
      for (const c of cars) if (c.tram) { const Y = c.r * C + 1; m.rect(c.x, Y, c.w, 11, 'm'); m.rect(c.x, Y + 4, c.w, 3, 'o'); m.rect(c.x + (c.v > 0 ? c.w - 6 : 1), Y + 1, 5, 9, 's'); m.rect(c.x + 20, Y + 2, 16, 7, 'a'); m.rect(c.x + 27, Y - 1, 2, 13, 'k'); } else parked(m.rect, Math.round(c.x), c.r * C + 1, c.c);
      const X = x * C, Y = y * C + 2; if (hurt) { if ((hurt >> 2) % 2) m.put(SPRITE.catSit, X + 1, Y); m.text(hurt % 20 < 10 ? 'MIAU!' : 'MIAU', X - 2, Y - 7, 'o'); } else m.put(['side', 'grass'].includes(kind(y)) ? SPRITE.catSit : SPRITE.cat, X, Y, true);
      if (fed) m.text('+1', X + 3, Y + (up ? -7 : 13), up ? 'o' : 'w');
      for (let i = 0; i < 3; i++) m.rect(m.w - 8 - i * 7, 3, 5, 5, i < lives ? 'm' : 'a');
    },
  };
}
