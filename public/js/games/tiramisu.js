import { L } from '../site.js';
import { SPRITE } from '../sprites.js';
// Alin's counter at Tiramisarie. Hold to dunk a biscuit and let go while the coffee is between the
// marks. Then cream, more biscuits, more cream and cocoa. Now and then somebody wants a brownie, which
// gets one pinch of salt, or a cinnamon roll, which has to be rolled up just enough.
export const size = (tall) => (tall ? [144, 168] : [208, 140]);
const LIVES = 5, WHO = ['student', 'bunica', 'gamer', 'worker'], BH = 34; // how long a biscuit is
const COFFEE = '#5a2f25', DRY = '#e2b877', WET = '#7c4530', CREAM = '#fbf1dc', COCOA = '#4a2620';
const PLAN = { tiramisu: ['dunk', 'cream', 'dunk', 'cream', 'dust'], brownie: ['salt'], roll: ['roll'] };
const NAME = { tiramisu: 'TIRAMISU', brownie: 'BROWNIE', roll: L('CINNAMON ROLL', 'RULOU CU SCORȚIȘOARĂ') };
const HOW = { dunk: L('HOLD, LET GO IN TIME', 'ȚINE, DĂ DRUMUL LA TIMP'), cream: L('HOLD OVER THE TRAY', 'ȚINE CÂT E PESTE TAVĂ'), dust: L('TAP FOR COCOA', 'ATINGE PENTRU CACAO'), salt: L('ONE PINCH OF SALT EACH', 'CÂTE UN PRAF DE SARE'), roll: L('HOLD TO ROLL IT UP', 'ȚINE CA SĂ-L RULEZI') };
export function make(m) {
  const tall = m.h > m.w, T = tall ? 64 : 52, base = m.h - 12, bx = tall ? 27 : 44, tx = tall ? 57 : 96, tw = tall ? 78 : 90, slot = tw / 3, pour = base - 17, mid = tx + tw / 2;
  let folk, order, at, phase, lives, served, streak, patience, full, layers, bad, held, f, lo, hi, v, n, state, wait, cols, spill, tool, dir, puffs, left, bits, belt, notes, told, banner, shake, leaving;
  const say = (s, t = 90) => { banner = { s, t }; }, note = (s, x, y, c = 'o') => notes.push([s, x, y, 46, c]);
  const fast = () => 1 + Math.min(1.25, served * .085), spray = (x, y, c, k = 8) => { for (let i = 0; i < k; i++) bits.push([x, y, (Math.random() - .5) * 2.6, -Math.random() * 2.4, c, 26]); };
  function hurt(text, x, y) { lives--; streak = 0; bad++; shake = 9; note(text, x, y, 'r'); m.beep([150, 105], .09, 'sawtooth'); if (lives <= 0) m.over(L('The queue went home. At the real one, on Madona Dudu 23, nobody leaves without dessert.', 'Se duse coada. La Alin ăl adevărat, pe Madona Dudu 23, nu pleacă nimeni fără desert.')); }
  function good(x, y, k) { m.add(k); note(k > 1 ? 'PERFECT' : L('GOOD', 'BUN'), x, y, k > 1 ? 'y' : 'o'); m.beep(k > 1 ? [660, 880] : 560, .06); }
  // a biscuit or a roll, with new marks. They get closer together and it goes faster.
  function piece() { const w = Math.max(.13, .27 - served * .013); lo = .36 + Math.random() * .24; hi = lo + w; f = 0; v = .0088 * fast() * (served > 1 ? .75 + Math.random() * .6 : 1); state = 'ready'; wait = 0; held = false; }
  function begin() {
    phase = PLAN[order][at]; n = 0; held = false; if (!told.has(phase)) { told.add(phase); say(HOW[phase], 170); }
    if (phase === 'dunk' || phase === 'roll') { if (phase === 'dunk') layers.push({ k: 'bis', a: [] }); piece(); }
    if (phase === 'cream') { cols = new Uint8Array(tw); spill = 0; dir = at === 1 ? 1 : -1; tool = dir > 0 ? tx - 22 : tx + tw + 22; layers.push({ k: 'cream', cols }); }
    if (phase === 'dust') { cols = new Uint8Array(tw); puffs = []; left = 6; tool = mid; wait = 0; layers.push({ k: 'cocoa', cols }); }
    if (phase === 'salt') { puffs = []; const count = Math.min(7, 4 + (served >> 2)); belt = Array.from({ length: count }, (_, i) => ({ x: -16 - i * 34, s: 0 })); }
  }
  function next() {
    order = served === 2 ? 'brownie' : served === 4 ? 'roll' : served < 5 || Math.random() < .6 ? 'tiramisu' : Math.random() < .5 ? 'brownie' : 'roll';
    at = 0; bad = 0; layers = []; full = patience = 60 * (order === 'tiramisu' ? Math.max(23, 36 - served * .7) : 19); begin();
  }
  function done() { at++; if (at < PLAN[order].length) { begin(); return; } serve(); }
  function serve() {
    served++; const clean = !bad; if (clean) { streak++; m.add(5 * Math.min(4, streak)); lives = Math.min(LIVES, lives + 1); say(L('TOP MARKS  +', 'DE NOTA 10  +') + 5 * Math.min(4, streak), 80); m.beep([523, 659, 784, 1046], .08); } else { streak = 0; if (bad < 4) m.add(2); m.beep([440, 554], .08); }
    leave(true, clean); phase = 'gap'; wait = 14;
  }
  function leave(happy, clean) { leaving.push({ who: folk.shift(), x: 0, happy }); if (happy) note(clean ? L('WOW', 'CE BUN E') : L('THANKS', 'MERSI'), m.w - 66, T - 34, 'w'); folk.push(WHO[Math.random() * WHO.length | 0]); }
  // let go of a biscuit or a roll
  function release() {
    if (state !== 'in') return; const x = phase === 'dunk' ? bx + 12 : mid - 14, y = phase === 'dunk' ? pour - 44 : base - 46;
    if (f < .1) { state = 'ready'; return; } // that was only a touch
    state = 'fly'; wait = 0; const c = (lo + hi) / 2, near = Math.abs(f - c) / (hi - lo);
    if (f < lo) { bad++; streak = 0; note(phase === 'dunk' ? L('TOO DRY', 'PREA USCAT') : L('TOO LOOSE', 'PREA LARG'), x, y, 'r'); m.beep(210, .1); } else if (f > hi) { bad++; streak = 0; note(phase === 'dunk' ? L('SOGGY', 'PREA MOALE') : L('TOO TIGHT', 'PREA STRÂNS'), x, y, 'r'); m.beep(190, .1); } else good(x, y, near < .2 ? 2 : 1);
  }
  return {
    hold: true,
    start() { folk = ['bunica', 'student', 'gamer']; leaving = []; lives = LIVES; served = streak = shake = 0; notes = []; bits = []; banner = null; told = new Set(); phase = 'gap'; wait = 24; layers = []; order = 'tiramisu'; at = 0; patience = full = 1; },
    press(k) {
      if (m.ended || k !== 'fire' && k !== 'down') return;
      if ((phase === 'dunk' || phase === 'roll') && state === 'ready') { state = 'in'; held = true; m.keys.add('fire'); m.beep(phase === 'dunk' ? 300 : 240, .04, 'triangle'); }
      if (phase === 'dust' && left > 0) { left--; puffs.push({ x: tool, y: base - 58 }); m.beep(900, .02, 'triangle'); }
      if (phase === 'salt') { puffs.push({ x: m.w / 2, y: base - 50 }); m.beep(1100, .02, 'triangle'); }
    },
    auto() {
      const hold = (on) => { if (on) { if (!m.keys.has('fire')) { m.keys.add('fire'); this.press('fire'); } } else m.keys.delete('fire'); };
      if (phase === 'dunk' || phase === 'roll') { if (state === 'ready' && wait > 14) hold(true); else if (state === 'in' && f > (lo + hi) / 2 - v + (Math.random() - .5) * .16) hold(false); } else if (phase === 'cream') hold(tool > tx - 1 && tool < tx + tw + 1);
      else { m.keys.delete('fire'); if (phase === 'dust' && left > 0 && !puffs.length) { let bare = 0; for (let i = -9; i <= 9; i++) if (cols[Math.round(tool - tx) + i] === 0) bare++; if (bare > (left > 3 ? 15 : 5)) this.press('fire'); } if (phase === 'salt') { const sp = .75 * fast(); for (const b of belt) if (!b.s && !b.aim && Math.abs(b.x + sp * 17 - m.w / 2) < 3) { b.aim = true; this.press('fire'); } } }
    },
    step() {
      notes = notes.filter((q) => --q[3] > 0); if (banner && --banner.t <= 0) banner = null; if (shake) shake--;
      for (const b of bits) { b[0] += b[2]; b[1] += b[3]; b[3] += .16; b[5]--; } bits = bits.filter((b) => b[5] > 0); for (const q of leaving) q.x += 1.1; leaving = leaving.filter((q) => q.x < 60);
      if (m.ended) return; wait++; const on = m.keys.has('fire') || m.keys.has('down');
      if (phase === 'gap') { if (wait > 80) next(); return; }
      if (--patience <= 0) { hurt(L('LEFT', 'PLECĂ'), m.w - 60, T - 30); if (!m.ended) { leave(false); served++; phase = 'gap'; wait = 40; } return; }
      if (phase === 'dunk' || phase === 'roll') {
        if (state === 'in') {
          f += v * (1 + f * .7); if (m.t % 9 === 0) m.beep(180 + f * 260, .02, 'sine');
          if (f > Math.min(1, hi + .15)) { state = 'fell'; wait = 0; hurt(phase === 'dunk' ? L('PLOP', 'PLEOSC') : L('IT TORE', 'SE RUPSE'), phase === 'dunk' ? bx - 6 : mid - 10, pour - 30); spray(phase === 'dunk' ? bx : mid, pour, phase === 'dunk' ? COFFEE : DRY, 14); } else if (!on) release();
        } else if (state === 'fly' && wait > 15) { if (phase === 'dunk') layers.at(-1).a.push(f); if (++n >= 3) done(); else piece(); } else if (state === 'fell' && wait > 26) piece();
      } else if (phase === 'cream') {
        const go = .78 * fast() * (tall ? .9 : 1); tool += go * dir; if (on) { if (tool >= tx - 1 && tool <= tx + tw + 1) { for (let i = -3; i <= 3; i++) { const c = Math.round(tool - tx) + i; if (c >= 0 && c < tw) cols[c] = Math.min(7, cols[c] + 2); } if (m.t % 7 === 0) m.beep(420, .015, 'sine'); } else if (tool > tx - 16 && tool < tx + tw + 16) { spill++; if (spill % 4 === 0) bits.push([tool, base - 30, 0, 1, CREAM, 22]); } }
        if (dir > 0 ? tool > tx + tw + 22 : tool < tx - 22) { const c = cols.filter(Boolean).length / tw; if (c > .92 && spill < 9) good(mid - 14, base - 56, 3); else if (c > .7) { m.add(1); if (c < .85 || spill > 20) { bad++; note(spill > 20 ? L('ON THE TABLE', 'PE MASĂ') : L('GAPS', 'CU GOLURI'), mid - 18, base - 56, 'r'); } else note(L('GOOD', 'BUN'), mid - 8, base - 56); } else { bad++; streak = 0; note(L('WHERE IS THE CREAM', 'UNDE E CREMA'), mid - 28, base - 56, 'r'); m.beep(190, .1); } done(); }
      } else if (phase === 'dust') {
        tool = mid + Math.sin(wait * .03 * fast()) * (tw / 2 - 3);
        for (const p of puffs) { p.y += 2.6; if (p.y > base - 38) { p.gone = true; for (let i = -9; i <= 9; i++) { const c = Math.round(p.x - tx) + i; if (c >= 0 && c < tw) cols[c] = 1; } spray(p.x, base - 38, COCOA, 5); } } puffs = puffs.filter((p) => !p.gone);
        const c = cols.filter(Boolean).length / tw; if (c > .93 || left <= 0 && !puffs.length) { if (c > .93) good(mid - 14, base - 60, 3); else { m.add(1); if (c < .75) { bad++; streak = 0; } note(c < .75 ? L('PATCHY', 'CU PETE') : L('GOOD', 'BUN'), mid - 12, base - 60, c < .75 ? 'r' : 'o'); } done(); }
      } else if (phase === 'salt') {
        for (const b of belt) b.x += .75 * fast();
        for (const p of puffs) { p.y += 1.9; if (p.y > base - 18) { p.gone = true; const b = belt.find((q) => Math.abs(q.x - p.x) < 12); if (b) { if (++b.s === 1) { m.add(); note('+1', p.x - 3, base - 34, 'y'); m.beep([700, 880], .04); } else { bad++; streak = 0; note(L('TOO SALTY', 'PREA SĂRAT'), p.x - 16, base - 34, 'r'); m.beep(190, .1); } } spray(p.x, base - 18, 'o', 4); } } puffs = puffs.filter((p) => !p.gone);
        for (const b of belt) if (!b.out && b.x > m.w / 2 + 14 && !b.s) { b.out = true; bad++; streak = 0; note(L('NO SALT', 'FĂRĂ SARE'), b.x - 10, base - 34, 'r'); }
        if (belt.at(-1).x > m.w + 14) done();
      }
    },
    draw() {
      const sx = shake ? (shake % 4 < 2 ? 1 : -1) : 0;
      // the shop
      m.rect(0, 0, m.w, T, '#7f2f45'); for (let x = 0; x < m.w; x += 8) m.rect(x, 11, 1, T, '#8b374e'); const sh = tall ? 26 : 23; m.rect(tall ? 30 : 40, sh, tall ? 44 : 78, 2, 'u'); for (let i = 0; i < (tall ? 3 : 5); i++) { const x = (tall ? 32 : 43) + i * 15; m.rect(x + 1, sh - 2, 10, 2, 'o'); if (i % 3 === 0) { m.rect(x + 2, sh - 7, 8, 5, CREAM); m.rect(x + 2, sh - 7, 8, 1, COCOA); m.rect(x + 2, sh - 4, 8, 1, WET); } else if (i % 3 === 1) { m.rect(x + 3, sh - 6, 7, 4, COFFEE); m.rect(x + 4, sh - 7, 1, 1, 'o'); m.rect(x + 7, sh - 7, 1, 1, 'o'); } else { m.rect(x + 3, sh - 7, 6, 5, '#c98a4b'); m.rect(x + 5, sh - 5, 2, 1, COFFEE); m.rect(x + 4, sh - 7, 4, 1, 'o'); } }
      m.put(SPRITE.alin, 14 + (held ? 1 : 0), T - 22 + (phase !== 'gap' && (m.t >> 4) % 2)); m.rect(0, T - 9, tall ? 74 : 122, 9, 'u'); m.rect(0, T - 9, tall ? 74 : 122, 2, CREAM);
      const qx = tall ? 80 : 130; folk.forEach((w, i) => m.put(SPRITE[w], qx + i * (tall ? 20 : 24), T - 17 + (i === 0 && patience < 420 && phase !== 'gap' ? (m.t >> 2) % 2 : 0), true)); for (const q of leaving) { m.put(SPRITE[q.who], qx + q.x * 1.3, T - 17 - (q.happy && (m.t >> 2) % 2 ? 1 : 0)); if (q.happy) { m.rect(qx + q.x * 1.3 + 10, T - 9, 6, 4, CREAM); m.rect(qx + q.x * 1.3 + 10, T - 9, 6, 1, COCOA); } }
      if (phase !== 'gap') { const w = 16, p = Math.ceil(w * patience / full); m.rect(qx - 3, T - 23, w + 2, 4, 'k'); m.rect(qx - 2, T - 22, p, 2, p > 8 ? 'l' : p > 4 ? 'y' : 'r'); }
      // the worktop, close up
      m.rect(0, T, m.w, m.h - T, '#c48f55'); for (let y = T + 7; y < m.h; y += 13) m.rect(0, y, m.w, 1, '#b17f48'); for (let x = 9; x < m.w; x += 37) for (let y = T; y < m.h; y += 26) m.rect(x + (y % 4) * 6, y, 1, 7, '#b17f48'); m.rect(0, T, m.w, 2, '#e0b57c');
      if (order === 'tiramisu' && phase !== 'gap' || phase === 'gap' && layers.length) {
        // the coffee
        m.rect(bx - 19, base + 3, 38, 3, '#a8763f'); m.rect(bx - 18, pour - 2, 36, 15, 'o'); m.rect(bx - 15, pour + 13, 30, 4, 'o'); m.rect(bx - 10, pour + 17, 20, 3, 'a'); m.rect(bx + 18, pour + 1, 4, 2, 'o'); m.rect(bx + 21, pour + 2, 2, 7, 'o'); m.rect(bx + 18, pour + 8, 4, 2, 'o'); m.rect(bx - 16, pour, 32, 3, COFFEE); m.rect(bx - 12 + (m.t >> 4) % 4, pour, 6, 1, '#8a5238'); m.rect(bx - 17, pour + 5, 34, 1, 's');
        // the tray, cut through so you can see the layers
        m.rect(tx - 4, base + 3, tw + 8, 2, '#a8763f'); let y = base; const slide = phase === 'gap' ? Math.max(0, wait - 56) * 7 : 0;
        for (const l of layers) {
          if (l.k === 'bis') { y -= 10; l.a.forEach((q, i) => { const x = tx + i * slot + slide; m.rect(x + 1, y, slot - 2, 10, WET); m.rect(x + 2, y - 1 + 1, slot - 4, 1, q < .36 ? DRY : '#9a5a3c'); for (let k = 4; k < slot - 4; k += 6) m.rect(x + k, y + 4, 3, 2, q < .36 ? DRY : COFFEE); }); }
          if (l.k === 'cream') { y -= 7; l.cols.forEach((h, i) => { if (h) m.rect(tx + i + slide, y + 7 - h, 1, h, CREAM); }); for (let i = 3; i < tw - 6; i += 9) if (l.cols[i] > 5) m.rect(tx + i + slide, y + 2, 3, 1, 'o'); }
          if (l.k === 'cocoa') { y -= 2; l.cols.forEach((h, i) => { if (h) m.rect(tx + i + slide, y + (i % 3 ? 0 : 1), 1, i % 3 ? 2 : 1, COCOA); }); }
        }
        m.rect(tx - 3 + slide, base - 37, 2, 39, 's'); m.rect(tx + tw + 1 + slide, base - 37, 2, 39, 's'); m.rect(tx - 3 + slide, base, tw + 6, 2, 's'); m.rect(tx - 5 + slide, base - 37, 5, 1, 'w'); m.rect(tx + tw + slide, base - 37, 5, 1, 'w');
      }
      if (phase === 'dunk') {
        const inside = state === 'in' ? 12 : 0, top = pour - 4 - BH + inside; let X = bx - 5, Y = top;
        if (state === 'fly') { const k = Math.min(1, wait / 15), ty = base - 12 - (at === 2 ? 17 : 0); X += (tx + n * slot + slot / 2 - 5 - X) * k; Y += (ty - BH + 10 - Y) * k - Math.sin(k * Math.PI) * 16; }
        if (state !== 'fell') {
          const wet = Math.round(BH * Math.min(1, f)); m.rect(X, Y + 1, 11, BH - 2, DRY); m.rect(X + 1, Y, 9, BH, DRY); m.rect(X + 1, Y + 1, 2, BH - 3, 'w'); m.rect(X, Y + BH - wet, 11, Math.max(0, wet - 1), WET); m.rect(X + 1, Y + BH - wet, 9, wet, WET); for (let k = 4; k < BH - 3; k += 5) m.rect(X + 4, Y + k, 4, 2, k > BH - wet ? COFFEE : '#c99a5b'); if (f > 0) m.rect(X, Y + BH - wet, 11, 1, '#9a5a3c');
          if (state !== 'fly') { const a = Math.round(BH * lo), b = Math.round(BH * hi), c = state === 'in' && f >= lo && f <= hi ? 'l' : 'y'; for (const [x, d] of [[X - 7, 1], [X + 12, -1]]) { m.rect(x, Y + BH - b, 5, 1, 'k'); m.rect(x, Y + BH - a, 5, 1, 'k'); m.rect(d > 0 ? x : x + 3, Y + BH - b, 2, b - a + 1, 'k'); m.rect(d > 0 ? x + 2 : x, Y + BH - b + 1, 3, b - a - 1, c); } m.rect(X + 1, Y - 5, 9, 6, 'c'); m.rect(X + 1, Y - 1, 2, 4, 'c'); m.rect(X + 8, Y - 1, 2, 4, 'c'); m.rect(X, Y - 12, 11, 7, 'o'); }
          if (state === 'in') { m.rect(X - 1, pour, 13, 13, 'o'); m.rect(bx - 16, pour, 32, 3, COFFEE); m.rect(X - 2 - (m.t >> 3) % 3, pour, 3, 1, 'o'); m.rect(X + 11 + (m.t >> 3) % 3, pour, 3, 1, 'o'); m.rect(bx - 17, pour + 5, 34, 1, 's'); }
        }
      }
      if (phase === 'cream') { const y = base - 58, x = Math.round(tool), on = m.keys.has('fire') || m.keys.has('down'); m.rect(x - 7, y, 14, 8, 'p'); m.rect(x - 5, y + 8, 10, 5, 'p'); m.rect(x - 3, y + 13, 6, 3, 'p'); m.rect(x - 7, y, 3, 8, 'o'); m.rect(x - 2, y + 16, 4, 3, 'a'); m.rect(x - 4, y - 4, 8, 4, 'c'); m.rect(x - 5, y - 10, 10, 6, 'o'); if (on) m.rect(x - 1, y + 19, 3, base - (at === 1 ? 11 : 28) - y - 19, CREAM); }
      if (phase === 'dust') { const x = Math.round(tool), y = base - 60; m.rect(x - 9, y, 18, 6, 'a'); m.rect(x - 9, y, 18, 1, 'o'); m.rect(x - 8, y + 1, 16, 2, COCOA); for (let i = -7; i < 8; i += 3) m.rect(x + i, y + 5, 1, 2, 't'); m.rect(x + 9, y + 1, 9, 2, 'u'); m.rect(x + 15, y - 1, 6, 6, 'c'); for (const p of puffs) for (let i = 0; i < 9; i++) m.rect(p.x - 9 + i * 2, p.y + (i * 5) % 7, 1, 1, COCOA); for (let i = 0; i < left; i++) m.rect(tx + i * 5, base - 44, 3, 3, COCOA); }
      if (phase === 'salt') {
        m.rect(0, base - 6, m.w, 9, 't'); m.rect(0, base - 6, m.w, 1, 'a'); for (let x = -12 + (m.t >> 1) % 12; x < m.w; x += 12) m.rect(x, base - 4, 6, 1, 'k'); for (const b of belt) { const x = Math.round(b.x) - 11; m.rect(x, base - 17, 22, 11, COFFEE); m.rect(x, base - 17, 22, 2, '#7c4530'); m.rect(x + 3, base - 12, 3, 1, COCOA); m.rect(x + 12, base - 10, 4, 1, COCOA); if (b.s) for (let i = 0; i < 6 * Math.min(2, b.s); i++) m.rect(x + 2 + (i * 7) % 19, base - 18 + (i % 2), 1, 1, 'o'); }
        const h = m.w / 2, y = base - 62; m.rect(h - 6, y, 12, 7, 'o'); m.rect(h - 5, y + 7, 10, 5, 'c'); m.rect(h - 3, y + 12, 2, 3, 'c'); m.rect(h + 1, y + 12, 2, 3, 'c'); m.rect(h - 1, y + 13, 2, 2, 'o'); for (let q = y + 18; q < base - 20; q += 6) m.rect(h, q, 1, 2, '#e0b57c'); for (const p of puffs) for (let i = 0; i < 6; i++) m.rect(p.x - 3 + (i * 3) % 7, p.y + (i * 5) % 7, 1, 1, 'o');
      }
      if (phase === 'roll') {
        const cy = base - 22, R = 20, r = state === 'fell' ? 0 : 4 + Math.round((R - 2) * Math.min(1, f)), cx = Math.round(mid - 22 * (tall ? .6 : 1)), ring = (q, c) => { for (let a = 0; a < 44; a++) m.rect(cx + Math.cos(a / 7) * q, cy + Math.sin(a / 7) * q, 1, 1, c); }, disc = (q, c) => { for (let y = -q; y <= q; y++) { const w = Math.floor(Math.sqrt(q * q - y * y)); m.rect(cx - w, cy + y, w * 2 + 1, 1, c); } }, a = 4 + (R - 2) * lo, b = 4 + (R - 2) * hi;
        const strip = Math.round((1 - Math.min(1, f)) * (m.w - cx - 12)); m.rect(cx, base - 2, strip + 8, 4, '#c98a4b'); m.rect(cx, base - 2, strip + 8, 1, COFFEE);
        for (let q = Math.round(a); q <= b; q++) ring(q, state === 'in' && f >= lo && f <= hi ? 'l' : q % 2 ? 'y' : '#e0b57c'); if (r) { disc(r, '#c98a4b'); for (let q = 1; q < r * 7; q++) { const t = q / 7 * 2 + m.t * (state === 'in' ? .14 : 0), d = q / 7; if (d < r - 1) m.rect(cx + Math.cos(t * 1.6) * d, cy + Math.sin(t * 1.6) * d, 1, 1, COFFEE); } ring(r, COCOA); if (state === 'fly') m.rect(cx - r + 3, cy - r + 1, r * 2 - 5, 2, 'o'); }
        for (let i = 0; i < 3; i++) { m.rect(8 + i * 12, base - 6, 9, 9, i < n ? '#c98a4b' : '#a8763f'); if (i < n) { m.rect(10 + i * 12, base - 4, 5, 5, COFFEE); m.rect(12 + i * 12, base - 3, 2, 2, '#c98a4b'); } }
      }
      for (const b of bits) m.rect(b[0], b[1], 2, 2, b[4]);
      // what's on the bill
      m.rect(0, 0, m.w, 11, COCOA); m.text('TIRAMISARIE', 4, 3, 'w'); for (let i = 0; i < LIVES; i++) { const x = m.w - 9 - i * 9 + sx, on = i < lives; m.rect(x, 3, 7, 6, on ? CREAM : '#6b3b32'); if (on) { m.rect(x, 3, 7, 1, COFFEE); m.rect(x, 6, 7, 1, WET); } } if (streak > 1) m.text('X' + Math.min(4, streak + 1), 54, 3, 'y');
      if (phase !== 'gap' && !banner) { const s = NAME[order], w = s.length * 4 + 5; m.rect((m.w - w) / 2, T + 3, w, 9, 'k'); m.centre(s, T + 5, 'w'); }
      if (banner) { const w = banner.s.length * 4 + 9; m.rect((m.w - w) / 2, T + 2, w, 13, 'k'); m.rect((m.w - w) / 2, T + 2, w, 1, 'y'); m.centre(banner.s, T + 6, 'y'); }
      for (const [s, x, y, q, c] of notes) { const w = s.length * 4, X = Math.max(3, Math.min(m.w - w - 3, x)), Y = y > T ? Math.max(T + 20, y - (46 - q) / 6) : y - (46 - q) / 6; m.rect(X - 2, Y - 3, w + 3, 11, 'k'); m.text(s, X, Y, c === 'r' ? 'p' : c); }
    },
  };
}
