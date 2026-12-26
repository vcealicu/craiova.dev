// What a game gets to draw on and talk to, whether somebody's playing or it's playing itself.
import { colour } from './kilim.js';
import { sprite } from './sprites.js';
import { write, width } from './font.js';

export function machine(g, [w, h], { s = 1, stage = null, demo = false, beep = () => {}, onScore = () => {}, onOver = () => {} } = {}) {
  const m = {
    w, h, s, stage, demo, beep, score: 0, keys: new Set(), ended: false, t: 0, mx: null,
    rect(x, y, a, b, c) { g.fillStyle = colour(c); g.fillRect(Math.round(x), Math.round(y), a, b); },
    put(rows, x, y, flip) { g.drawImage(sprite(rows, flip), Math.round(x), Math.round(y)); },
    text(t, x, y, c = 'o', k = 1) { write(g, t, Math.round(x), Math.round(y), colour(c), k); },
    centre(t, y, c = 'o', k = 1) { write(g, t, Math.round((w - width(t, k)) / 2), Math.round(y), colour(c), k); },
    add(n = 1) { m.score += n; onScore(m.score); },
    set(n) { if (n !== m.score) { m.score = n; onScore(n); } },
    over(why) { if (!m.ended) { m.ended = true; m.why = why; onOver(why); } },
  };
  return m;
}
