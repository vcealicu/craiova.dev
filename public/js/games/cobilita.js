import { L } from '../site.js';
import { SPRITE } from '../sprites.js';
// Two baskets on a cobiliță, and everything in the garden is ripe at once. The more you catch, the
// faster it falls and the shorter the yoke gets.
export const size = (tall) => (tall ? [144, 168] : [208, 136]);
const KIND = ['leek', 'leek', 'quince', 'pepper', 'leek', 'quince'];
export function make(m) {
  const ground = m.h - 16, arm = () => Math.max(7, 20 - Math.floor(m.score / 8)), basket = () => (arm() > 15 ? 15 : arm() > 10 ? 13 : 11); // half the yoke, and how wide a basket is
  let x, drops, next, lives, step, was, notes, load, size0;
  const thing = (k, X, Y) => {
    if (k === 'leek' || k === 'gold') { if (k === 'gold') { m.rect(X - 5, Y - 1, 11, 9, '#8a6a22'); } m.put(SPRITE.leek, X - 3, Y - 6); if (k === 'gold') m.rect(X - 1, Y + 1, 3, 6, 'y'); }
    if (k === 'quince') { m.rect(X - 3, Y - 2, 7, 7, 'y'); m.rect(X - 4, Y - 1, 9, 5, 'y'); m.rect(X - 2, Y - 1, 2, 2, 'w'); m.rect(X, Y - 5, 1, 3, 'u'); m.rect(X + 1, Y - 5, 3, 2, 'g'); }
    if (k === 'pepper') { m.rect(X - 3, Y - 2, 7, 5, 'r'); m.rect(X - 2, Y + 3, 5, 3, 'r'); m.rect(X - 1, Y + 6, 2, 2, 'r'); m.rect(X - 2, Y - 1, 1, 4, 'p'); m.rect(X, Y - 5, 1, 3, 'g'); }
  };
  return {
    drag: true,
    start() { x = was = m.w / 2; drops = []; next = 20; lives = 5; step = 0; notes = []; load = 0; size0 = arm(); },
    auto() { const d = drops.filter((q) => !q.got).sort((a, b) => b.y - a.y)[0]; m.mx = d ? d.x : m.w / 2; },
    step() {
      notes = notes.filter((n) => --n[3] > 0); if (m.ended) return;
      const k = (m.keys.has('right') ? 1 : 0) - (m.keys.has('left') ? 1 : 0); if (k) m.mx = null;
      const go = k ? k * 2.8 : m.mx === null ? 0 : Math.max(-4.2, Math.min(4.2, (m.mx - x) * .35)); x = Math.max(16, Math.min(m.w - 16, x + go)); step += Math.abs(go);
      if (--next <= 0) { was = Math.max(12, Math.min(m.w - 12, was + (Math.random() - .5) * 150)); const k = Math.random() < .07 ? 'gold' : KIND[Math.random() * 6 | 0], v = (.85 + Math.min(4, m.score * .0165)) * (k === 'pepper' ? 1.25 : k === 'quince' ? .9 : 1); drops.push({ x: was, y: 14, v, k, hang: Math.round(Math.max(12, 26 - m.score * .1)) }); next = Math.max(15, 82 - m.score * .55) * (.8 + Math.random() * .4); }
      for (const d of drops) {
        if (d.hang) { d.hang--; continue; } d.y += d.v;
        if (d.y > ground - 20 && d.y < ground - 6 && Math.abs(d.x - x) < arm() + basket() / 2 + 1) { d.got = true; const n = d.k === 'gold' ? 5 : 1; m.add(n); load = 8; if (n > 1) lives = Math.min(5, lives + 1); notes.push([n > 1 ? '+5' : '+1', d.x, ground - 34, 30, n > 1 ? 'y' : 'o']); m.beep(n > 1 ? [520, 660, 780, 1040] : [440, 590], .05); }
        else if (d.y > ground - 2) { d.got = true; lives--; notes.push([L('OOPS', 'HOPA'), d.x, ground - 14, 44, 'r']); m.beep([210, 150], .08); }
      }
      drops = drops.filter((d) => !d.got); if (load) load--;
      if (arm() < size0) { size0 = arm(); if (size0 % 3 === 0) notes.push([L('SHORTER', 'MAI SCURTĂ'), x - 14, ground - 26, 40, 'k']); m.beep(230, .06, 'triangle'); }
      if (lives <= 0) m.over(L('The rest is compost. Your grandmother saw everything.', 'Restul e compost. Bunica văzu tot.'));
    },
    draw() {
      m.rect(0, 0, m.w, m.h, 's'); m.rect(m.w - 34, 28, 14, 14, 'w'); m.rect(m.w - 36, 30, 18, 10, 'w');
      for (let i = 0; i < m.w; i++) { const h = 22 + Math.sin(i / 23) * 7 + Math.sin(i / 9) * 2, q = 12 + Math.sin(i / 17 + 2) * 5; m.rect(i, ground - h, 1, h, '#5fa06f'); m.rect(i, ground - q, 1, q, 'g'); }
      for (let i = 0; i < 4; i++) { const X = Math.round((i + .5) * m.w / 4) + (i % 2 ? 6 : -4); m.rect(X, 24, 3, ground - 30, '#7a4a38'); for (const [a, b, w, h] of [[-13, 12, 29, 12], [-9, 22, 21, 7], [-4, 28, 11, 4]]) m.rect(X + a, b, w, h, 'f'); for (const [a, b] of [[-9, 15], [3, 13], [-3, 21], [8, 19], [-1, 27]]) m.rect(X + a, b, 4, 2, 'g'); }
      m.rect(0, 0, m.w, 12, 'f'); for (let i = 0; i < m.w; i += 8) { const h = 3 + (i * 7) % 8; m.rect(i, 10, 8, h, 'f'); m.rect(i + 2, 6 + (i * 5) % 6, 4, 2, 'g'); }
      m.rect(0, ground, m.w, 16, 'u'); m.rect(0, ground, m.w, 2, 'l'); for (let i = 0; i < m.w; i += 13) m.rect(i, ground + 5 + (i % 3) * 3, 6, 1, '#8a5238');
      for (const d of drops) thing(d.k, Math.round(d.x + (d.hang ? Math.sin(m.t / 2) * 1.2 : 0)), Math.round(d.y));
      const X = Math.round(x), y = ground - 16, sag = load ? 1 : 0, f = step && Math.floor(step / 7) % 2 ? 'a' : 'b';
      m.put(SPRITE.worker, X - 5, y - (f === 'a' ? 1 : 0)); const A = arm(), B = basket(), H = B >> 1; m.rect(X - A - 4, y + 5 + sag, A * 2 + 9, 2, 'u'); m.rect(X - (A >> 1) - 4, y + 4 + sag, (A >> 1) * 2 + 9, 1, '#8a5238');
      for (const s of [-1, 1]) { const b = X + s * A; m.rect(b - H + 2, y + 7 + sag, 1, 3, 'k'); m.rect(b + H - 2, y + 7 + sag, 1, 3, 'k'); if (m.score) m.rect(b - H + 2, y + 8 + sag, B - 4, 2, s < 0 ? 'l' : 'y'); m.rect(b - H, y + 10 + sag, B, 6 - sag, '#c99a5b'); m.rect(b - H, y + 10 + sag, B, 1, 'w'); for (let i = 1 - H; i < H; i += 3) m.rect(b + i, y + 12 + sag, 1, 3, 'u'); }
      for (const [s, a, b, n, c] of notes) m.text(s, Math.max(2, Math.min(m.w - s.length * 4, a - 4)), b + n / 5, c === 'r' ? 'm' : c);
      m.rect(m.w - 46, 2, 44, 8, 'k'); for (let i = 0; i < 5; i++) m.rect(m.w - 10 - i * 8, 4, 5, 4, i < lives ? 'l' : 'i');
    },
  };
}
