import { L } from '../site.js';
import { rng } from '../kilim.js';
// Build a block of flats, a floor at a time. What sticks out gets cut off, as in the plan.
export const size = (tall) => (tall ? [136, 172] : [208, 136]);
const H = 13;
export function make(m) {
  let floors, slab, cam, bits, flash, row; // row is how many level ones in a row
  const base = m.h - 14;
  const fresh = () => { const top = floors.at(-1), v = Math.min(2.6, .85 + floors.length * .035), from = floors.length % 2; slab = { x: from ? m.w - 4 : 4 - top.w, w: top.w, v: from ? -v : v, c: 'tyspl'[floors.length % 5], drop: null }; };
  const paint = (f, y, k) => {
    m.rect(f.x, y, f.w, H, f.c); m.rect(f.x, y + H - 1, f.w, 1, 'k'); m.rect(f.x, y, f.w, 1, 'o'); const r = rng('etaj' + k);
    for (let x = f.x + 4; x + 9 < f.x + f.w; x += 13) { const lit = r() < .55; m.rect(x, y + 3, 8, 6, 'o'); m.rect(x + 1, y + 4, 6, 4, lit ? 'w' : 'n'); m.rect(x + 4, y + 4, 1, 4, 'o'); if (r() < .35) { m.rect(x - 1, y + 8, 10, 3, 'mbgy'[r() * 4 | 0]); for (let i = 0; i < 3; i++) m.rect(x + i * 3, y + 6, 2, 2, 'orys'[r() * 4 | 0]); } else if (r() < .2) m.rect(x + 1, y + 9, 4, 3, 'a'); }
  };
  return {
    start() { floors = [{ x: (m.w - 78) / 2 | 0, w: 78, c: 't' }]; cam = 0; bits = []; flash = null; row = 0; fresh(); },
    press(k) {
      if (m.ended || !(k === 'fire' || k === 'down') || slab.drop !== null) return; slab.drop = 0;
    },
    tap() { this.press('fire'); },
    auto() { const t = floors.at(-1); if (slab.drop === null && Math.abs(slab.x - t.x) < 1.5 + (floors.length * 7 % 11) * .5) this.press('fire'); },
    step() {
      bits = bits.filter((b) => { b.y += b.vy; b.vy += .15; b.x += b.vx; return b.y < m.h + 200; }); if (flash && --flash.t <= 0) flash = null;
      const want = Math.max(0, (floors.length - 5) * H); cam += (want - cam) * .1; if (m.ended) return;
      if (slab.drop !== null) {
        slab.drop += 2.4; if (slab.drop < 14) return;
        const t = floors.at(-1), off = Math.round(slab.x - t.x), y = floors.length;
        if (Math.abs(off) >= t.w) { bits.push({ x: slab.x, y: base - y * H, w: slab.w, c: slab.c, vx: slab.v * .3, vy: 0 }); m.over(m.score > 4 ? L(`${m.score} floors. Two flats already sold.`, `${m.score} etaje. Două apartamente erau deja vândute.`) : L('It was going to have parking.', 'Avea și parcare în plan.')); slab.drop = 999; slab.w = 0; return; }
        if (Math.abs(off) <= (y < 10 ? 3 : 2)) {
          const w = Math.min(78, t.w + (++row > 2 ? 6 : 0)); floors.push({ x: t.x - (w - t.w >> 1), w, c: slab.c }); m.beep(row > 2 ? [660, 880, 1100] : [660, 880]);
          flash = { t: 50, s: row > 2 ? L('WIDER!', 'MAI LAT!') : L('LEVEL', 'LA NIVELĂ') };
        } else {
          row = 0;
          const w = t.w - Math.abs(off), x = Math.max(t.x, slab.x), cut = Math.abs(off); floors.push({ x, w, c: slab.c }); bits.push({ x: off > 0 ? x + w : slab.x, y: base - y * H, w: cut, c: slab.c, vx: Math.sign(off) * .5, vy: 0 }); m.beep(300, .06);
        }
        m.add(); if (m.score === 5) flash = { t: 90, s: L('NO LIFT', 'FĂRĂ LIFT') }; if (m.score === 11) flash = { t: 90, s: L('LIFT BROKEN', 'LIFTUL E STRICAT') }; fresh(); return;
      }
      slab.x += slab.v; if (slab.v > 0 && slab.x > m.w - 6 || slab.v < 0 && slab.x + slab.w < 6) slab.v *= -1;
    },
    draw() {
      const sky = ['s', 'b', 'i', 'n', 'k'], k = Math.min(3.99, cam / 260), a = sky[k | 0], b = sky[(k | 0) + 1], cut = m.h * (k % 1); m.rect(0, 0, m.w, m.h, a); for (let x = 0; x < m.w; x++) { const q = x % 12, d = q < 6 ? q : 12 - q; m.rect(x, 0, 1, Math.max(0, cut - d), b); }
      if (k > 1.5) for (let i = 0; i < 40; i++) m.rect((i * 53) % m.w, (i * 37 + cam * .3) % m.h, 1, 1, 'o');
      const far = base + cam * .4; for (let i = 0; i < m.w / 22 + 1; i++) { const h = 30 + (i * 17) % 34; m.rect(i * 22, far - h, 18, h + 60, k < 1 ? '#86a5e2' : '#2b3890'); for (let y = 4; y < h; y += 6) for (let x = 3; x < 15; x += 5) if ((i * 7 + x + y) % 3) m.rect(i * 22 + x, far - h + y, 2, 2, k < 1 ? 'o' : 'y'); }
      const g0 = base + cam; m.rect(0, g0, m.w, 60, 'g'); m.rect(0, g0, m.w, 2, 'l'); m.rect(0, g0 + 7, m.w, 3, 't');
      floors.forEach((f, i) => { const y = g0 - (i + 1) * H; if (y < m.h) { paint(f, y, i); if (!i) { m.rect(f.x + (f.w >> 1) - 6, y + 2, 12, 11, 'u'); m.rect(f.x + (f.w >> 1), y + 2, 1, 11, 'k'); } } });
      for (const q of bits) { m.rect(q.x, q.y + cam - H, q.w, H, q.c); m.rect(q.x, q.y + cam - 1, q.w, 1, 'k'); }
      if (slab.w) { const y = g0 - (floors.length + 1) * H - 14 + (slab.drop || 0); paint(slab, y, floors.length); const c = slab.x + slab.w / 2; if (slab.drop === null) { m.rect(c, 0, 1, y - 6, 'k'); for (let i = 0; i < 6; i++) { m.rect(c - i * slab.w / 14, y - 6 + i, 1, 1, 'k'); m.rect(c + i * slab.w / 14, y - 6 + i, 1, 1, 'k'); } } }
      if (flash) m.centre(flash.s, 22, k < 2 ? 'n' : 'w', 2);
    },
  };
}
