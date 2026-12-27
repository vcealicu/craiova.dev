import { L } from '../site.js';
import { width } from '../font.js';
import { SPRITE } from '../sprites.js';
// Liliana and Costin are both doctors and both on call. Two patients, two heartbeats, never the same
// one. Left hand for hers, right hand for his. Nobody dies here, the worst that happens is Bucharest.
export const size = (tall) => (tall ? [144, 184] : [208, 140]);
const FOLK = [ // who comes in, how fast their heart goes, and what they say it is
  ['bunica', .9, L('IT WAS THE DRAUGHT, DEAR', 'MĂ TRASE CURENTUL, MAMĂ')], ['student', 1.05, L('I LOOKED IT UP ONLINE', 'CITII PE NET CE AM')], ['worker', .95, L('IT HURTS HERE AND HERE', 'MĂ DOARE AICI ȘI AICI')], ['gamer', 1.1, L('I SAT DOWN FOR AN HOUR', 'STĂTUI O ORĂ LA JOC')],
  ['robert', 1.35, L('I ONLY HAD FOURTEEN COFFEES', 'BĂUI DOAR 14 CAFELE')], ['toni', 1.2, L('I SLIPPED', 'ALUNECAI')], ['alin', 1, L('I TASTED EVERY CAKE', 'GUSTAI DIN TOATE PRĂJITURILE')], ['paul', 1.05, L('THE DOGS PULLED ME', 'MĂ TRASERĂ CÂINII')], ['bunica', .85, L('IT STOPPED HURTING IN THE QUEUE', 'ÎMI TRECU CÂT STĂTUI LA COADĂ')], ['worker', 1, L('I WENT OUT WITH WET HAIR', 'IEȘII CU CAPUL UD')],
];
const BYE = L(['THANK YOU, DOCTOR', 'I FEEL TWENTY AGAIN', 'ONE FOR THE NEIGHBOUR TOO?'], ['SĂRU\' MÂNA', 'PARCĂ AM 20 DE ANI', 'DAȚI ȘI PENTRU VECINA?']);
const BEATS = [[1], [1, 1, .5, .5], [1, .5, 1.5], [.75, .75, .5], [1, 1, 1, .5, .5]];
export function make(m) {
  const tall = m.h > m.w, R = m.rect.bind(m), hw = m.w / 2, MH = tall ? 58 : 46, my = m.h - MH, ring = tall ? 15 : 20, V = tall ? .72 : .95, GOOD = 9, PERFECT = 4;
  let side, lives, night, clock, notes, streak, big, hands, bot, cured, t;
  const say = (s, c = 'y', n = 100) => { big = { s, c, n }; }, note = (s, x, y, c = 'o') => notes.push([s, x, y, 38, c]);
  const big2 = (rows, x, y, k, to = rows.length) => rows.slice(0, to).forEach((r, j) => [...r].forEach((c, i) => { if (c !== '.') R(x + i * k, y + j * k, k, k, c); }));
  // a new patient. After a while some beats are long, and you hold those
  function admit(s, wait = 40) {
    const [who, fast, line] = FOLK[Math.random() * FOLK.length | 0], bpm = Math.min(118, (46 + night * 9 + cured * 1.25) * fast); Object.assign(s, { who, line, said: 150, calm: 45, shown: 45, gap: 3600 / bpm, pat: cured < 3 ? BEATS[0] : BEATS[Math.random() * BEATS.length | 0], i: 0, next: wait + 30, beats: [], state: 'in', t: 0, holding: null });
  }
  function lose(s) { lives--; streak = 0; s.state = 'away'; s.t = 0; s.beats = []; s.holding = null; note(L('TO BUCHAREST', 'LA BUCUREȘTI'), s.x + 12, my - 40, 'p'); m.beep([420, 330, 420, 330], .13); if (lives <= 0) m.over(L('The shift ended early. Liliana and Costin finally had their coffee, and it was still warm.', 'Se termină garda mai devreme. Liliana și Costin își băură și ei cafeaua, că era încă bună.')); }
  function feel(s, n) { if (s.state !== 'bed') return; s.calm = Math.min(100, s.calm + n); if (s.calm <= 0) { lose(s); return; } if (s.calm < 100) return; cured++; streak++; m.add(10 + Math.min(10, streak * 2)); s.state = 'out'; s.t = 0; s.beats = []; s.holding = null; s.line = BYE[Math.random() * BYE.length | 0]; s.said = 90; m.beep([523, 659, 784], .08); if (streak % 5 === 0) lives = Math.min(4, lives + 1); }
  function miss(s, why) { feel(s, -11); s.shock = 10; note(why, s.x + ring - 6, my + 8, 'p'); m.beep(130, .06, 'sawtooth'); }
  function hit(s, off) { const top = off <= PERFECT; m.add(top ? 2 : 1); feel(s, top ? 8 : 5); s.pulse = 10; note(top ? L('PERFECT', 'PERFECT') : L('GOOD', 'BUN'), s.x + ring - 6, my + 8, top ? 'y' : 'l'); m.beep(s.n ? (top ? 392 : 349) : (top ? 587 : 523), .07, s.n ? 'triangle' : 'square'); }
  function tap(n) {
    if (m.ended) return; const s = side[n]; s.press = 8; if (s.state !== 'bed') return; const b = s.beats.filter((q) => !q.done).sort((a, c) => Math.abs(a.x - ring) - Math.abs(c.x - ring))[0], off = b ? Math.abs(b.x - ring) / V : 99;
    if (off > GOOD) { if (b && off < 34) { miss(s, b.x > ring ? L('EARLY', 'DEVREME') : L('LATE', 'TÂRZIU')); if (off < 16) b.done = true; } return; } b.done = true; hit(s, off); if (b.long) { b.done = false; b.held = true; s.holding = b; }
  }
  const held = (n) => m.keys.has(n ? 'right' : 'left') || [...hands.values()].includes(n) || bot && side[n].keep;
  return {
    start() { side = [{ n: 0, x: 0, doc: 'liliana' }, { n: 1, x: hw, doc: 'costin' }]; lives = 4; night = 0; clock = 0; streak = cured = t = bot = 0; notes = []; big = null; hands = new Map(); for (const s of side) Object.assign(s, { pulse: 0, press: 0, shock: 0, keep: false }); admit(side[0], 30); admit(side[1], m.demo ? 60 : 420); say(L('FIRST NIGHT', 'PRIMA GARDĂ'), 'y', 100); },
    press(k) { if (k === 'left') tap(0); if (k === 'right') tap(1); if (k === 'fire') { const near = (s) => (s.state === 'bed' ? Math.min(99, ...s.beats.filter((b) => !b.done).map((b) => Math.abs(b.x - ring))) : 99); tap(near(side[0]) <= near(side[1]) ? 0 : 1); } },
    touch(kind, id, x) { if (kind === 'off') { hands.clear(); return; } if (kind === 'up') { hands.delete(id); return; } if (kind === 'down') { const n = x < hw ? 0 : 1; hands.set(id, n); tap(n); } },
    auto() { bot = 2; for (const s of side) { s.keep = !!s.holding && s.holding.x + s.holding.long > ring - 1; if (s.state === 'bed' && !s.holding) for (const b of s.beats) if (!b.done && !b.seen && (b.x - ring) / V < 1 + b.slip) { b.seen = true; tap(s.n); } } },
    step() {
      t++; notes = notes.filter((n) => --n[3] > 0); if (big && --big.n <= 0) big = null; if (m.ended) return; if (bot) bot--; const was = clock; clock += 1 / 15; if (clock >= 540) { clock = 0; night++; m.add(30); say(L('MORNING. +30', 'SE FĂCU ZIUĂ. +30'), 'l', 130); m.beep([392, 494, 587, 784], .1); } if (was < 300 && clock >= 300 && !m.demo) say(L('3 IN THE MORNING', 'E TREI DIMINEAȚA'), 's', 80);
      for (const s of side) {
        s.t++; if (s.said) s.said--; if (s.pulse) s.pulse--; if (s.press) s.press--; if (s.shock) s.shock--; s.shown += (s.calm - s.shown) * .12;
        if (s.state === 'in') { if (s.t > 34) { s.state = 'bed'; s.t = 0; } continue; } if (s.state === 'out' || s.state === 'away') { if (s.t > 80) admit(s); continue; }
        if (--s.next <= 0) { const k = s.pat[s.i++ % s.pat.length], long = cured > 4 && k >= 1 && Math.random() < .22 ? s.gap * V * .9 : 0; s.beats.push({ x: hw - 2, long, slip: Math.random() < .06 ? 12 : (Math.random() - .5) * 7 }); s.next = s.gap * k + (long ? s.gap * .8 : 0); }
        for (const b of s.beats) { b.x -= V; if (!b.done && !b.held && (ring - b.x) / V > GOOD) { b.done = true; miss(s, L('MISSED', 'SCĂPAT')); } }
        const h = s.holding; if (h) { if (h.x + h.long <= ring) { h.done = true; s.holding = null; hit(s, 0); } else if (!held(s.n)) { h.done = true; s.holding = null; if ((h.x + h.long - ring) / V < GOOD + 4) hit(s, 6); else miss(s, L('TOO SHORT', 'PREA SCURT')); } else if (m.t % 8 === 0) { s.pulse = 4; m.beep(s.n ? 330 : 494, .04, 'sine'); } }
        s.beats = s.beats.filter((b) => b.x + b.long > -8);
      }
    },
    draw() {
      const floor = my - 9; R(0, 0, m.w, my, '#a9cfc4'); for (let y = 12; y < my; y += 12) R(0, y, m.w, 1, '#9cc3b8'); for (let x = 0; x < m.w; x += 12) R(x, 12, 1, my, '#9cc3b8'); R(0, floor, m.w, 9, '#6f9c92');
      const wx = hw - 15, night2 = clock < 470; R(wx - 1, 17, 32, 24, 'o'); R(wx, 18, 30, 22, night2 ? 'n' : 'w'); if (night2) { R(wx + 20, 21, 5, 5, 'w'); for (let i = 0; i < 6; i++) R(wx + 3 + i * 4, 34 - (i * 7) % 5, 3, 7, i % 2 ? 'i' : '#1d2768'); R(wx + 5, 36, 1, 1, 'y'); R(wx + 13, 35, 1, 1, 'y'); } else R(wx + 18, 24, 7, 7, 'y'); R(wx + 14, 18, 1, 22, 'o');
      for (const s of side) {
        const X = s.x, k = 2, bed = X + (tall ? 28 : 46), by = floor - 17, inn = s.state === 'in' ? Math.max(0, 34 - s.t) : 0, out = s.state === 'out' ? s.t : 0, rows = SPRITE[s.who];
        // the bed, and whoever is in it
        R(bed - 2, by - 14, 3, 30, 'o'); R(bed + 40, by - 2, 3, 18, 'o'); R(bed, by + 5, 42, 5, 'a'); R(bed + 3, by + 10, 2, 7, 'a'); R(bed + 37, by + 10, 2, 7, 'a'); R(bed + 2, by - 9, 15, 12, 'o');
        if (s.state === 'away') { const ax = bed + Math.min(120, s.t * 1.8); R(ax - 2, by - 14, 40, 24, 'k'); R(ax - 1, by - 13, 38, 20, 'o'); R(ax - 1, by - 3, 38, 3, 'r'); R(ax + 28, by - 11, 8, 7, 's'); R(ax + 9, by - 11, 6, 2, 'r'); R(ax + 11, by - 13, 2, 6, 'r'); R(ax + 24, by - 17, 5, 3, (m.t >> 3) % 2 ? 'r' : 'b'); R(ax + 4, by + 6, 7, 7, 'k'); R(ax + 26, by + 6, 7, 7, 'k'); } else if (out < 26) { big2(rows, bed + 1 - inn, by - 22 + (s.shock ? s.shock % 2 : 0) - (s.pulse > 6 ? 1 : 0), k, 9); R(bed + 1 - inn / 2, by - 5, 40, 11, s.n ? 'b' : 'r'); R(bed + 1 - inn / 2, by - 5, 40, 3, 'o'); for (let i = 0; i < 4; i++) R(bed + 6 + i * 9, by, 3, 3, s.n ? 's' : 'p'); } else big2(rows, bed + 1 + (out - 26) * 1.4, floor - 30 - (out >> 2) % 2, k); // up and gone
        const dx = X + (tall ? 3 : 14); big2(SPRITE[s.doc], dx, floor - 31 - (s.pulse > 5 ? 1 : 0), k); R(dx + 6, floor - 18, 2, 5, 'k'); R(dx + 14, floor - 18, 2, 5, 'k'); R(dx + 9, floor - 10, 4, 4, 'a'); if (s.press) { R(dx + 20, floor - 15, 10, 3, 'k'); R(dx + 29, floor - 16, 4, 5, 'a'); }
        const nm = s.doc.toUpperCase(); R(X + hw / 2 - width(nm) / 2 - 3, my - 9, width(nm) + 6, 9, 'k'); m.text(nm, X + hw / 2 - width(nm) / 2, my - 7, 'o');
        if (s.said && s.state !== 'away') bubble(s.line, X + hw / 2 + (tall ? 4 : 10), by - (tall ? 28 : 26), X, hw);
        // the monitor
        const Y = my + (tall ? 34 : 27); R(X, my, hw, MH, 'k'); R(X + 2, my + 2, hw - 4, MH - 4, s.shock ? '#3a1530' : '#0c1a24'); for (let x = X + 8; x < X + hw - 3; x += 10) R(x, my + 3, 1, MH - 6, '#12303a'); for (let y = my + 8; y < m.h - 4; y += 10) R(X + 3, y, hw - 6, 1, '#12303a'); const c = s.calm < 25 ? 'r' : 'l'; R(X + 3, Y, hw - 6, 1, c);
        for (const b of s.beats) { const x = Math.round(X + b.x), q = b.done ? '#2d6b52' : b.held ? 'y' : c, pt = (dx2, y, h) => { if (x + dx2 > X + 2 && x + dx2 < X + hw - 3) R(x + dx2, Y + y, 1, h, q); }; if (b.long) { const a = Math.max(X + 3, x), e = Math.min(X + hw - 3, x + b.long); if (e > a) { R(a, Y - 9, e - a, 9, b.held ? '#7a5a10' : '#1c4a3a'); R(a, Y - 9, e - a, 2, q); } pt(0, -10, 11); pt(1, -10, 11); pt(Math.round(b.long), -9, 10); continue; } pt(-4, -2, 2); pt(-3, -3, 2); pt(-2, 0, 3); pt(-1, -7, 9); pt(0, -13, 11); pt(1, -11, 15); pt(2, -1, 7); pt(3, 0, 5); pt(4, -2, 3); }
        const g = s.pulse > 4 ? 2 : 0, hx = X + ring; R(hx - 7 - g, Y - 16 - g, 14 + g * 2, 1, 'o'); R(hx - 7 - g, Y + 8 + g, 14 + g * 2, 1, 'o'); R(hx - 7 - g, Y - 16 - g, 1, 25 + g * 2, 'o'); R(hx + 6 + g, Y - 16 - g, 1, 25 + g * 2, 'o');
        const gw = hw - 22, gx = X + 17, gy = m.h - 9; heart(X + 6, gy - 1, s.pulse > 4 ? 'o' : 'r'); R(gx, gy, gw, 4, '#12303a'); R(gx, gy, Math.round(gw * s.shown / 100), 4, s.calm < 25 ? 'r' : s.calm > 75 ? 'l' : 'y');
        if (!m.demo && cured < 1 && s.state === 'bed' && s.t < 260) { const q = tall ? L('TAP HERE', 'ATINGE AICI') : s.n ? '>' : '<'; m.text(q, X + hw - width(q) - 6, my + 6, 'w'); }
      }
      R(hw - 1, my, 2, MH, 'o'); for (const [s, x, y, n, c] of notes) { const w = width(s), X = Math.max(3, Math.min(m.w - w - 3, x)); R(X - 2, y - 3 - (38 - n) / 6, w + 4, 11, 'k'); m.text(s, X, y - (38 - n) / 6, c); }
      R(0, 0, m.w, 12, 'k'); const min = (22 * 60 + clock) % 1440 | 0, hh = String(min / 60 | 0).padStart(2, '0') + ':' + String(min % 60).padStart(2, '0'); m.centre(hh, 4, clock > 470 ? 'y' : 's'); for (let i = 0; i < 4; i++) heart(4 + i * 9, 3, i < lives ? 'r' : 'i'); if (streak > 1) m.text('X' + streak, m.w - 14, 4, 'y');
      if (big) { const k = width(big.s, 2) < m.w - 6 ? 2 : 1, h = 5 * k + 12, y = 46; R(0, y, m.w, h, 'k'); R(0, y, m.w, 1, big.c); R(0, y + h - 1, m.w, 1, big.c); m.centre(big.s, y + 6, big.c, k); }
    },
  };
  function heart(x, y, c) { R(x, y + 1, 7, 3, c); R(x + 1, y, 2, 1, c); R(x + 4, y, 2, 1, c); R(x + 1, y + 4, 5, 1, c); R(x + 2, y + 5, 3, 1, c); R(x + 3, y + 6, 1, 1, c); }
  function bubble(s, x, y, X0, w0) { const rows = [], most = tall ? 15 : 20; for (const q of s.split(' ')) { const l = rows.at(-1); if (l && l.length + q.length < most) rows[rows.length - 1] += ' ' + q; else rows.push(q); } const w = Math.max(...rows.map((r) => width(r))) + 7, h = rows.length * 9 + 4, X = Math.max(X0 + 2, Math.min(X0 + w0 - w - 2, x - w / 2)); R(X - 1, y - h - 1, w + 2, h + 2, 'k'); R(X, y - h, w, h, 'o'); R(x - 2, y, 4, 2, 'o'); rows.forEach((r, i) => m.text(r, X + 4, y - h + 4 + i * 9, 'n')); }
}
