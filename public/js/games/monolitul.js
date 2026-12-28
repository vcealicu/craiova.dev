import { L } from '../site.js';
import { width } from '../font.js';
// Bricks. The wall is a system somebody wrote in 2009 and everybody's afraid of. It has a heart, and
// when that goes everything else comes down with it, so nobody has to chase the last module.
export const size = (tall) => (tall ? [144, 190] : [208, 150]);
const PARTS = ['AUTH', 'XML', 'SOAP', 'PHP', 'MAIL', 'PDF', 'SMS', 'CSV', 'LDAP', 'FTP', 'PERL', 'BASH', 'ERP', 'CRM', 'TEMP', 'V2', 'NEW', 'ANAF'], ROW = 'myrspwbv', BW = 17, BH = 9;
const GOOD = { SPLIT: 'l', SCALE: 'y', TEST: 's', LINT: 'p', CAFEA: 'u' };
const WALLS = [ // what stands where. h is 0 to 1 across, j is the row
  () => true, (h, j) => Math.abs(h - .5) < .16 + j * .07, (h, j) => h < .3 || h > .7 || j < 3, (h, j, i) => (i + j) % 2 === 0 || j < 2, (h, j) => j !== 3 && j !== 5, (h, j) => Math.abs(h - .5) > .1 * (j - 2),
];
const GRUMBLE = L(['I HAVE NO TESTS', "DON'T TOUCH THAT", 'WHO REMEMBERS WHY?', 'IT WORKS ON MY SERVER', 'THE AUTHOR LEFT IN 2014'], ['EU N-AM TESTE', 'NU UMBLA ACOLO', 'CINE MAI ȘTIE DE CE?', 'LA MINE MERGE', 'AUTORUL PLECĂ ÎN 2014']);
export function make(m) {
  const cols = Math.floor(m.w / BW), left = Math.floor((m.w - cols * BW) / 2), floor = m.h - 13, R = m.rect.bind(m), any = (a) => a[Math.random() * a.length | 0];
  let wall, core, balls, px, vx, wide, lives, level, drops, dust, held, off, sink, combo, push, blaze, net, lint, slow, numb, shots, notes, big, shake, mode, t, says;
  const speed = () => (2.15 + Math.min(1.1, level * .16)) * (slow ? .68 : 1) * (blaze ? 1.35 : 1), top = (q) => 15 + q.j * BH + off, note = (s, x, y, c = 'y') => notes.push({ s, x, y, c, t: 40 }), say = (s, c = 'y', n = 100) => { big = { s, c, n }; };
  function build() {
    wall = []; off = -40; sink = 0; const rows = Math.min(9, 6 + (level >> 1)), c = (cols >> 1) - 1, plan = WALLS[level % WALLS.length];
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { if ((i === c || i === c + 1) && (j === 2 || j === 3)) continue; const by = Math.abs(i - c - .5) < 2 && j > 0 && j < 5; if (!by && !plan(i / (cols - 1), j, i)) continue; const p = Math.random(); wall.push({ i, j, w: 1, k: p < .1 ? 'jar' : p < .15 + Math.min(.05, level * .01) ? 'cron' : p < .24 + level * .02 ? 'old' : '', hp: 1, s: any(PARTS), c: ROW[j % 8], n: 300 + Math.random() * 300 | 0 }); }
    for (const q of wall) if (q.k === 'old') { q.hp = 2; q.s = 'OLD'; } else if (q.k === 'jar') q.s = 'JAR'; else if (q.k === 'cron') q.s = 'CRON';
    core = { i: c, j: 2, w: 2, k: 'core', hp: 6 + level * 2, full: 6 + level * 2, n: 260, hurt: 0 }; wall.push(core); mode = 'in'; t = 0; says = { s: any(GRUMBLE), n: 150 };
  }
  const serve = () => { balls = [{ x: px, y: floor - 4, vx: .5 * (Math.random() < .5 ? -1 : 1), vy: -1 }]; held = 46; combo = 0; };
  const bits = (x, y, c, n = 7) => { for (let q = 0; q < n && dust.length < 220; q++) dust.push({ x, y, vx: (Math.random() - .5) * 2.6, vy: -Math.random() * 1.8, t: 26, c }); };
  function points(q) { combo++; const x = Math.min(5, 1 + (combo >> 2)); m.add(x); if (combo > 3 && combo % 4 === 0) note('X' + x, q.i * BW + left + 8, top(q)); push = Math.min(100, push + (blaze ? 0 : 3.2)); return x; }
  function smash(q, chain = 0) { // one module gone, and whatever that sets off
    const at = wall.indexOf(q); if (at < 0) return; const x = left + q.i * BW + 8, y = top(q) + 4; wall.splice(at, 1); points(q); bits(x, y, q.k === 'jar' ? '#e8762c' : q.c); m.beep(Math.min(1500, 380 + combo * 38), .045);
    if (q.k === 'jar') { shake = 9; m.beep([140, 80], .08, 'sawtooth'); dust.push({ x, y, t: 14, ring: 1 }); for (const o of [...wall]) if (Math.abs(o.i + (o.w - 1) / 2 - q.i) <= 1.5 && Math.abs(o.j + (o.w - 1) / 2 - q.j) <= 1.5) o.soon = Math.min(o.soon || 99, 7); }
    else if (Math.random() < .17 && !chain) drops.push({ x, y, k: any(Object.keys(GOOD)) });
  }
  function hit(q, n = 1) { if (mode !== 'play') return; if (q.k === 'core') { q.hp -= n; q.hurt = 14; push = Math.min(100, push + 2); bits(left + (q.i + 1) * BW, top(q) + 9, 'r', 4); m.beep([240, 180], .05, 'square'); if (q.hp <= 0) fall(); else if (q.hp === Math.ceil(q.full / 2)) says = { s: any(GRUMBLE), n: 130 }; return; } q.hp -= n; if (q.hp <= 0) smash(q); else { m.beep(210, .05); bits(left + q.i * BW + 8, top(q) + 4, 'a', 3); } }
  function fall() { // the whole thing, at once
    mode = 'fall'; t = 0; shake = 24; const n = wall.length - 1; for (const q of wall) { q.vy = -Math.random() * 1.4; q.vx = (Math.random() - .5) * 1.2; q.dx = q.dy = 0; q.wait = q.k === 'core' ? 0 : Math.hypot(q.i - core.i, q.j - core.j) * 3 | 0; } m.add(20 + level * 10 + n); drops = []; shots = []; says = null; say(`V${level + 1}.0 ${L('REWRITTEN', 'RESCRIS')} +${20 + level * 10 + n}`, 'l', 130); m.beep([262, 330, 392, 523, 659, 784], .08); push = Math.min(100, push + 20);
  }
  function ouch() { lives--; m.beep([200, 140]); wide = blaze = 0; combo = 0; if (lives <= 0) { m.over(L(`${wall.length} modules still standing. It'll outlive us all.`, `Mai stau în picioare ${wall.length} module. O să ne îngroape pe toți.`)); return; } serve(); }
  function force() { if (push < 100 || mode !== 'play' || m.ended) return; push = 0; blaze = 230; held = 0; shake = 8; say('GIT PUSH -F', 'r', 60); m.beep([196, 262, 392, 523], .06, 'sawtooth'); }
  return {
    drag: true,
    start() { px = m.w / 2; vx = wide = level = combo = push = blaze = net = lint = slow = numb = shake = 0; lives = 3; drops = []; dust = []; shots = []; notes = []; big = null; if (m.demo) { level = 1; push = 60; } build(); serve(); },
    press(k) { if (k === 'fire' || k === 'up') force(); },
    auto() { // under the lowest ball, a bit off, and away from the bugs
      const b = balls.reduce((a, c) => (c.vy > 0 && c.y > (a.vy > 0 ? a.y : 0) ? c : a), balls[0]); if (!b) return; let x = b.x + Math.sin(m.t / 31) * 10 + (core ? (left + (core.i + 1) * BW - b.x) * -.06 : 0); const bug = drops.find((d) => d.k === 'BUG' && d.y > floor - 34 && Math.abs(d.x - x) < 24); if (bug && b.y < floor - 45) x = bug.x + (bug.x > m.w / 2 ? -34 : 34); else if (b.vy < 0) { const d = drops.find((d) => d.k !== 'BUG' && d.y > floor - 50); if (d) x = d.x; } m.mx = x; if (push >= 100 && m.t % 50 === 0) force();
    },
    step() {
      t++; dust = dust.filter((d) => { if (!d.ring) { d.x += d.vx; d.y += d.vy; d.vy += .08; } return --d.t > 0; }); notes = notes.filter((n) => { n.y -= .3; return --n.t > 0; }); if (big && --big.n <= 0) big = null; if (shake) shake--; if (says && --says.n <= 0) says = null; if (m.ended) return;
      const w = wide > 0 ? 46 : 30, was = px; if (wide) wide--; if (blaze) blaze--; if (slow) slow--; if (lint) lint--; if (numb) numb--;
      const k = (m.keys.has('right') ? 1 : 0) - (m.keys.has('left') ? 1 : 0), max = numb ? 1.1 : 6; if (k) { px += k * Math.min(max, 3.1); m.mx = null; } else if (m.mx !== null) px += Math.max(-max, Math.min(max, m.mx - px)); px = Math.max(w / 2, Math.min(m.w - w / 2, px)); vx = px - was;
      if (mode === 'in') { off = Math.min(0, off + 1.1); if (off === 0) { mode = 'play'; t = 0; } }
      if (mode === 'fall') { for (const q of wall) if (--q.wait < 0) { q.dx += q.vx; q.dy += q.vy; q.vy += .11; if (q.wait === -1 && !q.done) { q.done = true; bits(left + q.i * BW + 8, top(q) + 4, 'l', 4); if (q.i % 2) m.beep(300 + q.j * 60, .03); } } if (t > 125) { level++; build(); serve(); } for (const b of balls) { b.y += (floor - 4 - b.y) * .05; b.x += (px - b.x) * .08; } return; }
      if (held > 0) { held--; for (const b of balls) { b.x = px; b.y = floor - 4; } }
      if (mode !== 'play') return;
      // the wall settles towards you, because nobody ever deletes anything
      if (++sink > Math.max(430, 900 - level * 70)) { sink = 0; off += 4; shake = 5; m.beep(90, .08, 'triangle'); } if (wall.some((q) => top(q) + BH * q.w > floor - 24)) { off -= 27; say(L('IT REACHED PRODUCTION', 'AJUNSE ÎN PRODUCȚIE'), 'p', 100); ouch(); if (m.ended) return; }
      for (const q of [...wall]) { if (q.hurt) q.hurt--; if (q.soon && --q.soon <= 0) { q.soon = 0; if (q.k === 'core') hit(q, 2); else { q.hp = 0; smash(q, 1); } if (mode !== 'play') return; } if (q.k === 'cron' && --q.n <= 0) { q.n = Math.max(260, 520 - level * 30); const free = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1]].map(([a, b]) => [q.i + a, q.j + b]).filter(([i, j]) => i >= 0 && i < cols && j >= 0 && j < 9 && !wall.some((o) => i >= o.i && i < o.i + o.w && j >= o.j && j < o.j + o.w) && !balls.some((b) => Math.abs(b.x - left - i * BW - 8) < 13 && Math.abs(b.y - 19 - j * BH - off) < 9)); if (free.length) { const [i, j] = any(free); wall.push({ i, j, w: 1, k: '', hp: 1, s: any(PARTS), c: ROW[j % 8], born: 20 }); m.beep([330, 294], .04, 'triangle'); } } if (q.born) q.born--; }
      if (--core.n <= 0) { core.n = Math.max(95, (core.hp < core.full / 2 ? 150 : 230) - level * 12); drops.push({ x: left + (core.i + .4 + Math.random() * 1.2) * BW, y: top(core) + 18, k: 'BUG', vx: (Math.random() - .5) * .7 }); }
      if (lint && m.t % 13 === 0) { for (const s of [-1, 1]) shots.push({ x: px + s * (w / 2 - 3), y: floor - 3 }); } for (const s of shots) { s.y -= 4.2; const q = at(s.x, s.y); if (q) { s.y = -9; hit(q); if (mode !== 'play') return; } } shots = shots.filter((s) => s.y > 11);
      if (!held) for (const b of balls) {
        const n = Math.hypot(b.vx, b.vy) || 1; b.vx /= n; b.vy /= n; if (Math.abs(b.vy) < .28) b.vy = (b.vy < 0 ? -1 : 1) * .28; const v = speed() / 3;
        for (let i = 0; i < 3; i++) {
          const ox = b.x, oy = b.y; b.x += b.vx * v; b.y += b.vy * v; if (b.x < 2 || b.x > m.w - 2) { b.vx *= -1; b.x = ox; } if (b.y < 13) { b.vy = Math.abs(b.vy); b.y = 13; }
          const q = at(b.x, b.y); if (q) { if (blaze && q.k !== 'core') hit(q, 9); else { const x = left + q.i * BW, side = ox <= x || ox >= x + BW * q.w; if (side) b.vx *= -1; else b.vy *= -1; b.x = ox; b.y = oy; hit(q, blaze ? 2 : 1); } if (mode !== 'play') return; }
          const bug = drops.find((d) => d.k === 'BUG' && Math.abs(d.x - b.x) < 6 && Math.abs(d.y - b.y) < 6); if (bug) { bug.got = true; m.add(2); note('+2', bug.x, bug.y, 'l'); bits(bug.x, bug.y, 'r', 5); m.beep([700, 900], .03); b.vy *= -1; }
        }
        if (b.vy > 0 && b.y > floor - 3 && b.y < floor + 5 && Math.abs(b.x - px) < w / 2 + 3) { const f = (b.x - px) / (w / 2); b.vx = f * 1.1 + Math.max(-.5, Math.min(.5, vx * .1)); b.vy = -Math.sqrt(Math.max(.25, 1.35 - b.vx * b.vx)); b.y = floor - 3; if (balls.length < 2 || combo < 4) combo = 0; else combo = combo >> 1; m.beep(300, .04); }
        else if (b.vy > 0 && net && b.y > floor + 7) { net--; b.vy *= -1; b.y = floor + 5; m.beep([500, 380], .05); note(L('THE TESTS CAUGHT IT', 'O PRINSERĂ TESTELE'), b.x, floor - 8, 's'); }
      }
      balls = balls.filter((b) => b.y < m.h + 4);
      for (const d of drops) { d.y += d.k === 'BUG' ? 1.05 + level * .05 : .75; d.x += d.vx || 0; if (d.x < 5 || d.x > m.w - 5) d.vx *= -1; if (d.y > floor - 5 && d.y < floor + 6 && Math.abs(d.x - px) < w / 2 + (d.k === 'BUG' ? 2 : 9)) { d.got = true; take(d.k, d); } }
      drops = drops.filter((d) => !d.got && d.y < m.h); if (!balls.length) ouch();
    },
    draw() {
      const sx = shake ? Math.round(Math.sin(shake * 1.1) * Math.min(2, shake / 5)) : 0; R(0, 0, m.w, m.h, 'n'); for (let y = 0; y < m.h; y += 8) for (let x = (y / 8 % 2) * 8; x < m.w; x += 16) R(x, y, 8, 8, '#181f55');
      for (const q of wall) {
        const x = Math.round(left + q.i * BW + (q.dx || 0) + sx), y = Math.round(top(q) + (q.dy || 0)); if (y < -20 || y > m.h) continue; if (q.k === 'core') { heart(x, y, q); continue; }
        if (mode === 'fall' && q.wait < 0) { R(x, y, 16, 8, 'l'); R(x, y + 7, 16, 1, 'g'); m.text('GO', x + 5, y + 1, 'k'); continue; } if (q.born > 10) { R(x + 4, y + 2, 8, 4, 'a'); continue; }
        const c = q.k === 'jar' ? '#e8762c' : q.k === 'old' ? (q.hp > 1 ? 'a' : '#7d86ad') : q.k === 'cron' ? 'g' : q.c; R(x, y, 16, 8, q.soon ? 'o' : c); R(x, y + 7, 16, 1, 'k'); if (q.k === 'jar') { R(x, y, 2, 7, 'y'); R(x + 14, y, 2, 7, 'y'); } if (q.k === 'cron') R(x, y + 6, Math.max(0, Math.round(16 * (1 - q.n / 520))), 1, 'y'); if (q.k === 'old' && q.hp < 2) { R(x + 1, y, 1, 3, 'n'); R(x + 2, y + 3, 1, 2, 'n'); R(x + 14, y + 2, 1, 5, 'n'); R(x + 15, y, 1, 2, 'n'); }
        m.text(q.s, x + Math.round((16 - width(q.s)) / 2), y + 1, q.k === 'cron' ? 'o' : 'ywspl'.includes(c) || q.k ? 'k' : 'o');
      }
      for (const d of dust) if (d.ring) { const r = (14 - d.t) * 2 + 4; for (let i = 0; i < 16; i++) R(d.x + Math.cos(i / 8 * Math.PI) * r, d.y + Math.sin(i / 8 * Math.PI) * r * .7, 2, 2, i % 2 ? 'y' : '#e8762c'); } else R(d.x, d.y, 2, 2, d.c);
      for (const d of drops) { const x = Math.round(d.x), y = Math.round(d.y), q = (m.t >> 3) % 2; if (d.k === 'BUG') { R(x - 4, y - 3, 8, 7, 'k'); R(x - 3, y - 2, 6, 5, 'r'); R(x, y - 2, 1, 5, 'k'); R(x - 6 + q, y - 2, 2, 1, 'r'); R(x + 4 - q, y - 1, 2, 1, 'r'); R(x - 6 + q, y + 2, 2, 1, 'r'); R(x + 4 - q, y + 1, 2, 1, 'r'); continue; } const w = width(d.k) + 4; R(x - w / 2 - 1, y - 2, w + 2, 9, 'k'); R(x - w / 2, y - 1, w, 7, GOOD[d.k]); m.text(d.k, x - w / 2 + 2, y, d.k === 'CAFEA' ? 'o' : 'k'); }
      for (const s of shots) R(s.x, s.y, 1, 5, 'p');
      const w = wide > 0 ? 46 : 30, P = Math.round(px - w / 2), hot = push >= 100; if (net) for (let x = 0; x < m.w; x += 4) R(x, floor + 8, 2, 1, 's'); R(P, floor, w, 4, numb ? 'v' : 'u'); R(P, floor, w, 1, numb ? 'p' : '#a8684a'); R(P, floor, 4, 4, hot ? 'r' : 'y'); R(P + w - 4, floor, 4, 4, hot ? 'r' : 'y'); if (lint) for (const s of [2, w - 4]) R(P + s, floor - 3, 2, 3, 'p');
      for (const b of balls) { if (blaze) for (let i = 1; i < 5; i++) R(b.x - b.vx * i * 4 - 2, b.y - b.vy * i * 4 - 2, 5 - (i >> 1), 5 - (i >> 1), ['y', '#e8762c', 'r', 'm'][i - 1]); R(b.x - 2, b.y - 1, 4, 3, blaze ? 'y' : 'o'); R(b.x - 1, b.y - 2, 2, 5, blaze ? 'y' : 'o'); }
      for (const n of notes) { const w = width(n.s), X = Math.max(2, Math.min(m.w - w - 3, n.x - w / 2)); R(X - 2, n.y - 2, w + 4, 9, 'k'); m.text(n.s, X, n.y, n.c); }
      if (says && mode === 'play' && core) { const w = width(says.s) + 8, x = Math.max(2, Math.min(m.w - w - 2, left + (core.i + 1) * BW - w / 2)), y = Math.max(...wall.map((q) => top(q) + BH * q.w)) + 6; R(x - 1, y - 1, w + 2, 12, 'k'); R(x, y, w, 10, 'o'); R(left + (core.i + 1) * BW - 2, y - 3, 4, 3, 'o'); m.text(says.s, x + 4, y + 3, 'm'); }
      R(0, 0, m.w, 12, 'k'); m.text(`V${level + 1}.0`, 4, 4, 'a'); for (let i = 0; i < 3; i++) R(m.w - 9 - i * 8, 4, 5, 5, i < lives ? 'y' : 'i'); const bx = 26, bw = m.w - 62; R(bx, 3, bw, 7, 'i'); R(bx, 3, Math.round(bw * push / 100), 7, hot ? 'r' : '#8c3a5a'); const s = 'GIT PUSH -F'; m.text(s, bx + Math.round((bw - width(s)) / 2), 4, hot ? 'o' : 'a');
      if (hot && !blaze && mode === 'play' && !m.demo) { const s = L('TAP OR SPACE', 'ATINGE SAU SPACE'), w = width(s) + 8; R(m.w / 2 - w / 2, floor - 24, w, 10, 'k'); m.centre(s, floor - 21, 'y'); }
      if (big) { const k = width(big.s, 2) < m.w - 6 ? 2 : 1, h = 5 * k + 12, y = m.h * .62 | 0; R(0, y, m.w, h, 'k'); R(0, y, m.w, 1, big.c); R(0, y + h - 1, m.w, 1, big.c); m.centre(big.s, y + 6, big.c === 'r' ? 'o' : big.c, k); }
    },
  };
  function at(x, y) { return wall.find((q) => { const X = left + q.i * BW, Y = top(q); return x > X - 1 && x < X + BW * q.w && y > Y - 1 && y < Y + BH * q.w; }); }
  function take(k, d) {
    if (k === 'BUG') { numb = 130; combo = 0; note(L('BUG', 'BUG'), d.x, floor - 12, 'p'); m.beep([180, 120], .08, 'sawtooth'); return; } m.beep([500, 700, 900]); m.add(2); note(k, d.x, floor - 12, 'o');
    if (k === 'SCALE') wide = 800; if (k === 'TEST') net = Math.min(3, net + 1); if (k === 'LINT') lint = 330; if (k === 'CAFEA') slow = 480; if (k === 'SPLIT') balls.push(...balls.slice(0, Math.min(3, 9 - balls.length)).map((b) => ({ ...b, vx: -b.vx + .2 })));
  }
  function heart(x, y, q) { // two modules wide and two high, and it's watching the ball
    const down = mode === 'fall', b = balls[0] || { x: px, y: floor }, lx = Math.max(-2, Math.min(2, (b.x - x - 17) / 22)), ly = b.y > y + 20 ? 1 : 0; R(x - 1, y - 1, 35, 19, 'k'); R(x, y, 33, 17, q.hurt ? 'o' : down ? 'a' : '#59638f'); R(x, y + 14, 33, 3, q.hurt ? 'p' : 'i'); for (const s of [6, 20]) { if (down || q.hurt > 7) { R(x + s, y + 5, 7, 2, 'k'); continue; } R(x + s - 1, y + 2, 9, 7, 'k'); R(x + s, y + 3, 7, 5, 'r'); R(x + s + 2 + lx, y + 4 + ly, 3, 3, 'k'); R(x + s - 1, y + 1, 9, 1, 'k'); } const w = Math.round(31 * Math.max(0, q.hp) / q.full); R(x + 11, y + 10, 11, 2, 'k'); for (let i = 0; i < 3; i++) R(x + 12 + i * 4, y + 10 + i % 2, 2, 1, 'o'); R(x + 1, y + 14, 31, 2, 'k'); R(x + 1, y + 14, w, 2, 'l');
  }
}
