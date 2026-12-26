import { L } from '../site.js';
// Snake, with a leek. The white end is the head because that's the end that grew in the ground.
const C = 8;
export const size = (tall) => (tall ? [17 * C, 22 * C] : [26 * C, 17 * C]);
export function make(m) {
  const cols = m.w / C, rows = m.h / C;
  let body, dir, turns, grow, bug, gold, crates, eaten, clock, bump, late;
  const at = (list, x, y) => list.some((p) => p[0] === x && p[1] === y);
  const free = () => { for (let i = 0; i < 400; i++) { const x = 1 + (Math.random() * (cols - 2) | 0), y = 1 + (Math.random() * (rows - 2) | 0), [hx, hy] = body[0]; if (!at(body, x, y) && !at(crates, x, y) && Math.abs(x - hx) + Math.abs(y - hy) > 3 && !(bug && bug[0] === x && bug[1] === y) && !(gold && gold[0] === x && gold[1] === y)) return [x, y]; } return null; };
  const beetle = (x, y, c) => { m.rect(x + 1, y + 1, 6, 6, c); m.rect(x + 3, y, 2, 8, 'k'); m.rect(x, y + 2 + ((m.t >> 3) % 2), 8, 1, 'k'); m.rect(x + 2, y + 2, 1, 1, 'o'); m.rect(x + 5, y + 5, 1, 1, 'o'); };
  return {
    start() { const y = rows >> 1; body = []; for (let i = 0; i < 6; i++) body.push([7 - i, y]); dir = [1, 0]; turns = []; grow = 0; crates = []; bug = gold = null; bug = free(); late = false; eaten = 0; clock = 0; bump = 0; },
    press(k) { const d = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[k]; if (!d || turns.length > 2) return; const [a, b] = body, last = turns.at(-1), way = last || [a[0] - b[0], a[1] - b[1]], now = last || dir; if ((d[0] !== -way[0] || d[1] !== -way[1]) && (d[0] !== now[0] || d[1] !== now[1])) turns.push(d); },
    auto() { // straight for the bug, unless that's a wall
      if (turns.length) return; const [hx, hy] = body[0], ok = ([x, y]) => x >= 0 && y >= 0 && x < cols && y < rows && !at(crates, x, y) && !at(body, x, y);
      const best = [['left', -1, 0], ['right', 1, 0], ['up', 0, -1], ['down', 0, 1]].filter(([, x, y]) => ok([hx + x, hy + y])).map(([k, x, y]) => [k, (bug ? Math.abs(hx + x - bug[0]) + Math.abs(hy + y - bug[1]) : 0) + 8 * (3 - [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => ok([hx + x + a, hy + y + b])).length > 2)]).sort((a, b) => a[1] - b[1])[0];
      if (best) this.press(best[0]);
    },
    step() {
      if (bump) bump--;
      if (gold && --gold[2] <= 0) gold = null;
      if (m.ended) return;
      clock += .1 + .1 * (1 - Math.exp(-eaten / 32)); if (clock < 1) return; clock = 0;
      dir = turns.shift() || dir; const [x, y] = [body[0][0] + dir[0], body[0][1] + dir[1]];
      const wall = x < 0 || y < 0 || x >= cols || y >= rows, knot = at(body.slice(0, grow ? undefined : -1), x, y);
      if ((wall || knot || at(crates, x, y)) && !late) { late = true; return; } // one more beat to turn in, because thumbs are late
      late = false;
      if (wall) return m.over(L('You left the market.', 'Ieșiși din piață.'));
      if (at(crates, x, y)) return m.over(L('That was a crate.', 'Aia era o ladă.'));
      if (knot) return m.over(L('You tied yourself in a knot.', 'Te făcuși nod.'));
      body.unshift([x, y]); grow ? grow-- : body.pop();
      if (bug && x === bug[0] && y === bug[1]) {
        eaten++; grow += 2; m.add(); m.beep([520, 700]); bump = 8; bug = free();
        if (eaten % 5 === 0) { const c = free(); if (c) crates.push(c); }
        if (eaten % 7 === 0) { const c = free(); if (c) gold = [...c, 420]; }
        if (!bug) m.over(L('You filled the market. Nobody does that.', 'Umpluși piața. Asta nu face nimeni.'));
      }
      if (gold && x === gold[0] && y === gold[1]) { gold = null; grow += 2; m.add(5); m.beep([520, 700, 880, 1040]); bump = 12; }
    },
    draw() {
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) m.rect(x * C, y * C, C, C, (x + y) % 2 ? 'f' : '#1a4f3c');
      for (const [x, y] of crates) { m.rect(x * C, y * C, C, C, 'u'); m.rect(x * C + 1, y * C + 1, 6, 6, '#8a5238'); m.rect(x * C + 1, y * C + 3, 6, 1, 'u'); m.rect(x * C + 3, y * C + 1, 1, 6, 'u'); }
      if (bug) beetle(bug[0] * C, bug[1] * C, 'r');
      if (gold && (gold[2] > 120 || (gold[2] >> 3) % 2)) beetle(gold[0] * C, gold[1] * C, 'y');
      const n = body.length;
      for (let i = n - 1; i >= 0; i--) {
        const [x, y] = body[i], X = x * C, Y = y * C, f = i / n, c = f < .3 ? 'o' : f < .5 ? 'l' : 'g', hi = f < .3 ? 'w' : f < .5 ? 'w' : 'l', p = body[i + 1] || body[i], flat = p[1] === y;
        if (i === n - 1 && n > 1) { const q = body[i - 1], dx = Math.sign(x - q[0]), dy = Math.sign(y - q[1]); m.rect(X + (dx ? (dx > 0 ? 0 : 3) : 1), Y + (dy ? (dy > 0 ? 0 : 3) : 1), dx ? 5 : 6, dy ? 5 : 6, 'g'); for (let k = -1; k <= 1; k++) m.rect(X + 3 + (dx ? 0 : k * 3) + (dx < 0 ? -3 : 0), Y + 3 + (dy ? 0 : k * 3) + (dy < 0 ? -3 : 0), dx ? 5 : 2, dy ? 5 : 2, k ? 'g' : 'l'); continue; }
        m.rect(X, Y, C, C, c); flat ? m.rect(X, Y + 2, C, 2, hi) : m.rect(X + 2, Y, 2, C, hi);
      }
      const [x, y] = body[0], X = x * C, Y = y * C, [dx, dy] = dir; m.rect(X, Y, C, C, bump ? 'w' : 'o');
      for (const k of [1, 4, 7]) m.rect(X + (dx > 0 ? C : dx < 0 ? -3 : k - (k === 7)), Y + (dy > 0 ? C : dy < 0 ? -3 : k - (k === 7)), dx ? 3 : 1, dy ? 3 : 1, 'w');
      for (const k of [2, 5]) m.rect(X + (dx ? (dx > 0 ? 5 : 2) : k), Y + (dy ? (dy > 0 ? 5 : 2) : k), 1, 1, 'k');
    },
  };
}
