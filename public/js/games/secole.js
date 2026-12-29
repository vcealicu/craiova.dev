import { L } from '../site.js';
import { width } from '../font.js';
import { SPRITE } from '../sprites.js';
import MAP from '../streets.js';
// Craiova's real streets, from OpenStreetMap, and ten years out of its history. Every year has something
// that happened (directory/town.json has the sources) and whatever people got around with back then. The
// streets are today's, there's no older map to go by, so the sign says so. One pixel is 1.7 metres.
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
const FLAT = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const zones = (l) => l.map((r) => { const p = r.map((v) => v / S), xs = p.filter((_, i) => !(i % 2)), ys = p.filter((_, i) => i % 2); return { p, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }; }), PARKS = zones(MAP.parks), WATER = zones(MAP.water), RAILS = zones(MAP.tram);
const MID = (() => { const p = MAP.areas.find((q) => /istoric/i.test(q.name)) || MAP.areas[0]; return p ? [p.x / S, p.y / S] : [X(JOIN[0]), Y(JOIN[0])]; })(); // the old town
// a spot by its name on the map, or by a street's name, or somewhere in the middle under the name we give it
function find(re, name) {
  const p = [...MAP.places, ...MAP.areas].find((q) => re.test(FLAT(q.name))); if (p) { const [n, d] = closest(p.x / S, p.y / S); if (d < 200) return { n, name }; }
  const i = MAP.names.findIndex((q) => re.test(FLAT(q))), e = i < 0 ? [] : EDGES.filter((q) => q.name === i && q.c); if (e.length) return { n: e[e.length >> 1].a, name }; return { n: closest(MID[0] + (name.length * 37 % 90) - 45, MID[1] + (name.length * 61 % 90) - 45)[0], name };
}
// the tram's rails come in pieces, so they get put end to end. The longest run is the line
const LINE = (() => {
  const left = RAILS.map((z) => z.p.slice()); let best = []; const len = (p) => { let d = 0; for (let i = 2; i < p.length; i += 2) d += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]); return d; };
  while (left.length) { let p = left.pop(); for (let more = true; more;) { more = false; for (let i = 0; i < left.length && !more; i++) for (const q of [left[i], rev(left[i])]) { const n = p.length; if (n < 4) break; const ux = p[n - 2] - p[n - 4], uy = p[n - 1] - p[n - 3], vx = q[2] - q[0], vy = q[3] - q[1]; if (Math.hypot(p[n - 2] - q[0], p[n - 1] - q[1]) < 3 && (ux * vx + uy * vy) / (Math.hypot(ux, uy) * Math.hypot(vx, vy) || 1) > .3) { p = p.concat(q.slice(2)); left.splice(i, 1); more = true; break; } } if (!more && !p.turned) { p = rev(p); p.turned = true; more = true; } } if (len(p) > len(best)) best = p; }
  const at = [0]; for (let i = 2; i < best.length; i += 2) at.push(at[at.length - 1] + Math.hypot(best[i] - best[i - 2], best[i + 1] - best[i - 1])); return { p: best, at, len: at[at.length - 1] || 0 };
})();
function rev(p) { const r = []; for (let i = p.length - 2; i >= 0; i -= 2) r.push(p[i], p[i + 1]); r.turned = p.turned; return r; }
function rail(s) { s = Math.max(0, Math.min(LINE.len, s)); let i = 1; while (i < LINE.at.length - 1 && LINE.at[i] < s) i++; const p = LINE.p, t = (s - LINE.at[i - 1]) / (LINE.at[i] - LINE.at[i - 1] || 1), dx = p[2 * i] - p[2 * i - 2], dy = p[2 * i + 1] - p[2 * i - 1]; return [p[2 * i - 2] + dx * t, p[2 * i - 1] + dy * t, Math.atan2(dy, dx)]; }
const DOWNTOWN = (() => { let b = 0, d = 1e9; for (let i = 0; i < LINE.at.length; i++) { const q = Math.hypot(LINE.p[2 * i] - MID[0], LINE.p[2 * i + 1] - MID[1]); if (q < d) { d = q; b = LINE.at[i]; } } return b; })(); // where the rails come closest to the old town
// ---- what people got around with, seen from above and going right
const twin = (l) => [...l, ...l.slice(0, -1).reverse()];
const RIDE = {
  horse: twin(['..uuuuuu.........', '.uuuuouuuuu......', 'nuuuooooouuuuuuu.', 'nnuuokkkouunnuuut']),
  carriage: twin(['....k....k................', '..kkkkkkkkk.....uuuuu.....', '..mmmmmmmmm....uuuuuuuuuu.', '..mywwwwwymkkknuuuuuuuuuut', '..mywwwwwymkoknnnnnnnuuuut']),
  royal: twin(['....k....k................', '..kkkkkkkkk....ooooooooo..', '..vvvvvvvvvkkkoooooooooooo', '..vyyyyyyyvkkkkkkkkkkk....', '..vyvooovyvkokooooooooooo.']),
  lorry: twin(['..kk.....kk...kk...', '.aaaaaaaaaaa.gggggg', '.wwwwwwwwwww.gggngg', '.wawawawawaw.gggngw', '.wwwwwwwwwww.gggngg']),
  wagon: twin(['.rrrrrrrrrrr.', 'rowwwwwwwwwor', 'rowaaaaaaawor', 'rowwwwwwwwwor']),
  dacia: twin(['..kk....kk...', '.ooooooooooo.', 'roonooooonoow', 'ooonooooonooo']),
  car: twin(['..kk...kk..', '.ccccccccc.', 'rccnccccncw', 'cccnccccncc']),
  cart: twin(['..k...k.........', '.uuuuuuuu..uuuu.', '.uyyyyyyuuuuuuuu']),
};
const GOOSE = ['..oo.', '..oy.', 'ooo..', 'ooo..', '.y...'], PIG = ['.......', 'pppppp.', 'ppppppp', 'ppppppr', '.p..p..'], turned = new Map();
function facing(rows, a, tint) { // the drawing turned to one of 32 directions
  const d = ((Math.round(a / Math.PI * 16) % 32) + 32) % 32; let set = turned.get(rows); if (!set) turned.set(rows, set = new Map()); const k = d + (tint || ''); if (set.has(k)) return set.get(k);
  const h = rows.length, w = rows[0].length, n = Math.ceil(Math.hypot(w, h)) | 1, s = Math.sin(d / 16 * Math.PI), c = Math.cos(d / 16 * Math.PI), out = [];
  for (let y = 0; y < n; y++) { let r = ''; for (let x = 0; x < n; x++) { const u = x - (n - 1) / 2, v = y - (n - 1) / 2, i = Math.round(u * c + v * s + (w - 1) / 2), j = Math.round(v * c - u * s + (h - 1) / 2), q = rows[j]?.[i] || '.'; r += q === 'c' && tint ? tint : q; } out.push(r); } set.set(k, out); return out;
}
// ---- the years. far is how long the way is, n how many things to get before the end, top is how fast
const DIRT = ['#6f5a49', '#8b6b48', '#9a7850', '#a98558'], STONE = ['#8d7f95', '#75688a', '#7d7192', '#857a9c'], TAR = ['#8d7f95', '#59638f', '#59638f', '#5f6a98'];
const YEARS = [
  { y: 1475, by: 'foot', who: 'caroler', top: 1.02, far: 230, n: 0, ground: '#23452f', road: DIRT, roofs: 1, roof: ['#8a6a3c', '#75572f'], jam: 'goose', goal: () => find(/casa baniei|matei basarab/, 'CASA BĂNIEI'), job: L('CARRY THE CHARTER. THE TOWN IS IN IT, BY NAME', 'DU HRISOVUL. SCRIE ÎN EL DE CRAIOVA'), end: L('SO IT EXISTS', 'DECI EXISTĂ') },
  { y: 1699, by: 'horse', top: 1.75, far: 430, n: 4, ground: '#2a4a2f', road: DIRT, roofs: 1, roof: ['#8a5238', '#75572f'], jam: 'goose', thing: 'brick', goal: () => find(/casa baniei|matei basarab/, 'CASA BĂNIEI'), job: L('BRÂNCOVEANU IS REBUILDING. BRING BRICKS', 'BRÂNCOVEANU REFACE CASA. ADU CĂRĂMIZI'), end: L('STILL STANDING TODAY', 'E ÎN PICIOARE ȘI AZI') },
  { y: 1821, by: 'horse', top: 1.9, far: 560, n: 6, ground: '#3c4a2c', road: DIRT, roofs: 2, roof: ['#8a5238', '#75572f', '#9a6a3c'], jam: 'cart', thing: 'man', follow: true, goal: () => ({ n: closest(MID[0] - 420, MID[1] - 300)[0], name: L('TUDOR IS WAITING', 'TUDOR AȘTEAPTĂ') }), job: L('TUDOR NEEDS PANDURS. GATHER SIX', 'TUDOR ARE NEVOIE DE PANDURI. ADUNĂ ȘASE'), end: L('OFF THEY GO', 'ȘI PLECARĂ') },
  { y: 1848, by: 'foot', who: 'caroler', top: 1.12, far: 260, n: 5, ground: '#33482f', road: DIRT, roofs: 3, roof: ['#8a5238', '#a0522d', '#6a4350'], jam: 'goose', thing: 'man', follow: true, tree: true, goal: () => find(/libertatii 1848/, L('THE TREE', 'COPACUL')), job: L('MAIORESCU IS UP A TREE WITH A SPEECH. BRING A CROWD', 'MAIORESCU E ÎN COPAC, CU PROCLAMAȚIA. ADU LUMEA'), end: L('THEY HEARD EVERY WORD', 'AUZIRĂ TOT') },
  { y: 1896, by: 'carriage', top: 1.7, far: 620, n: 9, ground: '#1f2a3f', road: STONE, roofs: 4, roof: ['#54264a', '#6a4350', '#3a4777'], jam: 'cart', thing: 'lamp', dark: true, job: L('26 OCTOBER, THE POWER IS ON. LIGHT THE LAMPS', '26 OCTOMBRIE, AVEM CURENT. APRINDE FELINARELE'), end: L('365 LAMPS ON 39 STREETS', '365 DE FELINARE PE 39 DE STRĂZI') },
  { y: 1903, by: 'royal', top: 1.75, far: 620, n: 0, ground: '#2f4a3a', road: STONE, roofs: 4, roof: ['#54264a', '#8a5a44', '#3a4777'], jam: 'goose', goal: () => find(/porticul intrarii|parcul nicolae romanescu/, 'PARCUL'), job: L('THE KING OPENS THE PARK. MIND THE GEESE', 'REGELE INAUGUREAZĂ PARCUL. ATENȚIE LA GÂȘTE'), end: L('HIS MAJESTY LIKED THE BRIDGE', 'MAJESTĂȚII SALE ÎI PLĂCU PODUL') },
  { y: 1967, by: 'lorry', top: 1.6, far: 620, n: 4, ground: '#3a3f4c', road: TAR, roofs: 5, roof: ['#8d93a8', '#a7a08d', '#767d96'], big: true, jam: 'car', thing: 'panel', goal: () => find(/^brazda lui novac/, 'BRAZDA LUI NOVAC'), job: L('BLOCKS ARE GOING UP. BRING THE PANELS', 'SE RIDICĂ BLOCURI. ADU PANOURILE'), end: L('NEIGHBOURS, FOR LIFE', 'VECINI PE VIAȚĂ') },
  { y: 1987, by: 'tram', top: 1.9, n: 4, ground: '#2d3246', road: TAR, roofs: 5, roof: ['#8d93a8', '#6d748c', '#a7a08d'], big: true, thing: 'stop', job: L('24 SEPTEMBER, FIRST TRAM. STOP WHERE THEY WAIT', '24 SEPTEMBRIE, PRIMUL TRAMVAI. OPREȘTE ÎN STAȚII'), end: L('FINALLY, ONE OF OUR OWN', 'ÎN SFÂRȘIT, UNUL AL NOSTRU') },
  { y: 2017, by: 'dacia', top: 2.25, far: 900, n: 4, ground: '#1b2256', road: TAR, roofs: 5, roof: ['#4a2d4f', '#57412f', '#33436f', '#3e2f5e'], big: true, jam: 'car', thing: 'fan', goal: () => find(/ion oblemenco/, 'STADIONUL ION OBLEMENCO'), job: L('NEW STADIUM, 31,000 SEATS. PICK UP THE LADS', 'STADION NOU, 31.000 DE LOCURI. IA-I PE BĂIEȚI'), end: L('KICK-OFF', 'ÎNCEPE MECIUL') },
  { y: 2026, by: 'scooter', who: 'gamer', top: 1.7, far: 520, n: 3, ground: '#1b2256', road: TAR, roofs: 5, roof: ['#4a2d4f', '#57412f', '#33436f', '#3e2f5e'], big: true, jam: 'car', thing: 'covrig', goal: () => find(/campia islaz/, 'HARVEST COFFEE'), job: L('DEPLOY IS BROKEN. GET TO THE COFFEE', 'PICĂ DEPLOY-UL. FUGI LA CAFEA'), end: L('ROBERT ALREADY MADE IT', 'ROBERT O AVEA GATA') },
].filter((q) => q.by !== 'tram' || LINE.len > 500);
const HIT = { goose: L(['HONK!', 'THE GOOSE WINS'], ['GA-GA!', 'CÂȘTIGĂ GÂSCA']), cart: L(['WHOA!', 'MY CABBAGES!'], ['HO!', 'VARZA MEA!']), car: L(['HEY!', 'MIND THE PAINT!'], ['BĂI!', 'VEZI VOPSEAUA!']) }, CROWD = ['worker', 'student', 'bunica', 'alin', 'costin', 'liliana'], OLDER = ['caroler', 'carolerGirl', 'bunica'];
export function make(m) {
  const tall = m.h > m.w, R = m.rect.bind(m), any = (l) => l[Math.random() * l.length | 0], TOP = 13, BASE = m.h - 13, TAU = Math.PI * 2, turnTo = (p, q) => ((q - p + Math.PI) % TAU + TAU) % TAU - Math.PI;
  let x, y, a, v, cx, cy, hand, on, yr, turn, card, goal, things, got, next, line, dots, asked, clock, full, jam, tail, trail, notes, bits, hit, said, plate, beat, lap, s, done, lit, steps;
  const note = (t, c = 'y') => notes.push({ s: t, c, t: 70, y: 0 }), here = () => { const n = nearest(x, y, 120); return !n ? closest(x, y)[0] : n.t < n.e.len / 2 ? n.e.a : n.e.b; };
  const aim = () => { if (things.includes(next)) return next; let b = null, d = 1e9; for (const t of things) { const q = Math.hypot(t.x - x, t.y - y); if (q < d) { d = q; b = t; } } return next = b || goal; }; // what's next, and it stays that until you have it
  function route(goto) { const to = goto.n, ex = goto.x ?? X(to), ey = goto.y ?? Y(to); line = way(here(), to) || [to]; dots = []; let left = 0; for (let i = 1; i < line.length; i++) { const p = line[i - 1], q = line[i], d = Math.hypot(X(q) - X(p), Y(q) - Y(p)); for (; left < d; left += 7) dots.push([X(p) + (X(q) - X(p)) * left / d, Y(p) + (Y(q) - Y(p)) * left / d]); left -= d; } dots.push([X(to), Y(to)]); if (Math.hypot(ex - X(to), ey - Y(to)) > 4) for (let i = 1; i <= 8; i++) dots.push([X(to) + (ex - X(to)) * i / 8, Y(to) + (ey - Y(to)) * i / 8]); asked = m.t; }
  function open() { // a year begins, somewhere that's the right way off
    yr = YEARS[turn % YEARS.length]; lap = turn / YEARS.length | 0; things = []; jam = []; tail = []; trail = []; lit = []; got = 0; done = 0; hand = null; said = null; notes = []; bits = []; v = hit = 0; card = m.demo ? 30 : 190; plate = { s: '', t: 0 };
    if (yr.by === 'tram') { const gap = Math.min(330, (LINE.len - 120) / yr.n); s = Math.max(40, Math.min(LINE.len - 70 - gap * yr.n, DOWNTOWN - gap * yr.n / 2)); for (let i = 1; i <= yr.n; i++) { const [px, py] = rail(s + gap * i); things.push({ x: px, y: py, s: s + gap * i, w: 3 + Math.random() * 3 | 0 }); } goal = null; [x, y, a] = rail(s); full = 9 + gap * yr.n / 1.35 / 60 + yr.n * 2.2; }
    else {
      goal = yr.goal ? yr.goal() : null; const end = goal ? goal.n : any(JOIN.filter((n) => Math.hypot(X(n) - MID[0], Y(n) - MID[1]) < 420)) ?? JOIN[0]; let best = null, off = 1e9; for (let i = 0; i < 40 && off > 40; i++) { const n = any(JOIN), d = Math.hypot(X(n) - X(end), Y(n) - Y(end)); if (d > yr.far || d < yr.far * .35) { if (i < 30) i -= .9; continue; } const l = way(n, end); if (l && Math.abs(long(l) - yr.far) < off) { off = Math.abs(long(l) - yr.far); best = l; } } best ||= [NEXT[end][0][0], end];
      x = X(best[0]); y = Y(best[0]); a = best.length > 1 ? Math.atan2(Y(best[1]) - y, X(best[1]) - x) : 0; let sum = 0; const all = long(best), used = new Set([best[0], end]), at = best.map((n, i) => (i ? sum += Math.hypot(X(n) - X(best[i - 1]), Y(n) - Y(best[i - 1])) : 0)); // things lie along the way, or a street off it
      for (let i = 1; i <= yr.n; i++) { const want = all * i / (yr.n + (goal ? 1 : 0)); let n = best.reduce((p, q, j) => (Math.abs(at[j] - want) < Math.abs(at[best.indexOf(p)] - want) ? q : p), best[0]); if (Math.random() < .55 || used.has(n)) { const o = NEXT[n].filter(([q, e]) => e.c && !used.has(q) && e.len < 90); if (o.length) n = any(o)[0]; } if (used.has(n)) { const e = NEXT[n][0][1], k = .5; things.push({ x: X(e.a) + e.dx * e.len * k, y: Y(e.a) + e.dy * e.len * k, n, who: any(yr.y < 1890 ? OLDER : CROWD) }); continue; } used.add(n); things.push({ x: X(n), y: Y(n), n, who: any(yr.y < 1890 ? OLDER : CROWD) }); }
      let tour = 0, from = best[0]; for (const t of [...things, ...(goal ? [goal] : [])]) { tour += long(way(from, t.n) || [from]); from = t.n; } full = 7 + yr.n * .7 + tour / yr.top / 60 * Math.max(1.35, 1.75 - turn * .025);
    }
    clock = Math.min(99, (turn ? Math.min(clock, 12) : 0) + full); full = clock; cx = x; cy = y; on = nearest(x, y); dots = []; if (yr.by !== 'tram') route(aim());
  }
  function close() { // and ends
    const won = 20 + Math.min(20, Math.round(clock / 2)); m.add(won); done = 110; note('+' + won, 'l'); m.beep([523, 659, 784, 1047], .08, 'triangle'); for (let i = 0; i < 22; i++) bits.push([x, y, (Math.random() - .5) * 3, (Math.random() - .5) * 3, any(['r', 'y', 'l', 's', 'p']), 50]);
  }
  function wreck(c) { if (hit > 0) return; hit = 46; v *= .25; clock = Math.max(.5, clock - 2); note('-2 S', 'p'); said = { s: any(HIT[yr.jam]), t: 70, c }; m.beep(yr.jam === 'goose' ? [520, 390, 520] : [170, 120], .08, yr.jam === 'goose' ? 'square' : 'sawtooth'); for (let i = 0; i < 8; i++) bits.push([x, y, (Math.random() - .5) * 2, (Math.random() - .5) * 2, 'o', 20]); }
  function crowd() { // geese, carts or cars, whatever was in the way that year
    const n = Math.min(14, (tall ? 6 : 8) + lap * 3), pace = { goose: .16, cart: .34, car: .7 }[yr.jam]; jam = jam.filter((c) => Math.hypot(c.x - x, c.y - y) < 215); if (jam.length < n && m.t % 9 === 0) { const g = Math.random() * TAU, q = nearest(x + Math.cos(g) * 165, y + Math.sin(g) * 165, 60); if (q && q.e.c && !jam.some((c) => Math.hypot(c.x - q.x, c.y - q.y) < 20)) jam.push({ e: q.e, t: q.t, d: any([1, -1]), c: any(['b', 'a', 'r', 'y', 'l', 'v']), v: pace * (.7 + Math.random() * .6), x: q.x, y: q.y }); }
    for (const c of jam) {
      const ahead = jam.some((q) => q !== c && q.e === c.e && q.d === c.d && (q.t - c.t) * c.d > 0 && (q.t - c.t) * c.d < 15) || Math.abs(c.x + c.e.dx * c.d * 12 - x) < 7 && Math.abs(c.y + c.e.dy * c.d * 12 - y) < 7; if (!ahead) c.t += c.v * c.d;
      if (c.t < 0 || c.t > c.e.len) { const k = c.t < 0 ? c.e.a : c.e.b, o = NEXT[k].filter(([, e]) => e.c && e !== c.e), [, e] = o.length ? any(o) : [0, c.e]; c.e = e; c.d = e.a === k ? 1 : -1; c.t = e.a === k ? 0 : e.len; }
      const k = c.e.w / 4; c.x = X(c.e.a) + c.e.dx * c.t - c.e.dy * c.d * k; c.y = Y(c.e.a) + c.e.dy * c.t + c.e.dx * c.d * k; if (Math.hypot(c.x - x, c.y - y) < (yr.by === 'foot' || yr.by === 'scooter' ? 5.5 : 7)) wreck(c);
    }
  }
  function take(t) { things.splice(things.indexOf(t), 1); got++; m.add(5); m.beep([500 + got * 60, 640 + got * 60], .05, 'triangle'); if (yr.follow) tail.push(t.who); if (yr.thing === 'lamp') lit.push([t.x, t.y]); const n = aim(); if (n) route(n); else close(); }
  function tram(brake) { // on rails there's only going and stopping
    v = Math.max(0, Math.min(yr.top, v + (brake ? -.045 : .025))); s = Math.min(LINE.len - 2, s + v); [x, y, a] = rail(s); const t = things[0]; if (!t) return; if (Math.abs(s - t.s) < 15 && v < .12) { v = 0; if (++t.in > 26 || (t.in ||= 1, false)) { const neat = Math.abs(s - t.s) < 5; things.shift(); got++; m.add(neat ? 12 : 6); note(neat ? L('RIGHT ON THE LINE +12', 'LA FIX +12') : '+6', neat ? 'l' : 'y'); m.beep([784, 659], .09, 'triangle'); if (!things.length) close(); } } else if (s > t.s + 24) { things.shift(); clock = Math.max(.5, clock - 3); said = { s: L('HEY! WE WERE WAITING!', 'BĂI! NOI AȘTEPTAM!'), t: 90 }; note('-3 S', 'p'); m.beep([170, 120], .09, 'sawtooth'); if (!things.length) close(); }
  }
  return {
    start() { turn = m.demo ? any([1, 3, 4, 7]) % YEARS.length : 0; clock = 0; steps = 0; open(); },
    touch(kind, id, tx, ty) { if (kind === 'off') { hand = null; return; } if (kind === 'down' && card > 0 && card < 150) card = 1; if (kind === 'down' || hand && hand.id === id && kind === 'move') hand = { id, x: tx, y: ty }; else if (kind === 'up' && hand?.id === id) hand = null; },
    press(k) { if (k === 'fire' && card > 0 && card < 150) card = 1; },
    auto() { // follows the dots, and slows down for a corner or a stop
      for (const k of ['left', 'right', 'down']) m.keys.delete(k); if (card > 0 || done) return; if (yr.by === 'tram') { const t = things[0]; if (t && t.s - s < v * v / .09 + 1 && s < t.s + 12) m.keys.add('down'); return; }
      let i = dots.findIndex((p) => Math.hypot(p[0] - x, p[1] - y) > 9 + v * 4); if (i < 0) i = dots.length - 1; const p = dots[i], q = turnTo(a, Math.atan2(p[1] - y, p[0] - x)); if (Math.abs(q) > .1) m.keys.add(q < 0 ? 'left' : 'right'); if (Math.abs(q) > .9 && v > .6) m.keys.add('down');
    },
    step() {
      notes = notes.filter((n) => { n.y += .3; return --n.t > 0; }); bits = bits.filter((b) => { b[0] += b[2]; b[1] += b[3]; return --b[5] > 0; }); if (said && --said.t <= 0) said = null; if (hit) hit--; if (m.ended) return;
      if (card > 0) { card--; return; } if (done) { if (--done === 0) { turn++; open(); } return; }
      clock -= 1 / 60; if (clock <= 0) { const n = turn % YEARS.length; m.over(L(`You got stuck in ${yr.y}. ${turn ? turn + (turn > 1 ? ' years are' : ' year is') + ' behind you.' : 'It was only the first one.'}`, `Rămăseși în ${yr.y}. ${turn ? (turn > 1 ? 'Trecuși prin ' + turn + ' ani.' : 'Trecuși printr-un singur an.') : 'Și era abia primul.'}`)); return; } if (clock < 8 && Math.ceil(clock) !== beat) { beat = Math.ceil(clock); m.beep([660], .03); }
      let want = 0, brake = m.keys.has('down'); if (yr.by === 'tram') { tram(brake || !!hand || m.keys.has('fire')); on = nearest(x, y); name(); cam(); return; }
      // point it with a finger, or turn it with the keys. Left alone it keeps to the street
      if (hand) { const hx = hand.x - (x - cx + m.w / 2), hy = hand.y - (y - cy + m.h / 2), d = Math.hypot(hx, hy); if (d < 9) brake = true; else want = Math.max(-1, Math.min(1, turnTo(a, Math.atan2(hy, hx)) * 3)); } else want = (m.keys.has('right') ? 1 : 0) - (m.keys.has('left') ? 1 : 0);
      on = nearest(x, y); const off = !on || on.d > 1.5, top = yr.top * (off ? .5 : on.e.c ? .9 + on.e.c * .05 : yr.by === 'foot' ? 1 : .7); v += brake ? -.09 : v < top ? .035 : -.05; v = Math.max(brake ? 0 : .1, v);
      if (!want && on) { const r = Math.atan2(on.e.dy, on.e.dx), q = Math.abs(turnTo(a, r)) < Math.PI / 2 ? r : r + Math.PI, d = turnTo(a, q), side = (x - on.x) * -Math.sin(q) + (y - on.y) * Math.cos(q); if (Math.abs(d) < .75) a += Math.max(-.05, Math.min(.05, (d - Math.max(-.35, Math.min(.35, (side - on.e.w / 5) * .06))) * .2)); }
      a += want * (yr.by === 'foot' ? .1 : .068) * Math.min(1, v + .35); x += Math.cos(a) * v; y += Math.sin(a) * v; steps += v; if (off && m.t % 6 === 0 && v > .3) bits.push([x, y + 3, 0, 0, 'u', 24]);
      x = Math.max(4, Math.min(MAP.size[0] / S - 4, x)); y = Math.max(4, Math.min(MAP.size[1] / S - 4, y)); trail.unshift([x, y]); trail.length = Math.min(trail.length, 90); name(); cam(); crowd();
      let at = -1, near = 1e9; for (let i = 0; i < Math.min(dots.length, 26); i++) { const d = Math.hypot(dots[i][0] - x, dots[i][1] - y); if (d < near) { near = d; at = i; } } if (near < 14 && at > 0) dots.splice(0, at); else if (near > 34 && m.t - asked > 45) { const n = aim(); if (n) route(n); }
      for (const t of [...things]) if (Math.hypot(t.x - x, t.y - y) < 12) { take(t); return; } if (!things.length && goal && Math.hypot(X(goal.n) - x, Y(goal.n) - y) < 13) close();
    },
    draw() {
      const ox = Math.round(m.w / 2 - cx), oy = Math.round(m.h / 2 - cy), x0 = -ox, y0 = -oy, seen = [...around(x0 - 8, y0 - 8, x0 + m.w + 8, y0 + m.h + 8)], inside = (px, py, k = 0) => px > -k && py > -k && px < m.w + k && py < m.h + k; R(0, 0, m.w, m.h, yr.ground);
      const C = yr.big ? 18 : 15; for (let i = Math.floor(x0 / C); i <= (x0 + m.w) / C; i++) for (let j = Math.floor(y0 / C); j <= (y0 + m.h) / C; j++) { const q = ((i * 73856093 ^ j * 19349663) >>> 0) % 11, px = i * C + ox, py = j * C + oy; if (q < yr.roofs) { const w = (yr.big ? 9 : 6) + q % 4, h = (yr.big ? 7 : 5) + q * 5 % 5; R(px + 2, py + 3, w, h, 'rgba(8,8,30,.45)'); R(px + 1, py + 1, w, h, yr.roof[q % yr.roof.length]); if (yr.big) { if ((i + j) % 3 === 0) R(px + 3, py + 3, 2, 2, 'w'); } else R(px + 1, py + 1 + (h >> 1), w, 1, 'rgba(8,8,30,.3)'); } else if (q === 9 && !yr.big) { R(px + 4, py + 4, 5, 5, 'f'); R(px + 5, py + 3, 3, 3, 'g'); } } // roofs, and trees while there was room
      for (const z of PARKS) fill(z, ox, oy, yr.y < 1903 ? '#2b5a3a' : '#1f6a43'); for (const z of WATER) fill(z, ox, oy, 'b'); const old = yr.y < 1890; for (const e of seen) lay(e, ox, oy, e.w + 2, 'rgba(12,14,40,.55)'); for (const e of seen) lay(e, ox, oy, e.w, yr.road[e.c]); if (!old && yr.y > 1950) for (const e of seen) if (e.c > 1) for (let t = 4; t < e.len; t += 9) R(X(e.a) + e.dx * t + ox - .5, Y(e.a) + e.dy * t + oy - .5, 1, 1, 'w');
      if (yr.y >= 1987) for (const z of RAILS) if (z.x1 > x0 && z.x0 < x0 + m.w && z.y1 > y0 && z.y0 < y0 + m.h) for (let i = 2; i < z.p.length; i += 2) { const px = z.p[i - 2], py = z.p[i - 1], d = Math.hypot(z.p[i] - px, z.p[i + 1] - py) || 1, nx = -(z.p[i + 1] - py) / d * 2, ny = (z.p[i] - px) / d * 2; for (let t = 0; t < d; t += 1) { const qx = px + (z.p[i] - px) * t / d + ox, qy = py + (z.p[i + 1] - py) * t / d + oy; if (inside(qx, qy)) { R(qx + nx, qy + ny, 1, 1, 'a'); R(qx - nx, qy - ny, 1, 1, 'a'); } } }
      if (yr.by !== 'tram') for (let i = 1; i < dots.length; i++) { const [px, py] = dots[i]; if (inside(px + ox, py + oy)) R(px + ox - 1, py + oy - 1, 2, 2, (i - (m.t >> 3)) % 5 === 0 ? 'o' : 'y'); }
      for (const t of things) { const px = t.x + ox, py = t.y + oy; if (inside(px, py, 20)) item(t, px, py); } if (goal && inside(X(goal.n) + ox, Y(goal.n) + oy, 40)) end(X(goal.n) + ox, Y(goal.n) + oy);
      for (const b of bits) R(b[0] + ox, b[1] + oy, 2, 2, b[4]); for (const c of jam) { const px = c.x + ox, py = c.y + oy; if (inside(px, py, 16)) one(c, px, py); }
      tail.forEach((w, i) => { const p = trail[Math.min(trail.length - 1, 9 + i * 8)]; if (p) m.put(SPRITE[w], p[0] + ox - 5, p[1] + oy - 14 - ((steps / 5 + i | 0) % 2), Math.cos(a) < 0); }); if (!(hit > 0 && hit % 20 < 6)) me(x + ox, y + oy);
      if (yr.dark) { night(ox, oy); for (const t of things) if (inside(t.x + ox, t.y + oy, 20)) item(t, t.x + ox, t.y + oy); } for (const [px, py] of lit) lamp(px + ox, py + oy, true);
      const n = yr.by === 'tram' ? null : aim(); if (n && !done) { const gx = (n.x ?? X(n.n)) + ox, gy = (n.y ?? Y(n.n)) + oy; if (gx < 6 || gx > m.w - 6 || gy < TOP + 6 || gy > BASE - 6) { const q = Math.atan2(gy - (y + oy), gx - (x + ox)); for (let i = 0; i < 4; i++) R(x + ox + Math.cos(q) * (20 + i * 2) - (3 - i) / 2 - .5, y + oy + Math.sin(q) * (20 + i * 2) - (3 - i) / 2 - .5, 4 - i, 4 - i, n === goal ? 'r' : 'l'); } }
      if (said) tag(said.s, said.c ? said.c.x + ox : x + ox, (said.c ? said.c.y : y) + oy - 31, 'o'); notes.forEach((q, i) => tag(q.s, x + ox, y + oy - 22 - q.y - i * 9, q.c));
      R(0, 0, m.w, TOP, 'k'); m.text(String(yr.y), 4, 4, 'y'); const f = Math.max(0, Math.min(1, clock / full)), W = m.w - 54; R(24, 5, W, 4, 'i'); R(24, 5, W * f, 4, clock < 8 ? 'r' : clock < 16 ? 'y' : 'l'); m.text(String(Math.max(0, Math.ceil(clock))) + ' S', m.w - 25, 4, clock < 8 ? 'p' : 'o');
      if (!card && !done) { const q = things.length ? `${got}/${yr.n}` : goal?.name; if (q) { const w = width(q); R(m.w / 2 - w / 2 - 4, TOP, w + 8, 10, 'k'); m.centre(q, TOP + 2, things.length ? 'l' : 'y'); } if (!m.demo && !turn && clock > full - 7) { const h = L('POINT WHERE TO GO, FOLLOW THE DOTS', 'ARATĂ ÎNCOTRO, URMĂREȘTE PUNCTELE'), r = wrap(h, m.w / 4 - 4 | 0); R(0, BASE - 4 - r.length * 8, m.w, r.length * 8 + 4, 'k'); r.forEach((l, i) => m.centre(l, BASE - 1 - (r.length - i) * 8, 'y')); } if (yr.by === 'tram' && things.length && !got) { const h = L('HOLD TO BRAKE', 'ȚINE APĂSAT CA SĂ FRÂNEZI'); R(m.w / 2 - width(h) / 2 - 4, BASE - 13, width(h) + 8, 11, 'k'); m.centre(h, BASE - 10, 'y'); } }
      if (plate.s) { const t = (old ? L('TODAY ', 'AZI ') : '') + plate.s.toUpperCase(), k = width(t); R(0, BASE, m.w, 13, 'k'); if (k + 10 <= m.w) { R(m.w / 2 - k / 2 - 5, BASE + 1, k + 10, 11, 'o'); R(m.w / 2 - k / 2 - 4, BASE + 2, k + 8, 9, 'b'); m.centre(t, BASE + 4, 'o'); } else m.text(t, m.w - (m.t - plate.t) / 2 % (k + m.w), BASE + 4, 'o'); }
      if (done) { const w = width(yr.end) + 12; R(m.w / 2 - w / 2, m.h / 2 + 22, w, 13, 'k'); R(m.w / 2 - w / 2, m.h / 2 + 22, w, 1, 'y'); R(m.w / 2 - w / 2, m.h / 2 + 34, w, 1, 'y'); m.centre(yr.end, m.h / 2 + 26, 'o'); }
      if (card > 0 && !m.demo) { const r = wrap(yr.job, tall ? 30 : 40), h = 44 + r.length * 9, py = Math.round(m.h / 2 - h / 2) - 16; R(0, py, m.w, h, 'k'); for (let i = 0; i < m.w; i += 6) { R(i, py + 2, 3, 2, 'm'); R(i + 3, py + 3, 2, 2, 'y'); R(i, py + h - 5, 3, 2, 'm'); R(i + 3, py + h - 4, 2, 2, 'y'); } m.centre(String(yr.y), py + 11, 'y', 4); r.forEach((l, i) => m.centre(l, py + 38 + i * 9, 'o')); }
    },
  };
  function name() { if (on && on.d < 1.5 && on.e.name >= 0 && MAP.names[on.e.name] !== plate.s && Math.abs(Math.sin(a - Math.atan2(on.e.dy, on.e.dx))) < .5) plate = { s: MAP.names[on.e.name], t: m.t }; }
  function cam() { cx += (x + Math.cos(a) * v * 15 - cx) * .07; cy += (y + Math.sin(a) * v * 15 - cy) * .07; }
  function wrap(t, n) { const out = ['']; for (const w of t.split(' ')) { const l = out.length - 1; if (out[l] && out[l].length + w.length >= n) out.push(w); else out[l] += (out[l] ? ' ' : '') + w; } return out; }
  function tag(t, px, py, c) { const w = width(t), q = Math.max(3, Math.min(m.w - w - 3, px - w / 2)), z = Math.max(TOP + 12, py); R(q - 2, z - 2, w + 4, 9, 'k'); m.text(t, q, z, c); }
  function spin(rows, px, py, q, tint) { const r = facing(rows, q, tint); m.put(r, px - (r.length - 1) / 2, py - (r.length - 1) / 2); }
  function me(px, py) {
    const by = yr.by, back = Math.cos(a) < 0, hop = v > .2 ? (steps / 4 | 0) % 2 : 0; R(px - 4, py + 2, 9, 2, 'rgba(8,8,30,.4)');
    if (by === 'foot') { m.put(SPRITE[yr.who], px - 5, py - 14 - hop, back); if (yr.y === 1475) { R(px + (back ? -8 : 4), py - 6 - hop, 5, 4, 'w'); R(px + (back ? -6 : 6), py - 3 - hop, 2, 2, 'r'); } } else if (by === 'scooter') { R(px - 6, py + 1, 13, 2, 'k'); R(px + (back ? -6 : 6), py - 8, 1, 10, 'a'); R(px - 6, py + 2, 3, 3, 'k'); R(px + 4, py + 2, 3, 3, 'k'); m.put(SPRITE[yr.who], px - 5, py - 15, back); }
    else if (by === 'tram') for (let i = 2; i >= 0; i--) { const [qx, qy, q] = rail(s - i * 13); spin(RIDE.wagon, qx - x + px, qy - y + py, q); } else spin(RIDE[by], px, py, a);
  }
  function one(c, px, py) { const q = Math.atan2(c.e.dy * c.d, c.e.dx * c.d); if (yr.jam === 'goose') { const l = Math.cos(q) < 0; if (c.c === 'r') m.put(PIG, px - 3, py - 3, l); else for (let i = 0; i < 3; i++) m.put(GOOSE, px - 5 + i * 4, py - 4 + (i % 2) * 3 - ((m.t >> 4) + i) % 2, l); } else spin(yr.jam === 'cart' ? RIDE.cart : RIDE.car, px, py, q, c.c); }
  function ring(px, py, c, r = 10) { for (let i = 0; i < 12; i++) { const q = i / 12 * TAU + m.t / 40, k = r + Math.sin(m.t / 10); R(px + Math.cos(q) * k - 1, py + Math.sin(q) * k - 1, 2, 2, c); } }
  function item(t, px, py) {
    const up = Math.round(Math.sin(m.t / 12 + px) * 1.5); if (yr.thing === 'stop') { ring(px, py, 'l', 13); for (let i = 0; i < t.w; i++) m.put(SPRITE[CROWD[(i * 3 + t.w) % CROWD.length]], px - 14 + i * 6, py - 20 + i % 2 * 2); return; } if (yr.thing === 'lamp') { lamp(px, py, false); return; } ring(px, py, 'l');
    if (yr.thing === 'brick') { R(px - 5, py - 4 + up, 11, 9, 'k'); R(px - 4, py - 3 + up, 4, 3, 'm'); R(px + 1, py - 3 + up, 4, 3, 'm'); R(px - 4, py + 1 + up, 2, 3, 'm'); R(px - 1, py + 1 + up, 4, 3, 'm'); R(px + 4, py + 1 + up, 1, 3, 'm'); } else if (yr.thing === 'panel') { R(px - 6, py - 5 + up, 13, 11, 'k'); R(px - 5, py - 4 + up, 11, 9, 'w'); R(px - 3, py - 2 + up, 3, 4, 'n'); R(px + 2, py - 2 + up, 3, 4, 'n'); } else if (yr.thing === 'covrig') { R(px - 3, py - 4 + up, 7, 9, 'k'); R(px - 4, py - 3 + up, 9, 7, 'k'); R(px - 2, py - 3 + up, 5, 7, 'y'); R(px - 3, py - 2 + up, 7, 5, 'y'); R(px - 1, py - 1 + up, 3, 3, 'k'); } else { m.put(SPRITE[t.who], px - 5, py - 14 - (m.t >> 4) % 2); if (yr.thing === 'fan') { R(px - 7, py - 18, 15, 4, 'k'); R(px - 6, py - 17, 7, 2, 'o'); R(px + 1, py - 17, 6, 2, 'b'); } }
  }
  function end(px, py) {
    if (!things.length) ring(px, py, 'r', 13); if (yr.tree) { R(px - 1, py - 8, 3, 10, 'u'); for (const [i, j, w] of [[-8, -20, 17], [-10, -16, 21], [-7, -24, 14], [-8, -12, 17]]) R(px + i, py + j, w, 5, 'f'); R(px - 6, py - 22, 7, 4, 'g'); m.put(SPRITE.caroler, px - 4, py - 25); R(px + 5, py - 18, 5, 4, 'w'); return; }
    if (yr.y === 1967) { const h = 8 + got * 7; R(px - 9, py - h, 19, h + 2, 'k'); R(px - 8, py - h + 1, 17, h, 'w'); for (let j = 0; j < got * 2 + 1; j++) for (let i = 0; i < 4; i++) R(px - 6 + i * 4, py - h + 3 + j * 4, 2, 2, (i + j) % 3 ? 'n' : 'y'); return; }
    R(px - 1, py - 18, 2, 19, 'k'); const f = (m.t >> 4) % 2; R(px + 1, py - 18, 10, 7, 'k'); if (yr.y < 1848) { R(px + 1, py - 17 + f, 5, 5, 'r'); R(px + 6, py - 16, 3, 3, 'r'); return; } R(px + 1, py - 17 + f, 3, 5, 'b'); R(px + 4, py - 17, 3, 5, 'y'); R(px + 7, py - 17 + f, 3, 5, 'r'); // a flag
  }
  function lamp(px, py, burning) { if (!burning) ring(px, py, 'l', 8); R(px, py - 12, 1, 13, 'k'); R(px - 2, py - 16, 5, 5, 'k'); R(px - 1, py - 15, 3, 3, burning ? 'w' : 'a'); if (burning) R(px - 1, py - 15, 2, 2, 'o'); }
  function night(ox, oy) { // dark, apart from the carriage's own light and the lamps that are on
    const L2 = [[x + ox, y + oy, 34], ...lit.map(([px, py]) => [px + ox, py + oy, 44])]; for (let yy = TOP; yy < BASE; yy += 3) { let from = 0; const cut = []; for (const [px, py, r] of L2) { const d = r * r - (yy - py) ** 2; if (d > 0) cut.push([px - Math.sqrt(d), px + Math.sqrt(d)]); } cut.sort((p, q) => p[0] - q[0]); for (const [p, q] of cut) { if (p > from) R(from, yy, Math.round(p) - from, 3, 'rgba(6,8,34,.72)'); from = Math.max(from, Math.round(q)); } if (from < m.w) R(from, yy, m.w - from, 3, 'rgba(6,8,34,.72)'); }
  }
  function lay(e, ox, oy, w, c) { const n = Math.max(1, Math.ceil(e.len / Math.max(2, w * .3))), ax = X(e.a) + ox - w / 2, ay = Y(e.a) + oy - w / 2; for (let i = 0; i <= n; i++) { const t = e.len * i / n, px = ax + e.dx * t, py = ay + e.dy * t; if (px > -w && py > -w && px < m.w && py < m.h) { R(px + 1, py, w - 2, w, c); R(px, py + 1, w, w - 2, c); } } }
  function fill(z, ox, oy, c) { if (z.x1 + ox < 0 || z.x0 + ox > m.w || z.y1 + oy < 0 || z.y0 + oy > m.h) return; const p = z.p, n = p.length; for (let yy = Math.max(0, Math.floor(z.y0 + oy)); yy < Math.min(m.h, z.y1 + oy); yy += 2) { const h = yy - oy + .5, l = []; for (let i = 0; i < n; i += 2) { const j = (i + 2) % n, y1 = p[i + 1], y2 = p[j + 1]; if (y1 > h !== y2 > h) l.push(p[i] + (h - y1) / (y2 - y1) * (p[j] - p[i])); } l.sort((q, r) => q - r); for (let i = 1; i < l.length; i += 2) { const q = Math.max(0, l[i - 1] + ox), r = Math.min(m.w, l[i] + ox); if (r > q) R(q, yy, Math.ceil(r - q), 2, c); } } }
}
