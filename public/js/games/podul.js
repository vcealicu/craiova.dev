import { L } from '../site.js';
import { SPRITE } from '../sprites.js';
// The bridge sways, the stack leans, and you lean back. An upside-down pendulum in a park.
export const size = (tall) => (tall ? [136, 176] : [208, 136]);
const GUSTS = ['HOTFIX', 'MEETING', 'JIRA', 'CLIENT', 'MERGE', 'STAGING'];
const SPAN = 240, PER_M = 8;
export function make(m) {
  const deck = m.h - 34, px = Math.round(m.w * .4);
  let x, a, v, n, gust, next, fall, papers, bump;
  const sway = (wx) => { const f = (((wx % SPAN) + SPAN) % SPAN) / SPAN; return Math.sin(m.t / 34 + wx / 90) * 3.2 * Math.sin(Math.PI * f); };
  return {
    lean: true,
    auto() { const u = a + v * 16 + Math.sin(m.t / 40) * .05; m.keys.clear(); if (Math.abs(u) > .04) m.keys.add(u > 0 ? 'left' : 'right'); },
    start() { x = 30; a = Math.random() < .5 ? .05 : -.05; v = 0; n = 3; gust = null; next = 260; fall = null; papers = []; bump = 0; },
    step() {
      papers = papers.filter((p) => (p[0] += p[2]) > -30 && p[0] < m.w + 30); for (const p of papers) p[1] += Math.sin(m.t / 9 + p[3]) * .4;
      if (fall) { for (const b of fall) { b.x += b.vx; b.y += b.vy; b.vy += .16; b.r += b.vr; if (b.y > m.h - 14 && !b.wet) { b.wet = true; m.beep(110 + Math.random() * 80, .1, 'sine'); } } return; }
      const metres = Math.floor(x / PER_M); m.set(Math.max(0, metres - 3)); x += .42 + Math.min(.34, metres / 900);
      const want = 3 + Math.floor(m.score / 60); if (want > n && n < 10) { n = want; bump = 90; m.beep([440, 550, 660]); } if (bump) bump--;
      if (--next <= 0) { gust = { d: Math.random() < .5 ? -1 : 1, t: 0, s: GUSTS[Math.random() * GUSTS.length | 0] }; next = Math.max(130, 330 - m.score * .5) + Math.random() * 140; m.beep(180, .2, 'sawtooth'); }
      const calm = Math.min(1, .3 + metres / 70); // the first steps are the easy ones
      let wind = Math.sin(m.t / 71) * .0002 + Math.sin(m.t / 29) * .00016;
      if (gust) { gust.t++; if (gust.t > 45) wind += gust.d * .0004; if (gust.t > 45 && gust.t % 5 === 0) papers.push([gust.d > 0 ? -12 : m.w + 12, 14 + Math.random() * (deck - 50), gust.d * (2.4 + Math.random()), Math.random() * 6]); if (gust.t > 95) gust = null; }
      const push = (m.keys.has('right') ? 1 : 0) - (m.keys.has('left') ? 1 : 0);
      v += (Math.sin(a) * (.0003 + n * .000035) + wind) * calm + push * .0009; v *= .985; a += v;
      if (Math.abs(a) > .98) {
        fall = stack().map((b) => ({ ...b, vx: Math.sin(a) * (1 + Math.random()), vy: -1 - Math.random() * 1.6, r: a, vr: v * 2 + (Math.random() - .5) * .2 }));
        m.over(n > 5 ? L(`${n} servers in the lake. The swan is looking at you.`, `${n} servere în lac. Lebăda se uită la tine.`) : L('The servers are in the lake. Roll back.', 'Serverele-s în lac. Dă rollback.'));
      }
    },
    draw(g) {
      const { w, h } = m, bands = [['n', 0], ['v', .2], ['d', .38], ['r', .54], ['y', .68]];
      m.rect(0, 0, w, h, 'n'); for (const [c, f] of bands.slice(1)) for (let i = 0; i < w; i++) { const k = (i + (x * .1 | 0)) % 12, q = k < 6 ? k : 12 - k; m.rect(i, f * deck - q, 1, deck, c); }
      for (let i = 0; i < 9; i++) { const tx = ((i * 41 - x * .35) % (w + 40) + w + 40) % (w + 40) - 20, th = 16 + (i * 7) % 12; for (let j = 0; j < th; j++) { const q = Math.min(7, j >> 1); m.rect(tx - q, deck + 8 - th + j, q * 2 + 1, 1, '#4c2358'); } }
      m.rect(0, deck + 8, w, h, 'b'); for (let i = 0; i < 26; i++) m.rect((((i * 53 - x * .8) % (w + 20)) + w + 20) % (w + 20) - 10, deck + 11 + (i * 11) % 24, 5 + (i % 4) * 2, 1, i % 2 ? 's' : 'i');
      m.put(SPRITE.swan, w * .75 + Math.sin(m.t / 120) * 8, h - 15);
      // cables, hangers and planks go by, with a gate at each end of a span
      const left = x - px;
      for (let i = 0; i < w; i++) { const wx = Math.floor(left) + i, f = (((wx % SPAN) + SPAN) % SPAN) / SPAN, y = Math.round(deck + sway(wx)); const cy = Math.round(deck - 66 + 4 * 54 * f * (1 - f)); m.rect(i, cy, 1, 2, 'k'); if (((wx % 10) + 10) % 10 === 0) m.rect(i, cy, 1, y - cy, 'k'); m.rect(i, y, 1, 3, ((wx % 4) + 4) % 4 ? 'u' : '#8a5238'); }
      for (let k = Math.floor(left / SPAN); k <= (left + w) / SPAN; k++) { const X = k * SPAN - left - 9; m.rect(X, deck - 76, 18, 6, 't'); m.rect(X, deck - 70, 4, 82, 't'); m.rect(X + 14, deck - 70, 4, 82, 't'); for (let i = 0; i < 18; i += 6) m.rect(X + i, deck - 80, 4, 4, 't'); m.rect(X + 7, deck - 75, 4, 4, 'm'); }
      for (const [X, Y] of papers) { m.rect(X, Y, 6, 7, 'o'); m.rect(X + 1, Y + 2, 4, 1, 'a'); m.rect(X + 1, Y + 4, 3, 1, 'a'); }
      const y = deck + sway(x); m.put(SPRITE.dev[fall ? 'idle' : Math.floor(x / 5) % 2 ? 'a' : 'b'], px - 6, y - 16);
      for (const b of fall || stack()) if (!b.wet) { g.save(); g.translate(Math.round(b.x), Math.round(b.y)); g.rotate(Math.round(b.r * 12) / 12); m.rect(-8, -3, 16, 6, 'k'); m.rect(-7, -2, 14, 4, 'a'); m.rect(-6, -1, 2, 1, 'g'); m.rect(-3, -1, 2, 1, (m.t >> 4) % 3 ? 'g' : 'r'); m.rect(2, 0, 4, 1, 'k'); g.restore(); }
      if (gust) { const s = gust.d > 0 ? gust.s + ' >' : '< ' + gust.s, tw = s.length * 8 - 2; if (gust.t > 45 || (gust.t >> 3) % 2) { const X = gust.d > 0 ? 6 : w - tw - 6; m.rect(X - 3, 7, tw + 5, 16, 'k'); m.text(s, X, 10, 'y', 2); } }
      if (bump && (bump >> 3) % 2) m.centre('+1 SERVER', 30, 'l', 2);
    },
  };
  function stack() { const y = deck + sway(x) - 18, out = []; let X = px, Y = y; for (let i = 0; i < n; i++) { const r = a * ((i + 1) / n); X += Math.sin(r) * 6.4; Y -= Math.cos(r) * 6.4; out.push({ x: X, y: Y, r }); } return out; }
}
