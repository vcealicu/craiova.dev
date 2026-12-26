import { L } from '../site.js';
import { SPRITE } from '../sprites.js';
import { parked } from '../posters.js';
// Three tracks, cars parked on them, and a bell. Stops are on the two outer sides.
export const size = (tall) => (tall ? [152, 140] : [208, 128]);
const FOLK = ['bunica', 'student', 'worker', 'gamer', 'robert'];
const LONG = 46;
export function make(m) {
  const mid = Math.round(m.h / 2) - 8, lane = (i) => mid + (i - 1) * 20;
  let l, y, v, road, things, ring, next, stop, notes, last;
  const spawn = () => {
    const x = m.w + 10, r = Math.random();
    // one or two tracks blocked, never three, and never the way out of the last pair at once
    const blocked = new Set([Math.random() * 3 | 0]); if (r < Math.min(.62, .2 + m.score * .006)) blocked.add(Math.random() * 3 | 0);
    if (last && blocked.size === 2 && last.size === 2) { const open = [0, 1, 2].find((i) => !last.has(i)); blocked.delete(open); }
    for (const i of blocked) things.push(Math.random() < .1 ? { k: 'cat', i, x: x + 6, y: 0, hear: 1, go: 0 } : { k: 'car', i, x: x + (Math.random() * 8 | 0), y: 0, c: 'yrbgpos'[Math.random() * 7 | 0], hear: Math.random() < .62, go: 0 });
    last = blocked; next = Math.max(74, 118 - m.score * .25) + Math.random() * 36;
  };
  return {
    start() { l = 1; y = lane(1); v = 1.05; road = 0; things = []; ring = 0; next = 60; stop = 170; notes = []; last = null; },
    auto() {
      if (m.t % 9) return; const near = [0, 1, 2].map((i) => Math.min(999, ...things.filter((t) => t.k === 'car' && t.i === i && t.x > -16 && Math.abs(t.y) < 9).map((t) => t.x)));
      if (near[l] < 125) { const o = [l - 1, l + 1].filter((i) => near[i] !== undefined).sort((a, b) => near[b] - near[a])[0]; if (near[o] > near[l] && near[o] > 60) this.press(o < l ? 'up' : 'down'); else this.press('fire'); } else { const p = things.find((t) => t.k === 'stop' && !t.got && t.x > 30); if (p) { const to = p.top ? 0 : 2, step = Math.sign(to - l); if (step && near[l + step] > 90) this.press(step < 0 ? 'up' : 'down'); } }
    },
    press(k) {
      if (m.ended) return;
      if ((k === 'up' || k === 'left') && l > 0) { l--; m.beep(300, .04); } if ((k === 'down' || k === 'right') && l < 2) { l++; m.beep(300, .04); }
      if (k === 'fire' && ring <= 0) { ring = 55; m.beep([1320, 1320], .09, 'triangle'); for (const t of things) if (t.x > 40 && t.x < 60 + LONG + 78 && t.hear && !t.go && t.i === l) t.go = t.k === 'cat' ? 1 : -14; }
    },
    step() {
      notes = notes.filter((n) => --n[3] > 0); if (m.ended) return;
      v = Math.min(m.w < 180 ? 2.2 : 2.7, v + (m.w < 180 ? .00016 : .00022)); road += v; if (ring > 0) ring--; y += (lane(l) - y) * .2;
      if ((next -= v) <= 0) spawn();
      if ((stop -= v) <= 0) { const top = Math.random() < .5; things.push({ k: 'stop', top, x: m.w + 10, who: Array.from({ length: 1 + (Math.random() * 4 | 0) }, () => FOLK[Math.random() * FOLK.length | 0]) }); stop = 210 + Math.random() * 130; }
      for (const t of things) {
        t.x -= v;
        if (t.go) { t.go++; if (t.go > 0) { const out = t.i === 0 ? -1 : t.i === 2 ? 1 : t.side ||= Math.random() < .5 ? -1 : 1; t.y += out * (t.k === 'cat' ? 1.6 : 1.25); } }
        if (t.k === 'stop') { if (!t.got && t.x < 8 + LONG - 6 && t.x > 0 && l === (t.top ? 0 : 2) && Math.abs(y - lane(l)) < 4) { t.got = true; m.add(t.who.length); m.beep([600, 760, 900]); notes.push(['+' + t.who.length, t.x + 8, t.top ? lane(0) - 16 : lane(2) + 22, 50]); } } else {
          const wide = t.k === 'cat' ? 11 : 20, ty = lane(t.i) + t.y;
          if (t.x < 8 + LONG - 1 && t.x + wide > 9 && Math.abs(ty - y) < 11) { if (t.k === 'cat') { if (!t.go) t.go = 1; } else { t.hit = true; m.over(L('There was a note on the windscreen. Back in 5 minutes.', 'Avea bilet în parbriz. „Vin în 5 minute.”')); } }
        }
      }
      things = things.filter((t) => t.x > -60 && Math.abs(t.y || 0) < 60);
    },
    draw() {
      const { w, h } = m, X = -Math.floor(road), top = lane(0) - 4, low = lane(2) + 17;
      m.rect(0, 0, w, h, '#59638f'); m.rect(0, 0, w, top, 't'); m.rect(0, low, w, h, 't'); m.rect(0, top - 1, w, 2, 'o'); m.rect(0, low - 1, w, 2, 'o');
      for (let i = 0; i < w + 12; i += 12) { const x = i + (X % 12); m.rect(x, top - 7, 6, 1, 'a'); m.rect(x + 6, top - 14, 6, 1, 'a'); m.rect(x, low + 7, 6, 1, 'a'); m.rect(x + 6, low + 14, 6, 1, 'a'); }
      for (let i = -1; i < w / 90 + 1; i++) { const x = i * 90 + ((X % 90) + 90) % 90; for (const Y of [top - 30, low + 14]) { m.rect(x + 3, Y + 8, 3, 8, 'u'); for (let j = 0; j < 14; j++) { const q = Math.min(6, (j >> 1) + 1); m.rect(x + 4 - q, Y - 4 + j, q * 2 + 1, 1, j % 3 ? 'g' : 'l'); } } }
      for (let i = 0; i < 3; i++) { const Y = lane(i); for (let x = X % 7; x < w; x += 7) m.rect(x, Y - 1, 2, 14, 'u'); m.rect(0, Y + 2, w, 1, 'a'); m.rect(0, Y + 9, w, 1, 'a'); }
      for (const t of things) if (t.k === 'stop') { const Y = t.top ? top - 6 : low + 2; m.rect(t.x - 4, Y, 52, 4, 'y'); m.rect(t.x - 4, t.top ? top - 26 : low + 6, 1, 20, 'k'); m.rect(t.x - 7, t.top ? top - 32 : low + 4, 7, 7, 'm'); m.text('T', t.x - 5, t.top ? top - 31 : low + 5, 'w'); if (!t.got) t.who.forEach((p, i) => m.put(SPRITE[p], t.x + 2 + i * 11, (t.top ? top - 20 : low + 4) + ((m.t >> 4) + i) % 2)); }
      for (const t of things) { const Y = lane(t.i) + t.y; if (t.k === 'car') { parked(m.rect, Math.round(t.x), Math.round(Y), t.c); if (!t.go) m.rect(t.x + 5, Y + 4, 2, 3, 'o'); else if ((m.t >> 2) % 2) { m.rect(t.x - 1, Y + 1, 1, 2, 'w'); m.rect(t.x - 1, Y + 8, 1, 2, 'w'); } } else if (t.k === 'cat') m.put(SPRITE.catSit, t.x, Y); }
      const Y = Math.round(y); m.rect(8, Y - 1, LONG, 13, 'k'); m.rect(8, Y, LONG - 1, 11, 'm'); m.rect(8, Y + 4, LONG - 1, 3, 'o'); m.rect(7 + LONG - 7, Y + 1, 5, 9, 's'); m.rect(6 + LONG, Y, 2, 2, 'y'); m.rect(6 + LONG, Y + 9, 2, 2, 'y'); m.rect(16, Y + 2, 14, 7, 'a'); m.rect(22, Y - 1, 2, 13, 'k'); m.rect(20, Y - 1, 6, 1, 'k'); m.rect(20, Y + 11, 6, 1, 'k');
      if (ring > 30) { m.text('DING', LONG + 14, Y - 6 - (55 - ring) / 5, 'w'); m.text('DING', LONG + 24, Y + 12, 'y'); }
      m.rect(w - 25, h - 9, 21, 5, 'k'); m.rect(w - 24, h - 8, Math.round(19 * (1 - ring / 55)), 3, ring > 0 ? 'a' : 'y'); // the bell, winding up again
      for (const [s, x, yy, n] of notes) m.text(s, x, yy - (50 - n) / 5, 'k', 2);
    },
  };
}
