import { L } from '../site.js';
import { SPRITE } from '../sprites.js';
// The rush. Developers walk up to the bar, coffees slide down to them. Don't spill any.
export const size = (tall) => (tall ? [144, 160] : [208, 136]);
const WHO = ['student', 'worker', 'gamer', 'bunica'], HAPPY = ['MERSI', 'BUNĂ', 'YES', 'COMPILĂ'];
export function make(m) {
  const lanes = 4, top = 30, gap = Math.floor((m.h - top - 4) / lanes), bar = m.w - 26, Y = (i) => top + i * gap;
  let l, y, folk, cups, next, lives, notes, pour;
  return {
    start() { l = 1; y = Y(1); folk = []; cups = []; next = 20; lives = 5; notes = []; pour = 0; },
    press(k) {
      if (m.ended) return; if (k === 'up') l = (l + lanes - 1) % lanes; if (k === 'down') l = (l + 1) % lanes; if (k === 'up' || k === 'down') m.beep(280, .03);
      if ((k === 'fire' || k === 'left') && pour <= 0) { pour = 16; cups.push({ i: l, x: bar - 6 }); m.beep([500, 620], .04); }
    },
    tap(x, y) { if (m.ended) return; if (y > top - 8) l = Math.max(0, Math.min(lanes - 1, Math.floor((y - top + 5) / gap))); this.press('fire'); }, // pour where the finger is
    auto() {
      if (m.t % 8 || pour > 0) return; const need = [0, 1, 2, 3].map((i) => { const q = folk.filter((f) => f.i === i && !f.out), c = cups.filter((x) => x.i === i).length; return q.reduce((a, f) => a + f.want, 0) > c ? Math.max(...q.map((f) => f.x)) : -99; }), best = need.indexOf(Math.max(...need));
      if (need[best] > -20) this.press(best === l ? 'fire' : (best > l) === (Math.abs(best - l) <= 2) ? 'down' : 'up');
    },
    step() {
      notes = notes.filter((n) => --n[3] > 0); if (m.ended) return; if (pour > 0) pour--; y += (Y(l) - y) * .35;
      const pace = (.16 + Math.min(.3, m.score * .0028)) * (bar < 150 ? .72 : 1); // a phone's bar is shorter
      if (--next <= 0) { const i = Math.random() * lanes | 0; if (!folk.some((f) => f.i === i && f.x < 6)) folk.push({ i, x: -12, who: WHO[Math.random() * WHO.length | 0], want: Math.random() < Math.min(.4, m.score * .006) ? 2 : 1, v: .8 + Math.random() * .5, push: 0 }); next = Math.max(48, 150 - m.score * 1.6) * (.7 + Math.random() * .6); }
      for (const f of folk) {
        if (f.out) f.x -= 1.3; else if (f.push > 0) { f.push--; f.x -= .7; } else f.x += pace * f.v;
        if (!f.out && f.x > bar - 14) { f.out = true; lives--; notes.push([L('TOO SLOW', 'PREA ÎNCET'), bar - 54, Y(f.i) - 2, 60, 'r']); m.beep([240, 170]); }
      }
      for (const c of cups) {
        c.x -= 1.9; const f = folk.filter((q) => q.i === c.i && !q.out && c.x < q.x + 10 && c.x > q.x - 4).sort((a, b) => b.x - a.x)[0];
        if (f) { c.gone = true; if (--f.want) { f.push = 26; m.beep(500, .05); } else { f.out = true; m.add(); m.beep([620, 780]); notes.push([HAPPY[Math.random() * 4 | 0], f.x, Y(f.i) - 4, 40, 'l']); } }
        if (c.x < 2) { c.gone = true; lives--; notes.push([L('SPILLED', 'VĂRSAȘI'), 6, Y(c.i) + 2, 60, 'r']); m.beep([160, 120]); }
      }
      cups = cups.filter((c) => !c.gone); folk = folk.filter((f) => f.x > -14);
      if (lives <= 0) m.over(L('They went home to drink instant. Real ones know where to go.', 'Plecară acasă la ness. Cine știe, știe unde să meargă.'));
    },
    draw() {
      m.rect(0, 0, m.w, m.h, '#8a5238'); for (let x = 0; x < m.w; x += 12) m.rect(x, 0, 1, m.h, '#7a4630');
      m.rect(0, 0, m.w, 17, 'i'); m.text('HARVEST COFFEE', 5, 6, 'w'); for (let i = 0; i < 5; i++) { const X = m.w - 12 - i * 10; m.rect(X, 5, 6, 6, i < lives ? 'o' : 'n'); m.rect(X + 6, 6, 2, 3, i < lives ? 'o' : 'n'); if (i < lives) m.rect(X + 1, 6, 4, 1, 'u'); }
      for (let x = 0; x < m.w; x += 8) m.rect(x, 17, 4, 3, 'o');
      for (let i = 0; i < lanes; i++) {
        const q = Y(i); m.rect(0, q + 14, bar + 2, 7, 'u'); m.rect(0, q + 13, bar + 2, 2, 'y'); for (let x = 4; x < bar; x += 14) m.rect(x, q + 16, 8, 3, '#5a2f25');
        m.rect(bar + 14, q + 2, 10, 14, 'a'); m.rect(bar + 15, q + 4, 8, 3, 'k'); m.rect(bar + 17, q + 8, 3, 2, 'k'); m.rect(bar + 14, q + 15, 12, 4, 'k'); if (i % 2) m.rect(bar + 16, q - 1, 5, 3, 'l');
      }
      for (const f of folk) { m.put(SPRITE[f.who], f.x, Y(f.i) - 2 + ((m.t >> 3) + f.i) % 2, f.out); m.rect(f.x - 1, Y(f.i) + 14, 14, 5, 'u'); m.rect(f.x - 1, Y(f.i) + 13, 14, 2, 'y'); if (!f.out && f.want > 1) m.text('X2', f.x + 2, Y(f.i) - 9, 'w'); if (f.out && f.want < 1) m.rect(f.x - 2, Y(f.i) + 5, 3, 3, 'o'); }
      for (const c of cups) { const q = Y(c.i) + 7; m.rect(c.x, q, 7, 6, 'o'); m.rect(c.x + 7, q + 1, 2, 3, 'o'); m.rect(c.x + 1, q + 1, 5, 1, 'u'); if ((m.t >> 3) % 2) m.rect(c.x + 3, q - 3, 1, 2, 'o'); m.rect(c.x + 9, q + 5, 4, 1, 'w'); }
      m.put(SPRITE.robert, bar + 2, y - 2, true); if (pour > 8) m.rect(bar - 3, y + 6, 6, 5, 'o');
      for (const [s, x, yy, n, c] of notes) m.text(s, Math.max(2, x), yy - (60 - n) / 8, c === 'r' ? 'o' : 'w');
    },
  };
}
