import { L } from '../site.js';
import { SPRITE } from '../sprites.js';
// Nine servers. Bugs climb out, you tap them. The cat likes the warm ones, so leave the cat.
export const size = (tall) => (tall ? [144, 164] : [208, 136]);
const SAID = ['FIX', 'GATA', 'MERSE', 'LGTM', 'REZOLVAI'];
export function make(m) {
  const top = 19, cw = m.w / 3, ch = (m.h - top - 3) / 3;
  let hole, next, lives, notes, cur, bar;
  const X = (i) => Math.round((i % 3) * cw + cw / 2), Y = (i) => Math.round(top + (Math.floor(i / 3) + 1) * ch - 14);
  function hit(i) {
    const o = hole[i]; if (m.ended || !o || o.hit) return;
    o.hit = true; o.t = 0;
    if (o.k === 'cat') { lives--; notes.push([L('THAT WAS THE CAT', 'AIA ERA PISICA'), i, 60, 'o']); m.beep([300, 220, 160], .08); if (!lives) m.over(L('The cat has filed a complaint.', 'Pisica făcu reclamație.')); return; }
    m.add(o.k === 'gold' ? 3 : 1); notes.push([o.k === 'gold' ? '+3' : SAID[Math.random() * 5 | 0], i, 36, o.k === 'gold' ? 'y' : 'l']); m.beep(o.k === 'gold' ? [600, 800, 1000] : [520, 700], .05);
  }
  return {
    start() { hole = Array(9).fill(null); next = 24; lives = 5; notes = []; cur = 4; bar = false; },
    tap(x, y) { bar = false; if (y < top) return; hit(Math.min(2, x / cw | 0) + 3 * Math.min(2, Math.max(0, (y - top) / ch | 0))); },
    press(k) {
      if (k === 'fire') return hit(cur); bar = true; const c = cur % 3, r = Math.floor(cur / 3);
      cur = k === 'left' ? r * 3 + (c + 2) % 3 : k === 'right' ? r * 3 + (c + 1) % 3 : k === 'up' ? ((r + 2) % 3) * 3 + c : ((r + 1) % 3) * 3 + c;
    },
    auto() { if (m.t % 22) return; const i = hole.findIndex((o) => o && !o.hit && o.k !== 'cat' && o.t > 20); if (i >= 0) hit(i); },
    step() {
      notes = notes.filter((n) => --n[2] > 0); if (m.ended) return;
      hole.forEach((o, i) => {
        if (!o) return; o.t++;
        if (o.hit ? o.t > 14 : o.t > o.life) { hole[i] = null; if (!o.hit && o.k !== 'cat') { lives--; notes.push([L('IT SHIPPED', 'AJUNSE LA CLIENT'), i, 60, 'o']); m.beep([200, 140], .1); if (!lives) m.over(L('Five bugs reached the client. The client is typing.', 'Cinci bug-uri ajunseră la client. Clientul scrie.')); } }
      });
      if (m.ended || --next > 0) return;
      next = Math.max(27, 72 - m.score * .5) * (.75 + Math.random() * .5); const free = [...hole.keys()].filter((i) => !hole[i]), live = 9 - free.length;
      if (live > Math.min(4, m.score / 14)) return;
      const cat = m.score > 4 && Math.random() < .17 && !hole.some((o) => o?.k === 'cat'), life = Math.max(66, 165 - m.score * 1.1); hole[free[Math.random() * free.length | 0]] = { k: cat ? 'cat' : Math.random() < .07 ? 'gold' : 'bug', t: 0, life: cat ? 110 : life };
    },
    draw() {
      m.rect(0, 0, m.w, m.h, 'n'); for (let y = top; y < m.h; y += 8) for (let x = ((y >> 3) % 2) * 8; x < m.w; x += 16) m.rect(x, y, 8, 8, '#181f55');
      m.rect(0, 0, m.w, 15, 'k'); m.text(L('PRODUCTION', 'PRODUCȚIE'), 5, 6, 'l'); for (let i = 0; i < 5; i++) m.rect(m.w - 9 - i * 8, 5, 6, 6, i < lives ? 'r' : 'i');
      for (let i = 0; i < 9; i++) {
        const x = X(i), y = Y(i), o = hole[i], w = Math.min(46, cw - 8) & ~1;
        if (o) {
          const up = o.hit ? 1 : Math.min(1, o.t / 9, (o.life - o.t) / 9), H = Math.round(16 * up), c = o.k === 'gold' ? 'y' : 'r', wig = (m.t >> 3) % 2;
          if (o.k === 'cat') { if (H > 3) m.put(SPRITE.catSit.slice(0, Math.min(SPRITE.catSit.length, H)), x - 5, y - H + (16 - H > 0 ? 0 : 16 - SPRITE.catSit.length)); }
          else if (o.hit) { m.rect(x - 9, y - 3, 18, 3, c); for (const [a, b] of [[-12, -7], [10, -8], [-6, -11], [5, -12]]) m.rect(x + a * (1 + o.t / 20), y + b - o.t / 4, 2, 2, c); }
          else { m.rect(x - 8, y - H, 16, H, c); m.rect(x - 6, y - H - 1, 12, 1, c); m.rect(x - 1, y - H + 5, 2, Math.max(0, H - 5), 'k'); m.rect(x - 6, y - H + 2, 4, 3, 'o'); m.rect(x + 2, y - H + 2, 4, 3, 'o'); m.rect(x - 4, y - H + 3, 2, 2, 'k'); m.rect(x + 3, y - H + 3, 2, 2, 'k'); m.rect(x - 5 - wig, y - H - 4, 1, 3, 'a'); m.rect(x + 4 + wig, y - H - 4, 1, 3, 'a'); if (H > 9) for (const s of [-1, 1]) m.rect(x + (s < 0 ? -11 : 8), y - H + 8 + wig, 3, 1, 'a'); }
        }
        m.rect(x - w / 2, y, w, 11, 'k'); m.rect(x - w / 2 + 1, y + 1, w - 2, 9, 'a'); m.rect(x - w / 2 + 3, y + 3, w - 16, 2, 'k'); m.rect(x - w / 2 + 3, y + 6, w - 16, 2, 'k'); m.rect(x + w / 2 - 10, y + 3, 3, 3, o && !o.hit && o.k !== 'cat' ? 'r' : 'g'); m.rect(x + w / 2 - 5, y + 3, 3, 3, (m.t >> 4) % 3 === i % 3 ? 'l' : 'g');
        if (bar && i === cur) { m.rect(x - w / 2 - 2, y + 12, w + 4, 2, 'y'); m.rect(x - w / 2 - 2, y + 9, 2, 3, 'y'); m.rect(x + w / 2, y + 9, 2, 3, 'y'); }
      }
      for (const [s, i, n, c] of notes) { const w = s.length * 4; m.text(s, Math.max(2, Math.min(m.w - w - 1, X(i) - w / 2)), Math.max(18, Y(i) - 25 + n / 6), c); }
    },
  };
}
