import { L } from '../site.js';
import { Cloth } from '../kilim.js';
// Suveica, the shuttle. The first row of a band is yours, any pattern you like. After that every
// stitch has to be the opposite of the one under it, which is how cloth holds together, so you play
// your own pattern back, reversed, there and back again. More changes in it pay more.
// Every column is a note, so the pattern is the tune.
export const size = (tall) => (tall ? [144, 164] : [208, 140]);
const N = 8, RH = 8, LIVES = 5;
const NOTE = [294, 330, 349, 415, 440, 494, 523, 587]; // D minor with the fourth raised, like at a wedding
const DYE = [['y', 'm'], ['s', 'i'], ['o', 'g'], ['p', 'v'], ['w', 'f'], ['l', 'd'], ['o', 'r'], ['y', 'i']]; // a light thread and a dark one
export function make(m) {
  const cw = Math.floor((m.w - 14) / N), ox = Math.round((m.w - cw * N) / 2), wy = Math.round(m.h * .47);
  let cloth, row, below, bad, cur, dir, done, tick, span, band, left, free, mult, lives, slip, clean, slide, beat, shake, moth, notes, banner, plan, spark;
  const at = (i) => (dir > 0 ? i : N - 1 - i), dye = () => DYE[band % DYE.length], X = (i) => ox + i * cw;
  const pace = () => Math.max(6.5, 19 - band * 1.15), switches = (r) => r.reduce((n, c, i) => n + (i && c !== r[i - 1] ? 1 : 0), 0);
  const say = (s, t = 80) => { banner = { s, t }; };
  function open() { free = true; below = null; left = Math.min(7, 4 + band); clean = true; mult = 1; plan = Array.from({ length: N }, () => 0); let c = Math.random() * 2 | 0; for (let i = 0; i < N; i++) { if (Math.random() < .4) c = 1 - c; plan[i] = c; } if (!m.demo || band === 0) say(L('YOUR PATTERN', 'MODELUL TĂU'), 110); }
  function stitch() {
    const i = at(done), c = cur, ok = free || c !== below[i]; row[i] = c; bad[i] = !ok; done++; tick = 0; span = pace();
    if (ok) { m.beep(NOTE[i] * (c ? .5 : 1), .1, c ? 'triangle' : 'square'); if (!free) m.add(mult); } else {
      clean = false; m.beep([140, 105], .07, 'sawtooth'); shake = 8;
      if (!slip) { slip = true; lives--; notes.push([L('SLIPPED', 'SCĂPAȘI'), X(i), wy - 14, 44]); if (lives <= 0) { cloth.unshift({ c: row.map((v) => v ?? -1), bad, d: dye() }); m.over(L("The thread broke. It's still a good carpet.", 'Se rupse firul. Tot frumoasă scoarță ieși.')); return; } }
    }
    if (moth && moth.i === i && moth.sat) moth.off = 1;
    if (done === N) finish();
  }
  function finish() {
    cloth.unshift({ c: row, bad, d: dye(), eaten: [] }); if (cloth.length > 120) cloth.pop();
    slide = RH; beat = 9; m.beep(free ? 98 : 82, .1, 'sine');
    if (free) { free = false; mult = 1 + switches(row); say(L('NOW THE OPPOSITE  X', 'ACUM INVERS  X') + mult, band < 2 ? 130 : 70); } else left--;
    below = [...row]; row = Array(N).fill(null); bad = Array(N).fill(false); slip = false; dir = -dir; done = 0; span = pace() * 1.9; tick = 0;
    if (left <= 0) {
      const extra = clean ? mult * N : 0; if (extra) m.add(extra); if (clean) lives = Math.min(LIVES, lives + 1);
      cloth.unshift({ strip: true, d: dye() }); m.beep([440, 523, 587, 880], .09); band++; open(); say(clean ? 'PERFECT  +' + extra : L('NEW BAND', 'BANDĂ NOUĂ'), 100); span = pace() * 3;
    } else if (band > 0 && !moth && Math.random() < Math.min(.85, .22 + band * .09)) moth = { i: at(4 + (Math.random() * 4 | 0)), t: 0, x: Math.random() < .5 ? -8 : m.w + 8, y: 24 + Math.random() * 20 };
  }
  // A moth lands, eats the top stitch, and what shows is the one before it, which is the other colour.
  function fly() {
    if (!moth) return; moth.t++; const tx = X(moth.i) + cw / 2, ty = wy + RH - 3;
    if (moth.off) { moth.y -= 1.6; moth.x += Math.sin(moth.t / 4) * 2; if (moth.y < 8) moth = null; return; }
    if (moth.sat) return; const f = Math.min(1, moth.t / 46); moth.x += (tx - moth.x) * .07; moth.y += (ty - moth.y) * .07 + Math.sin(moth.t / 5) * (1 - f);
    if (f === 1 && Math.abs(moth.x - tx) < 4) {
      const togo = at(moth.i) - done; // columns between it and the shuttle
      if (free || togo < 2) { moth.off = 1; return; }
      moth.sat = true; below[moth.i] = 1 - below[moth.i]; const top = cloth.find((r) => !r.strip); top.c = [...below]; top.eaten[moth.i] = true; m.beep([700, 520], .05); notes.push([L('CRUNCH', 'CRONȚ'), X(moth.i), wy - 6, 40]);
    }
  }
  return {
    start() { cloth = [{ strip: true, d: DYE[7] }]; row = Array(N).fill(null); bad = Array(N).fill(false); cur = 0; dir = 1; done = 0; band = 0; lives = LIVES; slip = false; slide = beat = shake = spark = 0; moth = null; notes = []; banner = null; tick = 0; open(); span = m.demo ? 40 : 95; },
    press() { if (m.ended) return; cur = 1 - cur; spark = 7; },
    tap() { this.press(); },
    auto() { if (tick < span * .45 || m.ended) return; const i = at(done), want = free ? plan[i] : 1 - below[i]; if (cur !== want && Math.random() < .55) this.press(); },
    // the carpet you made, to take home
    keepsake() {
      const E = 5, S = 6, tall = cloth.reduce((h, r) => h + (r.strip ? 5 : 3), 0), c = new Cloth(N * S + E * 2, tall + 10, 'm'); let y = 5;
      for (const r of cloth) {
        const [a, b] = r.d;
        if (r.strip) { c.rect(E, y, N * S, 5, 'n'); for (let x = 0; x < N * S; x += 6) c.motif(['..1..', '.121.', '12321', '.121.', '..1..'], E + x, y, { 1: a, 2: 'o', 3: b === 'n' ? 'r' : b }); y += 5; continue; }
        r.c.forEach((v, i) => { if (v < 0) { c.rect(E + i * S, y, S, 3, 'n'); return; } c.rect(E + i * S, y, S, 3, v ? b : a); c.set(E + i * S + 2 + (v ? 1 : 0), y + 1, v ? a : b); if (r.eaten?.[i]) c.rect(E + i * S + 2, y + 1, 2, 1, 'k'); }); y += 3;
      }
      for (let i = 0; i < c.h; i++) for (const x of [0, c.w - 5]) { c.set(x + i % 5, i, 'y'); c.set(x + 4 - i % 5, i, 'y'); } for (let i = 0; i < c.w; i++) for (const q of [0, c.h - 5]) { c.set(i, q + i % 5, 'y'); c.set(i, q + 4 - i % 5, 'y'); }
      return c;
    },
    step() {
      notes = notes.filter((n) => --n[3] > 0); if (banner && --banner.t <= 0) banner = null; if (slide > 0) slide = Math.max(0, slide - 1.2); if (beat) beat--; if (shake) shake--; if (spark) spark--;
      if (m.ended) return; fly(); if (++tick >= span) stitch();
    },
    draw() {
      const [a, b] = dye(), sx = shake ? (shake % 4 < 2 ? 1 : -1) : 0, right = X(N), paint = (x, y, v, d, w = cw, h = RH) => {
        m.rect(x, y, w, h, d[v]); m.rect(x, y + h - 1, w, 1, 'k'); for (let q = 2 + (v ? 3 : 0); q < w - 3; q += 6) { m.rect(x + q, y + 2, 2, 2, d[1 - v]); m.rect(x + q + 2, y + 4, 1, 1, d[1 - v]); }
      };
      m.rect(0, 0, m.w, m.h, '#2a1636'); for (let y = 12; y < m.h; y += 10) m.rect(0, y, m.w, 1, '#341c42');
      // the loom, and the warp that everything goes over or under
      m.rect(ox - 7, 12, 5, m.h, 'u'); m.rect(right + 2, 12, 5, m.h, 'u'); m.rect(ox - 7, 12, 1, m.h, '#8a5238'); m.rect(right + 2, 12, 1, m.h, '#8a5238'); m.rect(ox - 10, 15, right - ox + 20, 6, 'u'); m.rect(ox - 10, 15, right - ox + 20, 1, '#8a5238');
      for (let x = ox + 1; x < right; x += 4) m.rect(x + (beat && x % 8 < 4 ? 1 : 0), 21, 1, wy - 21 + RH, x % 8 < 4 ? 'o' : 'a');
      // what's woven, newest on top
      let y = wy + RH - Math.round(slide); for (const r of cloth) {
        if (y > m.h) break;
        if (r.strip) { m.rect(ox, y, right - ox, RH, 'n'); for (let x = ox + 4; x < right - 5; x += 8) for (let d = 0; d < 4; d++) { m.rect(x + 3 - d, y + d, d * 2 + 1, 1, r.d[0]); if (d) m.rect(x + d, y + 3 + d, 7 - d * 2, 1, r.d[0]); } m.rect(ox, y + RH - 1, right - ox, 1, 'k'); } else r.c.forEach((v, i) => { if (v < 0) return; paint(X(i) + sx, y, v, r.d); if (r.bad?.[i]) { m.rect(X(i) + cw / 2 - 3, y + 1, 6, 1, 'k'); m.rect(X(i) + cw / 2 - 4, y + 2, 1, 4, 'k'); m.rect(X(i) + cw / 2 + 3, y + 2, 1, 4, 'k'); } if (r.eaten?.[i]) { m.rect(X(i) + 3, y, 4, 2, 'k'); m.rect(X(i) + cw - 6, y, 3, 1, 'k'); m.rect(X(i) + 6, y + 1, 3, 2, 'k'); } });
        y += RH;
      }
      // the row being woven
      row.forEach((v, i) => { if (v !== null) { paint(X(i) + sx, wy, v, [a, b]); if (bad[i]) m.rect(X(i) + 3, wy + 3, cw - 6, 2, 'k'); } });
      if (!m.ended) {
        for (let q = done; q < N; q++) {
          const i = at(q), x = X(i); if (free) { m.rect(x + 1, wy, cw - 2, 1, 'a'); m.rect(x + 1, wy + RH - 1, cw - 2, 1, 'a'); } // it's open, any thread will do
          else if (band < 2) { const c = [a, b][1 - below[i]], h = x + (cw >> 1); m.rect(h - 4, wy - 9, 8, 5, 'k'); m.rect(h - 3, wy - 8, 6, 3, c); m.rect(h - 1, wy - 4, 2, 2, c); } // a reminder, while you're learning
        }
        const f = tick / span, to = X(at(done)) + cw / 2, turn = done === 0, from = turn ? to - dir * 0 : X(at(done - 1)) + cw / 2, x = Math.round(turn ? to - dir * Math.sin(Math.PI * Math.min(1, f)) * cw * 1.15 : from + (to - from) * f), y0 = wy, c = [a, b][cur];
        if (!turn) m.rect(Math.min(from, x), y0 + 4, Math.abs(x - from), 1, c);
        m.rect(x - 11, y0 + 1, 22, 6, 'k'); m.rect(x - 9, y0, 18, 8, 'k'); m.rect(x - 8, y0 + 1, 16, 6, c); m.rect(x - 10, y0 + 2, 2, 4, 'u'); m.rect(x + 8, y0 + 2, 2, 4, 'u'); m.rect(x - 4, y0 + 3, 8, 2, cur ? a : b); m.rect(x - 8, y0 + 1, 16, 1, cur ? 'p' : 'o');
        if (spark) for (const [p, q] of [[-9, -5], [0, -8], [9, -5], [-6, 11], [6, 11]]) m.rect(x + p * (1.4 - spark / 12), y0 + q, 2, 2, c);
      }
      // the reed comes down and packs the row
      const ry = beat ? wy - 4 + Math.round(Math.abs(beat - 5) * -3) : 30; m.rect(ox - 2, ry - 5, right - ox + 4, 3, 'u'); m.rect(ox - 2, ry + 3, right - ox + 4, 2, 'u'); for (let x = ox; x < right; x += 4) m.rect(x + 2, ry - 2, 1, 5, 't');
      if (moth) { const w = moth.sat && !moth.off ? 1 : (moth.t >> 2) % 2 ? 4 : 2, x = Math.round(moth.x), q = Math.round(moth.y); m.rect(x - w - 1, q - 2, w, 4, 'o'); m.rect(x + 2, q - 2, w, 4, 'o'); m.rect(x - w, q + 1, w - 1, 2, 't'); m.rect(x + 2, q + 1, w - 1, 2, 't'); m.rect(x - 1, q - 3, 3, 6, 'u'); m.rect(x - 2, q - 5, 1, 2, 'u'); m.rect(x + 2, q - 5, 1, 2, 'u'); }
      m.rect(0, 0, m.w, 12, 'k'); for (let i = 0; i < LIVES; i++) { const x = 4 + i * 8, on = i < lives; m.rect(x, 3, 6, 1, 'u'); m.rect(x + 1, 4, 4, 4, on ? 'y' : 'i'); m.rect(x, 8, 6, 1, 'u'); } m.text(free ? 'X?' : 'X' + mult, m.w - 20, 1, 'w', 2);
      if (banner) { const k = banner.s.length * 8 < m.w - 8 ? 2 : 1, w = banner.s.length * 4 * k; m.rect((m.w - w) / 2 - 4, wy - 28, w + 7, 5 * k + 8, 'k'); m.centre(banner.s, wy - 24, 'y', k); }
      for (const [s, x, q, n] of notes) m.text(s, Math.max(2, Math.min(m.w - s.length * 4, x - 4)), q - (44 - n) / 6, 'o');
    },
  };
}
