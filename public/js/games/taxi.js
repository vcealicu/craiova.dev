import { L } from '../site.js';
import { width } from '../font.js';
import { SPRITE } from '../sprites.js';
import MAP from '../streets.js';
// A taxi on Craiova's real streets, from OpenStreetMap. Somebody gets in, says where, and the clock runs.
// The car goes by itself, you only point it. Everything's kept in pixels, one for every 1.7 metres.
export const size = (tall) => (tall ? [152, 190] : [216, 156]);
const S = 1.7, CELL = 48, WIDE = [5, 7, 11, 14], PX = MAP.points.map((v) => v / S), X = (i) => PX[2 * i], Y = (i) => PX[2 * i + 1], N = PX.length / 2;
// ---- the streets as pieces between two points, in a grid, and who's next to whom
const EDGES = [], NEXT = Array.from({ length: N }, () => []), GRID = new Map(), key = (x, y) => x * 4096 + y;
for (const [c, name, ...p] of MAP.ways) for (let i = 1; i < p.length; i++) {
  const a = p[i - 1], b = p[i], len = Math.hypot(X(a) - X(b), Y(a) - Y(b)); if (a === b || !len) continue; const e = { a, b, c, w: WIDE[c], name, len, dx: (X(b) - X(a)) / len, dy: (Y(b) - Y(a)) / len }; EDGES.push(e); NEXT[a].push([b, e]); NEXT[b].push([a, e]);
  for (let x = Math.min(X(a), X(b)) - 9; x <= Math.max(X(a), X(b)) + 9 + CELL; x += CELL) for (let y = Math.min(Y(a), Y(b)) - 9; y <= Math.max(Y(a), Y(b)) + 9 + CELL; y += CELL) { const k = key(x / CELL | 0, y / CELL | 0); if (!GRID.has(k)) GRID.set(k, new Set()); GRID.get(k).add(e); }
}
function around(x0, y0, x1, y1) { const s = new Set(); for (let x = Math.max(0, x0 / CELL | 0); x <= (x1 / CELL | 0); x++) for (let y = Math.max(0, y0 / CELL | 0); y <= (y1 / CELL | 0); y++) for (const e of GRID.get(key(x, y)) || []) s.add(e); return s; }
function nearest(x, y, far = 40) { // the piece of street under a point, how far off it is and how far along
  let best = null; for (const e of around(x - far, y - far, x + far, y + far)) { const t = Math.max(0, Math.min(e.len, (x - X(e.a)) * e.dx + (y - Y(e.a)) * e.dy)), qx = X(e.a) + e.dx * t, qy = Y(e.a) + e.dy * t, d = Math.hypot(x - qx, y - qy) - e.w / 2; if (!best || d < best.d) best = { e, t, d, x: qx, y: qy }; } return best;
}
function way(from, to) { // the shortest way between two points of the map, main streets first
  const cost = new Map([[from, 0]]), back = new Map(), heap = [[0, from]], done = new Set(), left = (i) => Math.hypot(X(i) - X(to), Y(i) - Y(to)) * .8;
  const push = (v) => { let i = heap.push(v) - 1; while (i) { const p = i - 1 >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], end = heap.pop(); if (heap.length) { heap[0] = end; let i = 0; for (;;) { let j = 2 * i + 1; if (j >= heap.length) break; if (j + 1 < heap.length && heap[j + 1][0] < heap[j][0]) j++; if (heap[i][0] <= heap[j][0]) break; [heap[i], heap[j]] = [heap[j], heap[i]]; i = j; } } return top; };
  while (heap.length) { const [, n] = pop(); if (n === to) break; if (done.has(n)) continue; done.add(n); for (const [q, e] of NEXT[n]) { const c = cost.get(n) + e.len * [3, 1.12, .9, .8][e.c]; if (c < (cost.get(q) ?? 1e9)) { cost.set(q, c); back.set(q, n); push([c + left(q), q]); } } }
  if (from !== to && !back.has(to)) return null; const l = [to]; while (l[0] !== from) l.unshift(back.get(l[0])); return l;
}
const long = (l) => { let d = 0; for (let i = 1; i < l.length; i++) d += Math.hypot(X(l[i]) - X(l[i - 1]), Y(l[i]) - Y(l[i - 1])); return d; };
const JOIN = []; for (let i = 0; i < N; i++) if (NEXT[i].some(([, e]) => e.c)) JOIN.push(i);
const closest = (x, y) => { let b = -1, d = 1e9; for (const i of JOIN) { const q = (X(i) - x) ** 2 + (Y(i) - y) ** 2; if (q < d) { d = q; b = i; } } return [b, Math.sqrt(d)]; };
const GOOD = /^(museum|attraction|gallery|zoo|theatre|university|park|stadium|station|suburb|neighbourhood|quarter)$/;
const SPOTS = [...MAP.places, ...MAP.areas].filter((p) => GOOD.test(p.kind) && p.name.length < 34).map((p) => { const [n, d] = closest(p.x / S, p.y / S); return { name: p.name.toUpperCase(), n, d, x: p.x / S, y: p.y / S }; }).filter((p) => p.d < 140);
const zones = (l) => l.map((r) => { const p = r.map((v) => v / S), xs = p.filter((_, i) => !(i % 2)), ys = p.filter((_, i) => i % 2); return { p, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }; }), PARKS = zones(MAP.parks), WATER = zones(MAP.water), RAILS = zones(MAP.tram);
const MID = SPOTS.length ? SPOTS.reduce((a, p) => [a[0] + p.x / SPOTS.length, a[1] + p.y / SPOTS.length], [0, 0]) : [X(JOIN[0]), Y(JOIN[0])];
const WHO = ['bunica', 'student', 'gamer', 'worker', 'paul', 'robert'], SAYS = L(['AND STEP ON IT', "I'M LATE ALREADY", 'NOT BY THE PARK AGAIN', 'KEEP THE CHANGE, IF THERE IS ANY', 'MY NEPHEW DRIVES FASTER'], ['ȘI CALC-O', 'DEJA ÎNTÂRZIAI', 'IAR PE LA PARC MERGI?', 'PĂSTREAZĂ RESTUL, DACĂ E', 'NEPOTU-MEU MERGE MAI REPEDE']), HORN = L(['HEY!', 'MIND THE PAINT!', 'WHO GAVE YOU A LICENCE?'], ['BĂI!', 'VEZI VOPSEAUA!', 'CINE-ȚI DĂDU PERMISUL?']);
export function make(m) {
  const tall = m.h > m.w, R = m.rect.bind(m), any = (a) => a[Math.random() * a.length | 0], TOP = 13, BASE = m.h - 13, TAU = Math.PI * 2, turnTo = (a, b) => ((b - a + Math.PI) % TAU + TAU) % TAU - Math.PI;
  let x, y, a, v, cx, cy, hand, on, ride, line, clock, full, took, cars, notes, bits, hit, said, plate, last, asked, bump, seat, dots;
  const note = (s, c = 'y') => notes.push({ s, c, t: 70, y: 0 }), here = () => { const n = nearest(x, y, 120); if (!n) return closest(x, y)[0]; return n.t < n.e.len / 2 ? n.e.a : n.e.b; };
  function route(to) { const f = here(), l = f < 0 ? null : way(f, to); line = l || [to]; dots = null; asked = m.t; }
  function hail() { // somebody not too far away puts a hand up
    const f = here(); let best = null; for (let i = 0; i < 60 && !best; i++) { const n = any(JOIN), d = Math.hypot(X(n) - x, Y(n) - y); if (d < 130 || d > 420 + i * 12) continue; const l = way(f, n); if (l && long(l) < 700 + i * 20) best = n; } if (best === null) best = any(NEXT[f].map(([q]) => q)); ride = { k: 'wait', n: best, who: any(WHO) }; route(best);
  }
  function hop() { // in, and off to somewhere real
    const f = here(), l = SPOTS.map((p) => [p, Math.hypot(p.x - x, p.y - y)]).filter(([p, d]) => d > 220 && p !== last).sort((p, q) => p[1] - q[1]).slice(0, 14 + took * 3); const to = l.length ? any(l)[0] : { name: L('HOME', 'ACASĂ'), n: any(JOIN) }; last = to; ride = { k: 'go', n: to.n, name: to.name, who: ride.who, t: m.t }; route(to.n); ride.far = long(line);
    const extra = ride.far / 1.5 / 60 * Math.max(1.12, 1.62 - took * .05) + 3; clock = Math.min(99, clock + extra); full = clock; said = { s: any(SAYS), t: 150 }; m.beep([523, 659], .06, 'triangle');
  }
  function drop() { took++; const pay = Math.max(1, Math.round(ride.far * S / 90)), quick = Math.max(0, Math.round(ride.far / 1.5 / 60 * 1.5 + 2 - (m.t - ride.t) / 60)), tip = Math.min(pay, quick); m.add(pay + tip); note(`+${pay} LEI`); if (tip) note(L('TIP ', 'BACȘIȘ ') + tip, 'l'); m.beep([523, 659, 784, 1047], .07); hail(); }
  function wreck(c) { if (hit > 0) return; hit = 46; v *= .25; clock = Math.max(.5, clock - 2); note('-2 S', 'p'); said = { s: any(HORN), t: 70, c }; m.beep([170, 120], .09, 'sawtooth'); for (let i = 0; i < 8; i++) bits.push([x, y, (Math.random() - .5) * 2, (Math.random() - .5) * 2, 'y', 20]); }
  function traffic() {
    cars = cars.filter((c) => Math.hypot(c.x - x, c.y - y) < 210); if (cars.length < 7 + Math.min(9, took) && m.t % 9 === 0) { const g = Math.random() * TAU, n = nearest(x + Math.cos(g) * 165, y + Math.sin(g) * 165, 60); if (n && n.e.c && !cars.some((c) => Math.hypot(c.x - n.x, c.y - n.y) < 20)) cars.push({ e: n.e, t: n.t, d: Math.random() < .5 ? 1 : -1, c: any(['b', 'a', 'r', 'o', 'l', 'v']), v: .5 + Math.random() * .45, x: n.x, y: n.y }); }
    for (const c of cars) { // on the right, and round whichever corner comes up
      const ahead = cars.some((q) => q !== c && q.e === c.e && q.d === c.d && (q.t - c.t) * c.d > 0 && (q.t - c.t) * c.d < 13) || Math.abs(c.x + c.e.dx * c.d * 11 - x) < 6 && Math.abs(c.y + c.e.dy * c.d * 11 - y) < 6; if (!ahead) c.t += c.v * c.d;
      if (c.t < 0 || c.t > c.e.len) { const n = c.t < 0 ? c.e.a : c.e.b, o = NEXT[n].filter(([, e]) => e.c && e !== c.e), [, e] = o.length ? any(o) : [0, c.e]; c.e = e; c.d = e.a === n ? 1 : -1; c.t = e.a === n ? 0 : e.len; }
      const k = c.e.w / 4; c.x = X(c.e.a) + c.e.dx * c.t - c.e.dy * c.d * k; c.y = Y(c.e.a) + c.e.dy * c.t + c.e.dx * c.d * k; if (Math.hypot(c.x - x, c.y - y) < 6.5) wreck(c);
    }
  }
  return {
    start() { const [n] = closest(...MID); x = X(n); y = Y(n); const e = NEXT[n].find(([, e]) => e.c)?.[1] || NEXT[n][0][1]; a = Math.atan2(e.dy, e.dx) + (e.a === n ? 0 : Math.PI); v = hit = took = bump = 0; cx = x; cy = y; hand = said = last = dots = null; on = nearest(x, y); clock = full = 40; cars = []; notes = []; bits = []; plate = { s: '', t: 0 }; hail(); },
    touch(kind, id, tx, ty, type) { if (kind === 'off') { hand = null; return; } if (kind === 'down' || hand && hand.id === id && kind === 'move') hand = { id, x: tx, y: ty }; else if (kind === 'up' && hand?.id === id) hand = null; },
    press() {},
    auto() { // follows the dots, and slows down for a sharp corner
      const d = dots || []; let i = d.findIndex((p) => Math.hypot(p[0] - x, p[1] - y) > 16); if (i < 0) i = d.length - 1; const p = d[i] || [X(ride.n), Y(ride.n)], q = turnTo(a, Math.atan2(p[1] - y, p[0] - x)); for (const k of ['left', 'right', 'down']) m.keys.delete(k); if (Math.abs(q) > .1) m.keys.add(q < 0 ? 'left' : 'right'); if (Math.abs(q) > 1 && v > .7) m.keys.add('down');
    },
    step() {
      notes = notes.filter((n) => { n.y += .3; return --n.t > 0; }); bits = bits.filter((b) => { b[0] += b[2]; b[1] += b[3]; return --b[5] > 0; }); if (said && --said.t <= 0) said = null; if (hit) hit--; if (m.ended) return;
      clock -= 1 / 60; if (clock <= 0) { m.over(took ? L(`Time's up. ${took} ${took > 1 ? 'people' : 'person'} got there, and one is still waiting.`, `Gata timpul. ${took > 1 ? took + ' oameni ajunseră' : 'Unul ajunse'}, iar altul încă așteaptă.`) : L('Time’s up, and nobody got anywhere. The meter was off anyway.', 'Gata timpul și nu ajunse nimeni nicăieri. Aparatul era oricum oprit.')); return; } if (clock < 10 && Math.ceil(clock) !== seat) { seat = Math.ceil(clock); m.beep([660], .03); }
      // point it with a finger, or turn it with the keys. Left alone it keeps to the street
      let want = 0, brake = m.keys.has('down'); if (hand) { const hx = hand.x - (x - cx + m.w / 2), hy = hand.y - (y - cy + m.h / 2), d = Math.hypot(hx, hy); if (d < 9) brake = true; else want = Math.max(-1, Math.min(1, turnTo(a, Math.atan2(hy, hx)) * 3)); } else want = (m.keys.has('right') ? 1 : 0) - (m.keys.has('left') ? 1 : 0);
      on = nearest(x, y); const off = !on || on.d > 1.5, top = off ? .62 : on.e.c ? 1.65 + on.e.c * .22 : 1; v += brake ? -.09 : v < top ? .035 : -.05; v = Math.max(brake ? 0 : .1, v);
      if (!want && on) { const r = Math.atan2(on.e.dy, on.e.dx), q = Math.abs(turnTo(a, r)) < Math.PI / 2 ? r : r + Math.PI, d = turnTo(a, q), sidew = (x - on.x) * -Math.sin(q) + (y - on.y) * Math.cos(q); if (Math.abs(d) < .75) a += Math.max(-.05, Math.min(.05, (d - Math.max(-.35, Math.min(.35, (sidew - on.e.w / 5) * .06))) * .2)); }
      a += want * (.052 + .016 * Math.min(1, v)) * Math.min(1, v + .25); x += Math.cos(a) * v; y += Math.sin(a) * v; if (off && m.t % 6 === 0 && v > .3) bits.push([x - Math.cos(a) * 5, y - Math.sin(a) * 5, 0, 0, 'u', 24]);
      const far = MAP.size; x = Math.max(4, Math.min(far[0] / S - 4, x)); y = Math.max(4, Math.min(far[1] / S - 4, y)); cx += (x + Math.cos(a) * v * 13 - cx) * .07; cy += (y + Math.sin(a) * v * 13 - cy) * .07;
      if (on && !off && on.e.name >= 0 && MAP.names[on.e.name] !== plate.s && Math.abs(Math.sin(a - Math.atan2(on.e.dy, on.e.dx))) < .5) plate = { s: MAP.names[on.e.name], t: m.t }; traffic();
      if (!dots) { dots = []; let left = 0; for (let i = 1; i < line.length; i++) { const p = line[i - 1], q = line[i], d = Math.hypot(X(q) - X(p), Y(q) - Y(p)); for (; left < d; left += 7) dots.push([X(p) + (X(q) - X(p)) * left / d, Y(p) + (Y(q) - Y(p)) * left / d]); left -= d; } dots.push([X(ride.n), Y(ride.n)]); }
      let at = -1, near = 1e9; for (let i = 0; i < Math.min(dots.length, 26); i++) { const d = Math.hypot(dots[i][0] - x, dots[i][1] - y); if (d < near) { near = d; at = i; } } if (near < 14 && at > 0) dots.splice(0, at); else if (near > 34 && m.t - asked > 45) route(ride.n);
      if (Math.hypot(X(ride.n) - x, Y(ride.n) - y) < 13) (ride.k === 'wait' ? hop : drop)();
    },
    draw() {
      const ox = Math.round(m.w / 2 - cx), oy = Math.round(m.h / 2 - cy), x0 = -ox, y0 = -oy, seen = [...around(x0 - 8, y0 - 8, x0 + m.w + 8, y0 + m.h + 8)]; R(0, 0, m.w, m.h, '#1b2256');
      for (let i = Math.floor(x0 / 16); i <= (x0 + m.w) / 16; i++) for (let j = Math.floor(y0 / 16); j <= (y0 + m.h) / 16; j++) { const q = ((i * 73856093 ^ j * 19349663) >>> 0) % 11; if (q < 4) { const w = 7 + q, h = 6 + (q * 5) % 6; R(i * 16 + ox + 2, j * 16 + oy + 2, w, h, '#141a44'); R(i * 16 + ox + 1, j * 16 + oy + 1, w, h, ['#4a2d4f', '#57412f', '#33436f', '#3e2f5e'][q]); if ((i + j) % 3 === 0) R(i * 16 + ox + 3, j * 16 + oy + 3, 2, 2, 'w'); } } // roofs
      for (const z of PARKS) fill(z, ox, oy, '#1f5b3f'); for (const z of WATER) fill(z, ox, oy, 'b');
      for (const e of seen) lay(e, ox, oy, e.w + 2, '#10143a'); for (const e of seen) lay(e, ox, oy, e.w, e.c ? '#59638f' : '#8d7f95'); for (const e of seen) if (e.c > 1) for (let t = 4; t < e.len; t += 9) R(X(e.a) + e.dx * t + ox - .5, Y(e.a) + e.dy * t + oy - .5, 1, 1, 'w');
      for (const z of RAILS) if (z.x1 > x0 && z.x0 < x0 + m.w && z.y1 > y0 && z.y0 < y0 + m.h) for (let i = 2; i < z.p.length; i += 2) { const px = z.p[i - 2], py = z.p[i - 1], d = Math.hypot(z.p[i] - px, z.p[i + 1] - py); for (let t = 0; t < d; t += 3) { const qx = px + (z.p[i] - px) * t / d + ox, qy = py + (z.p[i + 1] - py) * t / d + oy; if (qx > 0 && qy > 0 && qx < m.w && qy < m.h) R(qx, qy, 1, 1, 'a'); } }
      for (let i = 1; dots && i < dots.length; i++) { const [px, py] = dots[i]; if (px > x0 && px < x0 + m.w && py > y0 && py < y0 + m.h) R(px + ox - 1, py + oy - 1, 2, 2, (i - (m.t >> 3)) % 5 === 0 ? 'o' : 'y'); }
      for (const p of SPOTS) { const px = p.x + ox, py = p.y + oy; if (px > -30 && px < m.w + 30 && py > 14 && py < m.h - 14) { R(px - 1, py - 1, 4, 4, 'k'); R(px, py, 2, 2, 'm'); const w = width(p.name); if (w < m.w * .6) { R(px - w / 2 - 2, py + 4, w + 4, 9, 'k'); m.text(p.name, px - w / 2, py + 6, 'w'); } } }
      const gx = X(ride.n) + ox, gy = Y(ride.n) + oy; for (let i = 0; i < 12; i++) { const q = i / 12 * TAU + m.t / 40, r = 9 + Math.sin(m.t / 10); R(gx + Math.cos(q) * r - 1, gy + Math.sin(q) * r - 1, 2, 2, ride.k === 'wait' ? 'l' : 'r'); } if (ride.k === 'wait') { m.put(SPRITE[ride.who], gx - 5, gy - 13 - (m.t >> 4) % 2); }
      for (const b of bits) R(b[0] + ox, b[1] + oy, 2, 2, b[4]); for (const c of cars) car(c.x + ox, c.y + oy, Math.atan2(c.e.dy * c.d, c.e.dx * c.d), c.c, 'n'); if (!(hit > 0 && hit % 16 < 5)) car(x + ox, y + oy, a, 'y', 'k', true);
      if (gx < 6 || gx > m.w - 6 || gy < TOP + 6 || gy > BASE - 6) { const q = Math.atan2(gy - (y + oy), gx - (x + ox)); for (let i = 0; i < 4; i++) R(x + ox + Math.cos(q) * (17 + i * 2) - (3 - i) / 2 - .5, y + oy + Math.sin(q) * (17 + i * 2) - (3 - i) / 2 - .5, 4 - i, 4 - i, ride.k === 'wait' ? 'l' : 'r'); }
      if (said) tag(said.s, said.c ? said.c.x + ox : x + ox, (said.c ? said.c.y : y) + oy - 20, 'o'); notes.forEach((n, i) => tag(n.s, x + ox, y + oy - 12 - n.y - i * 9, n.c));
      R(0, 0, m.w, TOP, 'k'); const f = Math.max(0, Math.min(1, clock / full)), W = m.w - 34; R(4, 5, W, 4, 'i'); R(4, 5, W * f, 4, clock < 10 ? 'r' : clock < 20 ? 'y' : 'l'); m.text(String(Math.max(0, Math.ceil(clock))) + ' S', m.w - 25, 4, clock < 10 ? 'p' : 'o');
      const s = ride.k === 'wait' ? L('PICK THEM UP', 'IA CLIENTUL') : ride.name, w = width(s); R(m.w / 2 - w / 2 - 4, TOP, w + 8, 10, 'k'); m.centre(s, TOP + 2, ride.k === 'wait' ? 'l' : 'y');
      if (plate.s) { const t = plate.s.toUpperCase(), k = width(t); R(0, BASE, m.w, 13, 'k'); if (k + 10 <= m.w) { R(m.w / 2 - k / 2 - 5, BASE + 1, k + 10, 11, 'o'); R(m.w / 2 - k / 2 - 4, BASE + 2, k + 8, 9, 'b'); m.centre(t, BASE + 4, 'o'); } else m.text(t, m.w - (m.t - plate.t) / 2 % (k + m.w), BASE + 4, 'o'); }
      if (!m.demo && !took && ride.k === 'wait' && m.t < 420) { const h = L(['POINT WHERE TO GO', 'FOLLOW THE DOTS'], ['ARATĂ-I ÎNCOTRO', 'URMĂREȘTE PUNCTELE'])[m.t < 210 ? 0 : 1]; R(m.w / 2 - width(h) / 2 - 4, BASE - 13, width(h) + 8, 11, 'k'); m.centre(h, BASE - 10, 'y'); }
    },
  };
  function tag(s, px, py, c) { const w = width(s), q = Math.max(3, Math.min(m.w - w - 3, px - w / 2)), z = Math.max(TOP + 12, py); R(q - 2, z - 2, w + 4, 9, 'k'); m.text(s, q, z, c); }
  function lay(e, ox, oy, w, c) { const n = Math.max(1, Math.ceil(e.len / Math.max(2, w * .3))), ax = X(e.a) + ox - w / 2, ay = Y(e.a) + oy - w / 2; for (let i = 0; i <= n; i++) { const t = e.len * i / n, px = ax + e.dx * t, py = ay + e.dy * t; if (px > -w && py > -w && px < m.w && py < m.h) { R(px + 1, py, w - 2, w, c); R(px, py + 1, w, w - 2, c); } } }
  function fill(z, ox, oy, c) { if (z.x1 + ox < 0 || z.x0 + ox > m.w || z.y1 + oy < 0 || z.y0 + oy > m.h) return; const p = z.p, n = p.length; for (let yy = Math.max(0, Math.floor(z.y0 + oy)); yy < Math.min(m.h, z.y1 + oy); yy += 2) { const h = yy - oy + .5, l = []; for (let i = 0; i < n; i += 2) { const j = (i + 2) % n, y1 = p[i + 1], y2 = p[j + 1]; if (y1 > h !== y2 > h) l.push(p[i] + (h - y1) / (y2 - y1) * (p[j] - p[i])); } l.sort((q, r) => q - r); for (let i = 1; i < l.length; i += 2) { const q = Math.max(0, l[i - 1] + ox), r = Math.min(m.w, l[i] + ox); if (r > q) R(q, yy, Math.ceil(r - q), 2, c); } } }
  function car(px, py, q, c, glass, taxi) { const s = Math.sin(q), k = Math.cos(q); for (let i = -5; i <= 5; i++) for (let j = -2; j <= 2; j++) if (Math.abs(i) < 5 || Math.abs(j) < 2) R(px + k * i - s * j, py + s * i + k * j, 1, 1, i === 2 || i === 1 ? glass : i === -4 && Math.abs(j) === 2 ? 'r' : i === 5 && Math.abs(j) === 1 ? 'w' : taxi && i > -3 && i < 0 && !j ? 'o' : taxi && Math.abs(j) === 2 && i % 2 ? 'k' : c); }
}
