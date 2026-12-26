import { L } from '../site.js';
import { SPRITE, sprite } from '../sprites.js';
// Matching pairs, woven. No clock. A first look is free, and you only pay for forgetting.
export const size = (tall) => (tall ? [144, 168] : [208, 144]);
const FACE = [['leek', 'f'], ['catSit', 'd'], ['robert', 'i'], ['swan', 'b'], ['bunica', 'y'], ['pigeon', 'g'], ['gamer', 't'], ['student', 'm']], ROUND = [3, 4, 6, 8], MOST = 10;
// twice the size, and people from the chest up, so you can tell them apart on a phone
export function portrait(g, name, x, y, S) { const all = SPRITE[name], rows = all.length > 13 ? all.slice(0, 11) : all, k = S >= 26 ? 2 : 1, w = rows[0].length * k, h = rows.length * k; g.imageSmoothingEnabled = false; g.drawImage(sprite(rows), Math.round(x + (S - w) / 2), Math.round(all.length > 13 ? y + S - h - 1 : y + (S - h) / 2), w, h); }
export function make(m) {
  const top = 17;
  let cards, cols, cell, ox, oy, open, wait, peek, hearts, round, cur, bar, seen, note;
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  function deal() {
    const n = ROUND[Math.min(round, 3)], faces = shuffle([...FACE.keys()]).slice(0, n); cards = shuffle([...faces, ...faces]).map((f) => ({ f, up: 1, done: 0 }));
    const N = n * 2; cols = m.h > m.w ? (N > 12 ? 4 : N > 8 ? 3 : 2) : N > 6 ? 4 : 3; const rows = N / cols;
    cell = Math.floor(Math.min((m.w - 8) / cols, (m.h - top - 6) / rows, 44)); ox = Math.round((m.w - cell * cols) / 2); oy = top + Math.round((m.h - top - cell * rows) / 2); open = []; wait = 0; peek = 70 + n * 14; seen = new Set(); cur = 0;
  }
  function flip(i) {
    const c = cards[i]; if (m.ended || peek || wait || !c || c.done || open.includes(i)) return;
    open.push(i); m.beep(380 + c.f * 40, .05); if (open.length < 2) return;
    const [a, b] = open;
    if (cards[a].f === cards[b].f) { cards[a].done = cards[b].done = 1; open = []; m.add(); m.beep([520, 660, 880], .06); if (cards.every((q) => q.done)) wait = 50; } else {
      // you pay when you'd already turned over the one you needed, or this same card
      const partner = cards.findIndex((q, k) => k !== a && q.f === cards[a].f); if (seen.has(partner) || seen.has(b)) { hearts--; note = 40; m.beep([240, 180], .08); }
      wait = 48;
    }
    seen.add(a).add(b);
  }
  return {
    start() { round = 0; hearts = MOST; note = 0; bar = false; deal(); },
    tap(x, y) { bar = false; const c = Math.floor((x - ox) / cell), r = Math.floor((y - oy) / cell); if (c >= 0 && c < cols && r >= 0) flip(r * cols + c); },
    press(k) { if (k === 'fire') return flip(cur); bar = true; const N = cards.length; cur = (cur + { left: N - 1, right: 1, up: N - cols, down: cols }[k]) % N; },
    auto() {
      if (peek || wait || m.t % 26) return; const left = [...cards.keys()].filter((i) => !cards[i].done && !open.includes(i));
      flip(open.length && Math.random() < .7 ? left.find((i) => cards[i].f === cards[open[0]].f) : left[Math.random() * left.length | 0]);
    },
    step() {
      if (note) note--; if (m.ended) return; if (peek) peek--;
      if (wait && --wait === 0) { if (cards.every((q) => q.done)) { round++; hearts = Math.min(MOST, hearts + 3); deal(); m.beep([440, 550, 660, 880]); } else { open = []; if (hearts <= 0) m.over(L('The threads are in a knot.', 'Se încurcară ițele.')); } }
      cards.forEach((c, i) => { const want = c.done || peek || open.includes(i) ? 1 : 0; c.up += Math.sign(want - c.up) * Math.min(.14, Math.abs(want - c.up)); });
    },
    draw(g) {
      m.rect(0, 0, m.w, m.h, 'v'); for (let y = 0; y < m.h; y += 8) for (let x = ((y >> 3) % 2) * 8; x < m.w; x += 16) m.rect(x, y, 8, 8, '#642f78');
      m.rect(0, 0, m.w, 13, 'k'); m.text(peek ? L('LOOK WELL', 'UITĂ-TE BINE') : L('ROUND ', 'RUNDA ') + (round + 1), 4, 5, peek ? 'y' : 'o'); for (let i = 0; i < MOST; i++) m.rect(m.w - 7 - i * 6, 4, 4, 5, i < hearts ? (note && (note >> 2) % 2 ? 'o' : 'r') : 'i');
      cards.forEach((c, i) => {
        const x = ox + (i % cols) * cell, y = oy + Math.floor(i / cols) * cell, S = cell - 4, w = Math.max(2, Math.round(S * Math.abs(c.up * 2 - 1))), X = x + 2 + Math.round((S - w) / 2), Y = y + 2, face = c.up > .5;
        m.rect(X, Y, w, S, 'k'); m.rect(X + 1, Y + 1, Math.max(0, w - 2), S - 2, face ? FACE[c.f][1] : 'm');
        if (w > S * .8) {
          if (face) { portrait(g, FACE[c.f][0], x + 2, Y, S); if (c.done) { m.rect(X + 1, Y + 1, w - 2, 1, 'y'); m.rect(X + 1, Y + S - 2, w - 2, 1, 'y'); m.rect(X + 1, Y + 1, 1, S - 2, 'y'); m.rect(X + w - 2, Y + 1, 1, S - 2, 'y'); } }
          else { const q = x + 2 + (S >> 1), z = Y + (S >> 1); m.rect(X + 2, Y + 2, w - 4, 1, 'y'); m.rect(X + 2, Y + S - 3, w - 4, 1, 'y'); for (let d = 0; d < 6; d++) { m.rect(q - d, z - 6 + d, d * 2 + 1, 1, 'y'); m.rect(q - d, z + 5 - d, d * 2 + 1, 1, 'y'); } m.rect(q - 2, z - 2, 5, 4, 'i'); }
        }
        if (bar && i === cur) { m.rect(x, y, cell, 2, 'w'); m.rect(x, y + cell - 2, cell, 2, 'w'); m.rect(x, y, 2, cell, 'w'); m.rect(x + cell - 2, y, 2, cell, 'w'); }
      });
    },
  };
}
