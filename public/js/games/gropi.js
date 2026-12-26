import { L } from '../site.js';
import { SPRITE } from '../sprites.js';
// One tap, one jump. The road was fixed last week and nobody told the road.
export const size = (tall) => (tall ? [144, 160] : [208, 136]);
const SIGNS = [['FIXED 2026', 'REPARAT 2026'], ['NEW ROAD', 'ASFALT NOU'], ['WORK AHEAD', 'ÎN LUCRU'], ['TEMPORARY', 'PROVIZORIU']], HOUSE = ['y', 'p', 't', 'l', 'r', 's'];
export function make(m) {
  const road = m.h - 34, px = Math.round(m.w * .24);
  let pots, gone, y, vy, lives, hurt, wish, step, note;
  const speed = () => 1.15 + Math.min(1.15, m.score * .011), jump = () => { vy = -3.1; y = -.1; wish = 0; m.beep([330, 495], .05); };
  return {
    start() { pots = [{ x: m.w + 30, w: 10 }]; gone = 0; y = 0; vy = 0; lives = 3; hurt = 0; wish = 0; step = 0; note = null; },
    tap() { this.press('fire'); },
    press(k) { if (m.ended || (k !== 'fire' && k !== 'up')) return; if (y === 0) jump(); else wish = 11; }, // a tap just before landing still counts
    auto() { const p = pots.find((q) => q.x + q.w > px + 4); if (p && y === 0 && p.x - px - 7 < speed() * 9) this.press('fire'); },
    step() {
      if (m.ended) return; const v = speed(); gone += v; step += v; if (hurt) hurt--; if (wish) wish--; if (note && --note.t <= 0) note = null;
      if (y < 0) { y += vy; vy += .172; if (y >= 0) { y = 0; vy = 0; if (wish) jump(); } }
      for (const p of pots) {
        p.x -= v;
        if (y === 0 && !hurt && !p.hit && px + 6 > p.x + 2 && px + 5 < p.x + p.w - 2) { p.hit = true; lives--; hurt = 60; y = -.1; vy = -1.9; m.beep([190, 130], .09); note = { s: L('SPLASH', 'BÂLDÂC'), t: 50 }; if (!lives) return m.over(L('Both shoes are gone. City hall has been told.', 'Se duseră amândoi pantofii. Primăria a fost anunțată.')); }
        if (!p.done && p.x + p.w < px) { p.done = true; if (!p.hit) { m.add(); m.beep(700, .03); if (m.score % 10 === 0) { note = { s: L('NICE', 'BRAVO'), t: 50 }; m.beep([520, 660, 780]); } } }
      }
      pots = pots.filter((p) => p.x + p.w > -4); const last = pots.at(-1);
      if (!last || last.x + last.w < m.w) pots.push({ x: m.w + v * (48 + Math.random() * 55), w: 9 + Math.random() * Math.min(18, 5 + m.score * .16) });
    },
    draw() {
      m.rect(0, 0, m.w, m.h, 's'); for (let i = 0; i < 5; i++) { const x = ((i * 61 - gone * .12) % (m.w + 50) + m.w + 50) % (m.w + 50) - 30; m.rect(x, 12 + i * 9 % 25, 22, 3, 'o'); m.rect(x + 5, 10 + i * 9 % 25, 11, 2, 'o'); }
      const W = 34, first = Math.floor(gone * .5 / W);
      for (let i = first; i <= first + m.w / W + 1; i++) {
        const x = i * W - gone * .5, h = 42 + (i * 23) % 26, c = HOUSE[i % 6], top = road - 8 - h; m.rect(x, top, W - 1, h, c === 's' ? 'b' : c); m.rect(x - 1, top - 3, W + 1, 4, 'u');
        for (let q = 7; q < h - 18; q += 14) for (const k of [5, 20]) { m.rect(x + k, top + q, 8, 9, 'o'); m.rect(x + k + 1, top + q + 1, 6, 7, (i + q + k) % 3 ? 'n' : 'w'); }
        m.rect(x + 12, road - 21, 9, 13, 'u'); m.rect(x + 13, road - 20, 7, 12, 'k');
      }
      m.rect(0, road - 8, m.w, 8, 't'); m.rect(0, road - 2, m.w, 2, 'a'); for (let i = 0; i < m.w / 12 + 2; i++) m.rect(i * 12 - gone % 12, road - 8, 1, 6, '#b3a390');
      const far = 230, s = Math.floor((gone + m.w) / far), sx = s * far - gone; for (const [k, x] of [[s, sx], [s - 1, sx - far]]) if (k > 0 && x > -60) { const t = L(...SIGNS[k % 4]), w = t.length * 4 + 5; m.rect(x + w / 2 - 1, road - 26, 2, 24, 'k'); m.rect(x, road - 35, w, 11, 'k'); m.rect(x + 1, road - 34, w - 2, 9, 'y'); m.text(t, x + 3, road - 32, 'k'); }
      m.rect(0, road, m.w, 34, '#59638f'); for (let i = 0; i < m.w / 26 + 2; i++) m.rect(i * 26 - gone % 26, road + 22, 13, 2, 'o');
      for (const p of pots) { const x = Math.round(p.x), w = Math.round(p.w); m.rect(x - 1, road + 5, w + 2, 6, 'k'); m.rect(x + 1, road + 4, w - 2, 8, 'k'); m.rect(x + 1, road + 7, w - 2, 4, 'b'); m.rect(x + 3 + (m.t >> 4) % 3, road + 8, Math.max(2, w >> 2), 1, 's'); }
      if (!hurt || (hurt >> 2) % 2) { m.rect(px - 3 - y * .06, road + 8, 11 + y * .12, 2, '#3f4870'); m.put(SPRITE.dev[y < 0 ? 'a' : Math.floor(step / 6) % 2 ? 'a' : 'b'], px - 1, road - 7 + y); }
      for (let i = 0; i < 3; i++) { const x = m.w - 12 - i * 11; m.rect(x, 6, 4, 3, i < lives ? 'r' : 'a'); m.rect(x, 9, 8, 3, i < lives ? 'r' : 'a'); m.rect(x, 12, 8, 1, 'o'); }
      if (note) m.centre(note.s, 26, 'k', 2);
    },
  };
}
