import { L } from '../site.js';
import { width } from '../font.js';
// Robert, Paul and Alin can't agree on who's the most Orthodox, so they settle it like in 1992.
// Nobody gets hurt, they only run out of patience. Bunica was in church at six and she's the last boss.
const RING = 208, SIDE = 54; // a phone held sideways gets a column of buttons on each side of the ring
export const size = (tall, thumbs) => (tall ? [144, 196] : [RING + (thumbs ? SIDE * 2 : 0), 136]);
const WHO = ['robert', 'paul', 'alin'];
const F = {
  robert: {
    name: 'ROBERT', one: L('COFFEE', 'CAFEA'), two: L('FLASH', 'BLIȚ'), shirt: 'o', over: 'n', legs: 'i', sleeve: 'o',
    head: ['..uuuuuuu..', '.uuuuuuuuu.', '.uuuuuuccc.', '.uuucccccc.', '.uucccckck.', '.uccccccccc', '.uuccccccc.', '.uuuuuuuuu.', '..uuuurruu.', '..uuuuuuuu.', '...uuuuuu..'],
    say: L(['COFFEE IS FASTING FOOD, BROTHER', 'I PHOTOGRAPHED EVERY MONASTERY'], ['CAFEAUA E DE POST, FRATE', 'EU AM POZE DE LA TOATE MĂNĂSTIRILE']),
  },
  paul: {
    name: 'PAUL', one: L('DOGS', 'CÂINII'), two: 'BLUE SCREEN', shirt: 'g', over: 'f', legs: 'b', sleeve: 'g',
    head: ['...tttttt..', '..ttcwwccc.', '.ttccccccc.', '.tcccccccc.', '.tccccckck.', '.cccccccccc', '.ccccccccc.', '.ccccccccc.', '..ccccrrc..', '..cccccccc.', '...cccccc..'],
    say: L(['EVEN MY DOGS FAST ON FRIDAYS', 'I KEEP THE CALENDAR IN GIT'], ['LA MINE ȘI CÂINII ȚIN VINEREA', 'EU ȚIN CALENDARUL ÎN GIT']),
  },
  alin: {
    name: 'ALIN', one: L('CAKE', 'TORT'), two: L('HAIR FROM TURKEY', 'PĂR DIN TURCIA'), shirt: 'o', over: 'm', legs: 'k', sleeve: 'o',
    head: ['...cccccc..', '..cccwwccc.', '.ccccccccc.', '.uuccccccc.', '.uuucccccc.', '.uuuccckck.', '.uucccccccc', '..cccccccc.', '..cccccccc.', '..ccccrrc..', '...cccccc..'],
    say: L(['I MAKE A FASTING TIRAMISU', 'I BAKED FOR THE WHOLE PARISH'], ['EU FAC TIRAMISU DE POST', 'EU FĂCUI PRĂJITURI LA TOT HRAMUL']),
  },
  bunica: {
    name: 'BUNICA', one: L('SLIPPER', 'PAPUCUL'), two: L('SINCE SIX', 'DE LA ȘASE'), shirt: 'n', over: 'y', legs: 'm', sleeve: 'o',
    head: ['..rrrrrrr..', '.rrryrryrr.', '.rryrrrrrrr', '.rrrrcccccr', '.rrrcccccc.', '.rrccckckc.', '.rrcccccccc', '.rrccccccc.', '.rrrccrrcr.', '..rrrccrr..', '...rrrrr...'],
    say: L(['I WAS IN CHURCH AT SIX, DEARS', 'HAVE YOU EVEN EATEN TODAY?'], ['EU ERAM LA BISERICĂ LA ȘASE, MAMĂ', 'VOI MÂNCARĂȚI CEVA AZI?']),
  },
};
// Alin after Istanbul
const GROWN = ['..uuuuuuu..', '.uuuuuuuuu.', '.uuuuuuuuu.', '.uuuuuuuuu.', '.uuucccccc.', '..cccccccc.', '.cccccckck.', '.cccccccccc', '.ccccccccc.', '..ccccrrc..', '...cccccc..'];

export function make(m) {
  const tall = m.h > m.w, sides = !tall && m.w > RING, pads = tall || sides, W0 = tall ? m.w : RING, ox = sides ? SIDE : 0, H = tall ? 132 : m.h, G = H - 12, lit = new Map(), R = m.rect.bind(m);
  const centre = (q, y, c = 'o', k = 1) => m.text(q, (W0 - width(q, k)) / 2, y, c, k);
  let mode, sel, me, foe, order, at, lives, clock, t, shots, bits, notes, flash, photo, shake, queue, loop, bot, big, stars;
  const say = (s, c = 'y', n = 70) => { big = { s, c, n }; };
  const note = (s, x, y, c = 'o') => notes.push([s, x, y, 46, c]);
  const spray = (x, y, c, n = 9) => { for (let i = 0; i < n; i++) bits.push([x, y, (Math.random() - .5) * 3.4, -Math.random() * 2.8, c, 24]); };
  const man = (id, x, d, ai) => ({ id, ...F[id], x, z: 0, vx: 0, vz: 0, d, hp: 100, seen: 100, post: 30, act: '', a: 0, chain: 0, last: -99, stun: 0, cool: 0, slow: 0, frozen: 0, dizzy: 0, pulled: 0, block: false, walk: 0, hair: 0, grown: false, ai, plan: { guard: 0, dir: 0 }, think: 0 });
  // who's next after you pick, and it gets harder every time round
  const next = () => order[at % order.length], level = () => 1.2 + at * .6 + (next() === 'bunica' ? .5 : 0);
  function face() {
    me = man(me.id, W0 * .28, 1, false); foe = man(next(), W0 * .72, -1, true);
    shots = []; bits = []; notes = []; flash = 0; photo = null; clock = 3600; mode = 'talk'; t = 0; big = null; queue = null; lit.clear();
  }
  function pick(i) { sel = i; me = { id: WHO[i] }; order = [...WHO.filter((w) => w !== WHO[i]), 'bunica']; at = loop = 0; lives = 3; m.beep([440, 660], .07); face(); }

  function hurt(who, by, n, push, low, stun = 16) {
    if (who.act === 'ko' || mode !== 'fight') return false;
    if (by.ai) n *= Math.min(1.2, .6 + level() * .08);
    const guarded = who.block && !who.z && !who.stun && !who.frozen && !low;
    if (guarded) { who.hp -= n * .15; who.vx = push * .5; who.post = Math.min(100, who.post + 5); note(L('BLOCK', 'BLOC'), who.x - 8, G - 52, 'a'); m.beep(180, .04); spray(who.x + who.d * 8, G - 24, 'a', 4); } else {
      who.hp -= n; who.vx = push; who.act = 'hit'; who.a = 0; who.stun = stun; who.post = Math.min(100, who.post + n * .9); by.post = Math.min(100, by.post + n * .7);
      shake = n > 9 ? 8 : 4; spray(who.x, G - 26 - who.z, 'y', 6 + (n / 2 | 0)); m.beep(n > 9 ? [160, 110, 80] : [230, 150], .045, 'sawtooth'); if (by === me) m.add();
    }
    if (who.hp <= 0) { who.hp = 0; who.act = 'ko'; who.a = 0; who.stun = who.frozen = 0; who.vx = push * 1.3; who.vz = 2.6; who.z = .1; finish(who === foe); }
    return !guarded;
  }
  function finish(won) {
    mode = 'end'; t = 0; shots = []; const w = won ? me : foe; w.act = 'win'; w.a = 0; w.stun = w.frozen = 0;
    say(L('MORE ORTHODOX: ', 'MAI ORTODOX: ') + w.name, won ? 'y' : 'p', 200);
    if (won) { m.add(10 + Math.round(me.hp / 10) + loop * 5 + (foe.id === 'bunica' ? 10 : 0)); m.beep([523, 659, 784, 1046], .09); } else { lives--; m.beep([300, 240, 180], .12); }
  }

  // ---- what a fighter can do
  function begin(f, what) {
    if (what === 'two' && f.post < 100) { if (f === me && !bot) { note(L('KEEP FASTING', 'MAI ȚINE POST'), f.x - 20, G - 54, 'w'); m.beep(120, .05); } return false; }
    if (what === 'one' && f.cool) return false;
    f.act = f.z && what === 'fire' ? 'kick' : what; f.a = 0; f.block = false; f.did = false;
    if (what === 'fire') { f.chain = m.t - f.last < 34 ? f.chain % 3 + 1 : 1; f.last = m.t; m.beep(300 + f.chain * 60, .03); }
    if (what === 'one') { f.cool = 84; note(f.one, f.x - 10, G - 56 - f.z, 'w'); }
    if (what === 'two') { f.post = 0; say(f.id === 'alin' ? L('ISTANBUL AND BACK!', 'ISTANBUL, DUS-ÎNTORS!') : f.two + '!', 'y', 50); m.beep([400, 600, 900], .06); }
    return true;
  }
  const MOVE = {
    fire(f, o, gap, front) { const third = f.chain === 3; if (f.a === 5 && front && gap < 27 && o.z < 24) hurt(o, f, third ? 9 : 5, f.d * (third ? 3.4 : 1), false, third ? 24 : 15); return f.a > (third ? 20 : 12); },
    kick(f, o, gap) { if (!f.did && gap < 25 && Math.abs(o.z - f.z) < 34 && f.a > 2) { f.did = true; hurt(o, f, 8, f.d * 2.2, false, 20); } return !f.z && f.a > 3; },
    one(f, o, gap) {
      if (f.a === 12) {
        const s = { by: f, x: f.x + f.d * 12, d: f.d, t: 0, vy: 0 };
        if (f.id === 'paul') { shots.push({ ...s, k: 'dog', y: 0, vx: 2.1 }); m.beep([520, 420], .05); }
        if (f.id === 'robert') { shots.push({ ...s, k: 'cup', y: 26 + f.z, vx: 2.5, vy: .5 }); m.beep(700, .04); }
        if (f.id === 'alin') { shots.push({ ...s, k: 'cake', y: 30 + f.z, vx: Math.max(40, gap) / 44, vy: 2.0 }); m.beep([330, 440], .05); }
        if (f.id === 'bunica') { shots.push({ ...s, k: 'shoe', y: 24, vx: 3 }); m.beep([880, 700], .04); }
      }
      return f.a > 24;
    },
    two(f, o, gap, front) {
      if (f.id === 'robert' && f.a === 14) { // you can look away
        flash = 16; m.beep([1400, 2000], .03);
        if ((f.x - o.x) * o.d > 0) { photo = { rows: o.grown ? GROWN : o.head, n: 150 }; hurt(o, f, 10, f.d * 1.5, true, 22); o.dizzy = 170; } else note(L('LOOKED AWAY', 'SE ÎNTOARSE'), o.x - 20, G - 54);
      }
      if (f.id === 'paul' && f.a === 16) { hurt(o, f, 4, 0, true, 0); if (o.act !== 'ko') { o.act = ''; o.stun = 0; o.frozen = 105; } m.beep([200, 200, 90], .12); }
      if (f.id === 'alin') { f.grown = true; f.hair = f.a < 34 ? Math.min(1, f.a / 16) : Math.max(0, 1 - (f.a - 34) / 14); if (f.a === 15 && front && gap < 122 && hurt(o, f, 17, 0, true, 44)) o.pulled = 26; }
      if (f.id === 'bunica' && f.a % 18 === 12 && f.a < 50) { for (const d of [-1, 1]) shots.push({ by: f, k: 'wave', x: f.x + d * 8, y: 0, d, vx: 2, vy: 0, t: 0 }); shake = 5; m.beep([660, 660], .05); }
      const long = { robert: 30, paul: 26, alin: 48, bunica: 62 }[f.id]; if (f.a > long) f.hair = 0; return f.a > long;
    },
  };
  // the computer's side, sharper the further you get
  function brain(f, o, sharp) {
    const gap = Math.abs(o.x - f.x), to = Math.sign(o.x - f.x) || 1, r = Math.random(), p = f.plan, react = Math.min(.92, .16 + sharp * .11); p.jump = false; p.act = null;
    const s = shots.find((q) => q.by !== f && Math.abs(q.x - f.x) < 36 && Math.sign(f.x - q.x) === q.d && !q.noticed);
    if (s) { s.noticed = true; if (r < react) { if (s.k === 'dog' || s.k === 'wave') p.jump = true; else p.guard = 16; } }
    if ((o.act === 'fire' || o.act === 'kick') && o.a === 1 && gap < 34 && r < react * .8) p.guard = 16;
    if (p.guard > 0) { p.guard--; p.dir = 0; return p; }
    if (--f.think > 0) return p;
    f.think = Math.max(5, 20 - sharp * 1.6) * (.7 + Math.random() * .7) | 0; p.dir = 0;
    if (Math.random() < Math.max(.04, .42 - sharp * .05)) return p; // lost in thought
    if (f.post >= 100 && r < .5 && gap < (f.id === 'alin' ? 110 : f.id === 'paul' ? 60 : 999)) p.act = 'two';
    else if (gap < 27) { if (r < .7) p.act = 'fire'; else if (r < .84) p.dir = -to; else p.guard = 12; } else if (!f.cool && gap > 40 && r < .3) p.act = 'one';
    else { p.dir = r > .9 ? -to : to; if (r > .72 && r < .8 && gap < 80) p.jump = true; }
    return p;
  }
  const free = (f) => !f.stun && !f.frozen && !f.act;
  function run(f, o, want) {
    if (f.cool) f.cool--; if (f.slow) f.slow--; if (f.dizzy) f.dizzy--; f.seen += (f.hp - f.seen) * .08; if (mode === 'fight') f.post = Math.min(100, f.post + .07);
    if (f.pulled) { f.pulled--; f.x += (o.x + o.d * 18 - f.x) * .14; }
    if (f.frozen) { f.frozen--; want = {}; } else if (f.stun) { if (!--f.stun && f.act === 'hit') f.act = ''; want = {}; } else if (f.act === 'hit') f.act = '';
    let dir = want.dir || 0; if (f.dizzy) dir = -dir; f.block = false;
    if (free(f) && mode === 'fight') {
      if (!f.z) f.d = Math.sign(o.x - f.x) || f.d;
      const threat = Math.abs(o.x - f.x) < 38 && (o.act === 'fire' || o.act === 'kick') || shots.some((s) => s.by !== f && Math.abs(s.x - f.x) < 34); f.block = !f.z && (!!want.guard || dir === -f.d && threat); // holding back is a block when something's coming
      if (want.act && begin(f, want.act)) dir = 0; else if (want.jump && !f.z) { f.vz = 4.3; f.z = .1; f.vx = dir * 1.5; m.beep(420, .03); } else if (f.z) f.x += dir * .35; else if (!f.block) { const v = dir * (dir === f.d ? 1.25 : .95) * (f.slow ? .45 : 1); f.x += v; f.walk += Math.abs(v); }
    }
    f.x += f.vx; if (f.z) { f.z += f.vz; f.vz -= .23; if (f.z <= 0) { f.z = f.vz = 0; f.vx *= .3; } } else f.vx *= .84;
    if (MOVE[f.act]) { f.a++; if (MOVE[f.act](f, o, Math.abs(o.x - f.x), (o.x - f.x) * f.d > 0) && MOVE[f.act]) f.act = ''; } else if (f.act) f.a++;
    f.x = Math.max(11, Math.min(W0 - 11, f.x));
  }
  function fly(s) {
    s.t++; s.x += s.vx * s.d; s.y += s.vy; if (s.k === 'cup') s.vy -= .045; if (s.k === 'cake') s.vy -= .105; if (s.k === 'shoe') { s.vx -= .055; if (s.vx < 0 && Math.abs(s.x - s.by.x) < 8) s.gone = true; } // it always comes back
    const o = s.by === me ? foe : me, up = s.y - o.z, low = s.k === 'dog' || s.k === 'wave';
    if (!s.hit && Math.abs(s.x - o.x) < 10 && (low ? o.z < 11 : up > -4 && up < 42)) {
      s.hit = true; s.gone = s.k !== 'shoe' && s.k !== 'wave'; const d = s.d * (s.vx < 0 ? -1 : 1);
      if (s.k === 'dog') { hurt(o, s.by, 9, d * 1.6, false, 22); note(L('WOOF', 'HAM'), s.x - 6, G - 20, 'w'); }
      if (s.k === 'cup') { hurt(o, s.by, 9, d * 2); spray(s.x, G - s.y, 'u', 10); }
      if (s.k === 'cake') { if (hurt(o, s.by, 8, d)) o.slow = 130; spray(s.x, G - s.y, 'o', 14); }
      if (s.k === 'shoe') hurt(o, s.by, 8, d * 1.6);
      if (s.k === 'wave') hurt(o, s.by, 8, d * 2, true);
    }
    if (s.y < 0) { s.gone = true; spray(s.x, G - 2, s.k === 'cup' ? 'u' : 'o', 8); } if (s.x < -14 || s.x > W0 + 14 || s.t > 260) s.gone = true;
  }

  // ---- buttons for thumbs
  const PAD = () => {
    const w = W0, y = H + 3; if (sides) return [['up', -52, 38, 50, 42, '^'], ['left', -52, 84, 24, 50, '<'], ['right', -26, 84, 24, 50, '>'], ['one', w + 2, 3, 50, 38, 1], ['two', w + 2, 44, 50, 38, 2], ['fire', w + 2, 85, 50, 49, 0]];
    return tall ? [['left', 3, y + 28, 31, 30, '<'], ['right', 36, y + 28, 31, 30, '>'], ['up', 17, y + 1, 36, 24, '^'], ['one', w - 70, y + 1, 33, 26, 1], ['two', w - 35, y + 1, 32, 26, 2], ['fire', w - 70, y + 30, 67, 28, 0]] : [];
  };
  const under = (x, y) => PAD().find(([, X, Y, W, h]) => x > X - 2 && x < X + W + 2 && y > Y - 2 && y < Y + h + 2)?.[0];

  // ---- drawing
  const line = (x0, y0, x1, y1, w, c) => { const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) / (w > 2 ? 2 : 1))); for (let i = 0; i <= n; i++) R(x0 + (x1 - x0) * i / n - w / 2, y0 + (y1 - y0) * i / n - w / 2, w, w, c); };
  const limbs = (P) => { for (const [a, b, c, d, w] of P) line(a, b, c, d, w + 2, 'k'); for (const q of P) line(...q); };
  const portrait = (rows, x, y, s = 1, flip = false) => rows.forEach((r, j) => [...r].forEach((c, i) => { if (c !== '.') R(x + (flip ? 10 - i : i) * s, y + j * s, s, s, c); }));
  function head(rows, x, y, flip) { rows.forEach((r, j) => { const i0 = r.search(/[^.]/), i1 = 11 - [...r].reverse().join('').search(/[^.]/), a = flip ? 11 - i1 : i0; R(x + a - 1, y + j, i1 - i0 + 2, 1, 'k'); }); R(x + 2, y - 1, 7, 1, 'k'); portrait(rows, x, y, 1, flip); }
  function cam(x, y) { R(x - 6, y - 5, 12, 10, 'k'); R(x - 5, y - 4, 10, 8, 't'); R(x - 5, y - 4, 10, 2, 'k'); R(x - 2, y - 2, 5, 5, 'k'); R(x - 1, y - 1, 3, 3, 's'); R(x + 2, y - 7, 3, 2, 'o'); }
  function dog(x, y, d, k = 0) {
    const c = ['#c98a4b', 'o', 'u'][k], g = (m.t >> 2) % 2, r = (a, b, w, h, q) => R(d > 0 ? x + a : x - a - w, y + b, w, h, q);
    r(-7, -8, 14, 5, c); r(6, -12, 6, 6, c); r(11, -9, 3, 3, c); r(6, -14, 2, 3, 'k'); r(9, -10, 1, 1, 'k'); r(13, -9, 1, 1, 'k'); r(-6 + g, -3, 2, 3, c); r(-3 - g, -3, 2, 3, c); r(2 + g, -3, 2, 3, c); r(5 - g, -3, 2, 3, c); r(-9, -11 + g, 2, 4, c); r(4, -8, 2, 4, 'm');
  }
  const SCENE = {
    robert() {
      R(0, 0, W0, G, '#8a5238'); for (let x = 0; x < W0; x += 11) R(x, 0, 1, G, '#7a4630'); for (let x = 0; x < W0; x += 10) { const c = (x / 10) % 2 ? 'o' : 'i'; R(x, 20, 10, 9, c); R(x + 1, 29, 8, 2, c); }
      R(W0 / 2 - 34, 38, 68, 13, 'w'); centre('HARVEST COFFEE', 42, 'm'); R(10, 60, 44, 3, 'u'); for (let i = 0; i < 5; i++) { R(13 + i * 8, 54, 5, 6, 'o'); R(18 + i * 8, 56, 1, 3, 'o'); }
      R(W0 - 50, 66, 34, 26, 'a'); R(W0 - 47, 69, 28, 7, 'k'); R(W0 - 40, 80, 4, 5, 'k'); R(W0 - 28, 80, 4, 5, 'k'); R(W0 - 56, 92, 46, G - 92, 'u'); R(W0 - 56, 92, 46, 2, '#a8643f');
    },
    alin() {
      R(0, 0, W0, G, '#7f2f45'); for (let x = 0; x < W0; x += 8) R(x, 0, 1, G, '#8b374e'); centre('TIRAMISARIE', 30, 'w');
      for (const y of [54, 76]) { R(12, y, W0 - 24, 2, 'u'); for (let x = 18, i = 0; x < W0 - 26; x += 17, i++) { R(x, y - 2, 11, 2, 'o'); if ((i + y / 2) % 3) { R(x + 1, y - 8, 9, 6, '#fbf1dc'); R(x + 1, y - 8, 9, 2, '#4a2620'); R(x + 1, y - 5, 9, 1, '#7c4530'); } else { R(x + 2, y - 9, 7, 7, 'p'); R(x + 5, y - 11, 1, 2, 'r'); } } }
      R(0, 94, W0, 3, '#fbf1dc'); R(0, 97, W0, G - 97, 'u');
    },
    paul() {
      R(0, 0, W0, G, '#1a2458'); for (let y = 24; y < G; y += 9) R(0, y, W0, 1, '#202c68');
      for (const [x, w] of [[14, 52], [W0 - 68, 54]]) { R(x, 34, w, 34, 'k'); R(x + 2, 36, w - 4, 30, '#0c1030'); for (let i = 0; i < 6; i++) R(x + 5 + (i % 3) * 4, 40 + i * 4, 10 + (i * 13 + (m.t >> 5)) % 26, 1, 'lgysrl'[i]); R(x + w / 2 - 3, 68, 6, 8, 'a'); }
      R(0, 76, W0, 3, 'u'); for (let i = 0; i < 3; i++) { const x = 22 + i * (W0 - 44) / 2; dog(x, 107, i === 2 ? -1 : 1, i); R(x - 11, 107, 24, 5, ['m', 'y', 'g'][i]); }
    },
    bunica() {
      const c = W0 / 2; R(0, 0, W0, G, '#141a4a'); for (const [x, y] of stars) R(x, y, 1, 1, (x + (m.t >> 4)) % 7 ? 'w' : 'o'); R(c - 42, 66, 84, G - 66, 'o'); R(c - 44, 64, 88, 3, 't');
      for (const [x, y, r] of [[c - 30, 52, 9], [c + 30, 52, 9], [c, 46, 12]]) { R(x - r + 2, y, r * 2 - 4, 66 - y, 'o'); for (let j = 0; j < r; j++) { const q = Math.round(Math.sqrt(r * r - j * j)); R(x - q, y - j, q * 2, 1, j % 4 === 3 ? 'n' : 'b'); } R(x - 1, y - r - 8, 2, 8, 'y'); R(x - 3, y - r - 6, 6, 1, 'y'); R(x - 1, y + 5, 3, 8, 'y'); }
      for (let i = 0; i < 5; i++) if (i !== 2) { R(c - 34 + i * 15, 76, 7, 14, 'y'); R(c - 33 + i * 15, 75, 5, 1, 'y'); } R(c - 7, 92, 14, G - 92, 'u'); R(c - 5, 90, 10, 2, 'u');
      for (let i = 0; i < 9; i++) { const x = 6 + i * (W0 - 12) / 8; R(x, G - 9, 2, 9, 'w'); R(x, G - 12 + ((m.t >> 3) + i) % 2, 2, 2, 'y'); }
    },
  };
  function fighter(f) {
    const d = f.d, a = f.a, X = Math.round(f.x + (!f.frozen && f.stun % 4 > 1 ? 1 : 0)), Y = Math.round(G - f.z); R(f.x - 11, G + 1, 22, 2, '#8b8296');
    if (f.act === 'ko' && a > 6 && !f.z) { R(X - 19, G - 8, 38, 8, 'k'); R(X - 7, G - 7, 12, 6, f.over); R(d > 0 ? X + 5 : X - 18, G - 6, 13, 4, f.legs); head(f.grown ? GROWN : f.head, X - 15 * d - 5, G - 13, d < 0); return; }
    const walk = Math.sin(f.walk / 4.2), lean = f.act === 'fire' && a < 12 ? 4 : f.act === 'hit' || f.act === 'ko' ? -4 : f.block ? -2 : f.act === 'one' && a > 9 && a < 18 ? 4 : 0, hy = Y - 16, sy = Y - 30 + (f.act ? 0 : (m.t >> 4) % 2), sx = X + lean * d;
    let legs = [[6 + walk * 4, 0], [-6 - walk * 4, 0]], h1 = [9, -5], h2 = [7, 2];
    if (f.act === 'hit') legs = [[7, 0], [-7, 0]]; if (f.z) legs = f.act === 'kick' ? [[15, -15], [-3, -8]] : [[5, -7], [-6, -5]];
    if (f.act === 'fire') h1 = a < 4 ? [-3, -3] : a < 9 ? [22, f.chain === 2 ? 4 : -2] : [10, -2]; if (f.block) { h1 = [8, -9]; h2 = [9, -3]; } if (f.act === 'one') h1 = a < 11 ? [-7, -10] : [15, -5];
    if (f.act === 'two') { h1 = [8, -12]; h2 = [-8, -12]; } if (f.act === 'hit' || f.act === 'ko') { h1 = [-9, -3]; h2 = [-6, 5]; } if (f.act === 'win') { h1 = [8, -18 - (m.t >> 3) % 2 * 2]; h2 = [-8, -18]; }
    const P = [], hand = (h) => [sx + h[0] * d, sy + 3 + h[1]], [ax, ay] = hand(h1), [bx, by] = hand(h2);
    if (f.id !== 'bunica') for (const [lx, ly] of [legs[1], legs[0]]) { const kx = X + lx * d * .6, ky = Y - 8 + ly * .7, fx = X + lx * d, fy = Y - 3 + ly; P.push([X, hy, kx, ky, 5, f.legs], [kx, ky, fx, fy, 5, f.legs], [fx, fy + 1, fx + 3 * d, fy + 1, 3, 'k']); }
    P.push([sx - 3 * d, sy + 3, bx, by, 4, f.sleeve]); limbs(P); R(bx - 2, by - 2, 4, 4, 'c');
    if (f.id === 'bunica') { R(X - 9, hy - 3, 18, 17, 'k'); R(X - 8, hy - 2, 16, 15, 'm'); for (let i = 0; i < 4; i++) R(X - 8 + i * 4, hy + 6, 2, 3, i % 2 ? 'y' : 'o'); R(X - 8, hy + 11, 16, 2, 'y'); R(X - 6, Y - 3, 5, 3, 'k'); R(X + 2, Y - 3, 5, 3, 'k'); }
    R(sx - 7, sy - 1, 14, 17, 'k'); R(sx - 6, sy, 12, 15, f.shirt);
    if (f.id === 'paul') { R(sx - 6, sy, 12, 3, f.over); R(sx - 2, sy + 3, 1, 5, 'o'); R(sx + 1, sy + 3, 1, 5, 'o'); R(sx - 4, sy + 9, 8, 4, f.over); } else if (f.id === 'bunica') { R(sx - 2, sy, 4, 15, 'o'); R(sx - 2, sy + 3, 4, 1, 'm'); R(sx - 2, sy + 7, 4, 1, 'm'); } else { R(sx - 4, sy + 4, 8, 11, f.over); R(sx - 4, sy, 1, 4, f.over); R(sx + 3, sy, 1, 4, f.over); }
    const hx = sx + d - 5, H0 = sy - 11 + (f.act === 'hit' ? 1 : 0); head(f.grown ? GROWN : f.head, hx, H0, d < 0);
    if (f.id === 'alin' && f.act === 'two') { // it starts growing and there's no stopping it
      const reach = f.hair * Math.max(46, Math.min(118, Math.abs((f === me ? foe : me).x - f.x) + 6)); for (let s = 0; s < 7; s++) for (let q = 0; q < reach; q += 2) R(hx + 4 + d * q, H0 + 1 + s * 1.6 + Math.sin(q / 11 + m.t / 3 + s) * (3 + q / 16) + q * .09, 3, 2, s % 3 ? 'u' : '#8a5238');
    } else if (f.grown) for (let i = 0; i < 9; i++) for (let q = 0; q < 3; q++) R(hx + 5 - d * (5 + q * 3) - 2 + Math.round(Math.sin(m.t / 9 + i / 2 + q) * q * .6), H0 + 1 + i * 2 + q, 4, 2, (i + q) % 3 ? 'u' : '#8a5238');
    limbs([[sx + 2 * d, sy + 3, ax, ay, 4, f.sleeve]]); R(ax - 2, ay - 2, 4, 4, 'c');
    if (f.act === 'fire' || f.block) {
      if (f.id === 'paul') { R(ax - 7, ay - 3, 14, 6, 'k'); R(ax - 6, ay - 2, 12, 4, 'a'); for (let i = 0; i < 5; i++) R(ax - 5 + i * 2, ay - 1, 1, 1, 'k'); } if (f.id === 'alin') { R(ax - 8, ay - 2, 17, 4, 'k'); R(ax - 5, ay - 1, 11, 2, '#e2b877'); R(ax - 7, ay - 1, 2, 2, 'm'); R(ax + 6, ay - 1, 2, 2, 'm'); }
      if (f.id === 'robert') cam(ax, ay); if (f.id === 'bunica') { R(ax - 5, ay, 11, 11, 'k'); for (let i = 0; i < 9; i += 3) for (let j = 0; j < 9; j += 3) R(ax - 4 + i, ay + 1 + j, 3, 3, (i + j) % 2 ? 'b' : 'o'); }
    }
    if (f.act === 'two') { if (f.id === 'robert') cam(X + 10 * d, sy - 3); if (f.id === 'paul') { const x = X - 9 + 14 * d; R(x, sy + 1, 18, 12, 'k'); R(x + 1, sy + 2, 16, 9, 'b'); R(x + 3, sy + 4, 8, 1, 'o'); R(x + 3, sy + 7, 5, 1, 'o'); } if (f.id === 'bunica') { const k = (m.t >> 2) % 2 * 4; R(X - 14, sy - 19, 28, 4, '#c98a4b'); R(X - 9 + k, sy - 23, 5, 4, 'u'); R(X + 5 - k, sy - 23, 5, 4, 'u'); } }
    if (f.slow) { R(hx + 2, H0 + 3, 7, 4, 'o'); R(hx + 4, H0 + 7, 2, 2, 'o'); R(hx + 6, H0 + 2, 2, 2, 'r'); }
    if (f.dizzy && !f.frozen) for (let i = 0; i < 3; i++) R(X + Math.cos(m.t / 8 + i * 2.1) * 10, H0 - 4 + Math.sin(m.t / 8 + i * 2.1) * 2, 2, 2, 'y');
    if (f.frozen && !(f.frozen < 24 && f.frozen % 6 < 3)) { const x = Math.max(1, Math.min(W0 - 37, X - 18)), y = Y - 48; R(x - 1, y - 1, 38, 50, 'k'); R(x, y, 36, 48, '#1f56c4'); m.text(':(', x + 5, y + 6, 'o', 2); m.text('404', x + 5, y + 22, 'o'); m.text(L('FASTING', 'POST'), x + 5, y + 30, 'o'); R(x + 5, y + 40, Math.round(26 * (1 - f.frozen / 105)), 3, 'o'); }
  }
  function shot(s) {
    const y = G - s.y; if (s.k === 'dog') dog(s.x, G, s.d); if (s.k === 'cup') { R(s.x - 5, y - 4, 9, 8, 'k'); R(s.x - 4, y - 3, 7, 6, 'o'); R(s.x - 3, y - 3, 5, 1, 'u'); R(s.x - 9 * s.d, y - 2, 4, 2, 'u'); R(s.x - 14 * s.d, y, 3, 2, 'u'); }
    if (s.k === 'cake') { R(s.x - 7, y - 6, 14, 12, 'k'); R(s.x - 6, y - 5, 12, 10, '#fbf1dc'); R(s.x - 6, y - 5, 12, 3, 'p'); R(s.x - 6, y + 1, 12, 1, '#7c4530'); R(s.x - 1, y - 8, 2, 3, 'r'); }
    if (s.k === 'shoe') { const q = (s.t >> 2) % 2; R(s.x - 6, y - 3, q ? 6 : 12, q ? 12 : 6, 'k'); R(s.x - 5, y - 2, q ? 4 : 10, q ? 10 : 4, 'd'); R(s.x - 5, y - 2, 3, 3, 'o'); }
    if (s.k === 'wave') for (let i = 0; i < 4; i++) R(s.x - i * 4 * s.d, G - 11 + i * 2, 3, 11 - i * 2, i % 2 ? 'o' : 'y');
  }
  function cloud(s, x, y) {
    const rows = []; for (const q of s.split(' ')) { const last = rows.at(-1); if (last && last.length + q.length < (tall ? 15 : 19)) rows[rows.length - 1] += ' ' + q; else rows.push(q); }
    const w = Math.max(...rows.map((r) => width(r))) + 9, h = rows.length * 9 + 5, X = Math.max(2, Math.min(W0 - w - 2, x - w / 2)); R(X - 1, y - h - 1, w + 2, h + 2, 'k'); R(X, y - h, w, h, 'o'); R(x - 3, y, 6, 2, 'o'); R(x - 1, y + 2, 2, 2, 'o'); rows.forEach((r, i) => m.text(r, X + 5, y - h + 5 + i * 9, 'n'));
  }
  function choose() {
    R(0, 0, W0, m.h, '#2a1636'); for (let y = 0; y < m.h; y += 8) for (let x = ((y >> 3) % 2) * 8; x < W0; x += 16) R(x, y, 8, 8, '#301a3e');
    centre(L("WHO'S MORE", 'CINE-I MAI'), 8, 'w', 2); centre(L('ORTHODOX', 'ORTODOX'), 23, 'y', 3); const w = Math.floor(W0 / 3), s = tall ? 3 : 4, f = F[WHO[sel]];
    WHO.forEach((id, i) => { const x = i * w + 2, y = 45, h = 66, on = i === sel; R(x, y, w - 4, h, on ? 'y' : 'k'); R(x + 2, y + 2, w - 8, h - 4, ['#8a5238', '#24407a', '#7f2f45'][i]); portrait(F[id].head, x + Math.round((w - 4 - 11 * s) / 2), y + (tall ? 13 : 7) - (on && (m.t >> 4) % 2 ? 1 : 0), s); R(x + 2, y + h - 11, w - 8, 9, 'k'); m.text(F[id].name, x + Math.round((w - 4 - width(F[id].name)) / 2), y + h - 9, on ? 'y' : 'o'); });
    centre(f.one, 117, 'o'); centre(f.two, 126, 'y'); if (tall) { centre(L('TAP WHO YOU ARE', 'ATINGE CINE EȘTI'), 150, 'w'); centre(L('THREE FRIENDS, ONE QUESTION', 'TREI PRIETENI, O ÎNTREBARE'), 164, 'a'); }
  }
  function bars() { // whose patience is running out
    R(0, 0, W0, 20, 'k'); const w = W0 / 2 - 14, p = Math.round(w * .7);
    for (const [f, r] of [[me, false], [foe, true]]) { const x = r ? W0 - 3 - w : 3, bar = (n, y, h, c, of = w) => R(r ? x : x + of - of, y, n, h, c), at0 = (n) => (r ? W0 - 3 - n : 3), a = Math.round(w * f.hp / 100); bar(w, 3, 5, 'm'); R(at0(Math.round(w * f.seen / 100)), 3, Math.round(w * f.seen / 100), 5, 'o'); R(at0(a), 3, a, 5, f.hp < 28 && (m.t >> 3) % 2 ? 'r' : 'y'); R(at0(p), 10, p, 2, 'i'); const q = Math.round(p * f.post / 100); R(at0(q), 10, q, 2, f.post >= 100 ? ((m.t >> 3) % 2 ? 'o' : 'l') : 's'); m.text(f.name, at0(width(f.name)), 14, 'o'); }
    centre(String(Math.ceil(clock / 60)), 3, 'w', 2); for (let i = 0; i < 3; i++) { const x = W0 / 2 - 7 + i * 6; R(x, 16, 2, 4, i < lives ? 'w' : 'i'); if (i < lives) R(x, 14 + (m.t >> 4) % 2, 2, 1, 'y'); }
  }
  function thumbs() {
    if (tall) { R(0, H, W0, m.h - H, '#141a4a'); R(0, H, W0, 1, 'y'); } if (sides) for (const x of [-SIDE, W0]) { R(x, 0, SIDE, H, '#141a4a'); R(x < 0 ? -1 : W0, 0, 1, H, 'y'); } // and whatever stuck out of the ring is behind these
    for (const [k, x, y, w, h, g] of PAD()) {
      const down = [...lit.values()].includes(k), off = k === 'two' && me.post < 100 || k === 'one' && me.cool, c = down ? 'w' : off ? '#3a427a' : { fire: 'y', two: 'l', one: 'r' }[k] || 'a', cx = x + w / 2, cy = y + h / 2 - 1 + (down ? 2 : 0); R(x, y + 2, w, h, 'k'); R(x, y + (down ? 2 : 0), w, h - 2, c);
      if (g === '<' || g === '>') for (let i = 0; i < 6; i++) R(cx + (g === '<' ? i - 4 : 3 - i), cy - i, 2, i * 2 + 1, 'k'); if (g === '^') for (let i = 0; i < 6; i++) R(cx - i, cy - 4 + i, i * 2 + 1, 2, 'k'); if (g === 0) m.text(L('HIT', 'DAI'), cx - 11, cy - 4, 'k', 2);
      if (g === 1) { if (me.id === 'paul') dog(cx - 2, cy + 7, 1); if (me.id === 'robert') { R(cx - 6, cy - 4, 10, 9, 'o'); R(cx + 4, cy - 2, 3, 5, 'o'); R(cx - 5, cy - 4, 8, 2, 'u'); } if (me.id === 'alin') { R(cx - 7, cy - 3, 14, 9, '#fbf1dc'); R(cx - 7, cy - 3, 14, 3, 'p'); R(cx - 1, cy - 6, 2, 3, 'm'); } if (me.cool) R(x, y + h - 4, w * (1 - me.cool / 84), 2, 'o'); }
      if (g === 2) { if (me.id === 'paul') { R(cx - 9, cy - 7, 18, 12, 'k'); R(cx - 8, cy - 6, 16, 10, '#1f56c4'); m.text(':(', cx - 4, cy - 4, 'o'); } if (me.id === 'robert') cam(cx, cy); if (me.id === 'alin') for (let i = 0; i < 5; i++) for (let q = 0; q < 18; q += 2) R(cx - 9 + q, cy - 6 + i * 2 + Math.sin(q / 3 + i + m.t / 9) * 1.5, 2, 1, 'u'); if (me.post < 100) R(x, y + h - 4, w * me.post / 100, 2, 'l'); }
    }
  }

  return {
    more: true,
    start() { mode = 'pick'; sel = t = at = loop = bot = shake = flash = 0; lives = 3; me = foe = queue = big = photo = null; shots = []; bits = []; notes = []; stars = Array.from({ length: 26 }, () => [Math.random() * W0 | 0, 22 + Math.random() * 40 | 0]); },
    press(k) {
      if (m.ended) return;
      if (mode === 'pick') { if (k === 'left') sel = (sel + 2) % 3; if (k === 'right') sel = (sel + 1) % 3; if (k === 'left' || k === 'right') m.beep(330, .03); if (['fire', 'one', 'two'].includes(k) && t > 12) pick(sel); return; }
      if (mode === 'talk') { if (k === 'fire' && t > 20) t = Math.max(t, 170); return; } queue = { k, n: 9 };
    },
    touch(kind, id, x, y, type) {
      x -= ox;
      if (kind === 'off') { lit.clear(); return; } if (kind === 'up') { lit.delete(id); return; }
      if (mode === 'pick') { const i = Math.max(0, Math.min(2, Math.floor(x / (W0 / 3)))); if (kind === 'move') { if (type === 'mouse') sel = i; } else if (t > 12) pick(i); return; }
      if (mode === 'talk' || !pads) { if (kind === 'down') this.press('fire'); return; }
      const was = lit.get(id); if (kind === 'move' && !lit.has(id)) return; const k = under(x, y) || (x < W0 / 2 ? was : null) || null; lit.set(id, k); if (k && k !== was && k !== 'left' && k !== 'right') this.press(k);
    },
    auto() { if (mode === 'pick') { if (t > 40) pick(Math.random() * 3 | 0); return; } bot = 2; if (mode === 'talk' && t > 60 && !m.demo) t = Math.max(t, 170); },
    step() {
      t++; if (big && --big.n <= 0) big = null; if (shake) shake--; if (flash) flash--; if (photo && --photo.n <= 0) photo = null; notes = notes.filter((n) => --n[3] > 0);
      for (const b of bits) { b[0] += b[2]; b[1] += b[3]; b[3] += .16; b[5]--; } bits = bits.filter((b) => b[5] > 0); if (m.ended || mode === 'pick') return;
      if (mode === 'talk') { if (t > 175) { mode = 'fight'; t = 0; say(L('ARGUE!', 'LA CEARTĂ!'), 'y', 46); m.beep([660, 880], .08); } return; }
      const has = (k) => m.keys.has(k) || [...lit.values()].includes(k); let mine;
      if (bot) { bot--; mine = brain(me, foe, 4.6); } else { mine = { dir: (has('right') ? 1 : 0) - (has('left') ? 1 : 0), guard: has('down') }; if (queue) { if (queue.k === 'up') mine.jump = true; else if (['fire', 'one', 'two'].includes(queue.k)) mine.act = queue.k; if (free(me) || --queue.n <= 0) queue = null; } }
      run(me, foe, mine); run(foe, me, mode === 'fight' ? brain(foe, me, level()) : {});
      if (!me.z && !foe.z && me.act !== 'ko' && foe.act !== 'ko' && Math.abs(me.x - foe.x) < 15) { const p = (15 - Math.abs(me.x - foe.x)) / 2 * (Math.sign(me.x - foe.x) || 1); me.x = Math.max(11, Math.min(W0 - 11, me.x + p)); foe.x = Math.max(11, Math.min(W0 - 11, foe.x - p)); }
      for (const s of [...shots]) if (mode === 'fight') fly(s); shots = shots.filter((s) => !s.gone);
      if (mode === 'fight' && --clock <= 0) { const won = me.hp >= foe.hp, l = won ? foe : me; l.act = 'ko'; l.a = 0; l.stun = l.frozen = 0; finish(won); }
      if (mode !== 'end' || t < 190) return;
      if (me.act === 'win') { if (++at % order.length === 0) { loop++; lives = Math.min(3, lives + 1); } face(); } else if (lives > 0) face();
      else m.over(foe.id === 'bunica' ? L('Bunica is the most Orthodox. She was in church at six, while the three of you were arguing.', 'Tot bunica e cea mai ortodoxă. Ea era la biserică de la șase, cât vă certarăți voi.') : L('They made up over coffee and cake. The dogs behaved best.', 'Se împăcară la o cafea și o prăjitură. Cel mai cuminți fură câinii.'));
    },
    draw(g) {
      g.save(); g.translate(ox, 0); scene(); g.restore();
    },
  };
  function scene() {
    if (mode === 'pick') { choose(); if (sides) for (const x of [-SIDE, W0]) R(x, 0, SIDE, H, '#2a1636'); return; } SCENE[foe.id]();
    R(0, G, W0, H - G, foe.id === 'bunica' ? 't' : '#c9b9a6'); R(0, G, W0, 1, 'o'); for (let x = shake ? shake % 3 : 0; x < W0; x += 20) R(x, G + 5, 11, 1, 'a');
    const front = ['fire', 'kick'].includes(me.act) ? me : foe; fighter(front === me ? foe : me); fighter(front); shots.forEach(shot); for (const b of bits) R(b[0], b[1], 2, 2, b[4]);
    for (const [s, x, y, n, c] of notes) { const w = width(s), X = Math.max(3, Math.min(W0 - w - 3, x)), q = y - (46 - n) / 5; R(X - 2, q - 3, w + 4, 11, 'k'); m.text(s, X, q, c); }
    if (flash) for (let y = 20; y < H; y += 4) R(0, y, W0, Math.min(4, Math.ceil(flash / 4)), '#dfe3f2'); // one flash that thins out, never a flicker
    const snap = () => { const x = W0 / 2 - 14, y = 28 - Math.max(0, photo.n - 138) * 3, s = L('SAINTLY', 'CUVIOS'); R(x - 1, y - 1, 30, 36, 'k'); R(x, y, 28, 34, 'o'); R(x + 3, y + 2, 22, 23, 's'); portrait(photo.rows, x + 3, y + 3, 2); m.text(s, x + 14 - width(s) / 2, y + 27, 'n'); };
    bars(); if (mode === 'talk') { const who = t < 88 ? foe : me, s = foe.id === 'bunica' ? L('THE LAST BOSS', 'ULTIMUL BOSS') : `${F[me.id].name} VS ${foe.name}`; if (t > 8) cloud(who.say[(at + (who === me ? 1 : 0)) % 2], who.x, G - 50); if (t < 60) { R(0, 22, W0, 11, 'k'); centre(s, 25, 'y'); } }
    if (mode === 'end' && t > 40) { const l = me.act === 'win' ? foe : me; cloud(l.id === 'bunica' ? L('WELL DONE, DEAR. NOW EAT.', 'BRAVO, MAMĂ. ACUM MÂNCAȚI.') : L('FORGIVE ME, BROTHER', 'IARTĂ-MĂ, FRATE'), l.x, G - 22); }
    if (big) { const k = width(big.s, 2) < W0 - 6 ? 2 : 1, h = 5 * k + 12, y = 38; R(0, y, W0, h, 'k'); R(0, y, W0, 1, 'y'); R(0, y + h - 1, W0, 1, 'y'); centre(big.s, y + 6, big.c, k); }
    if (photo) snap(); if (pads) thumbs();
  }
}
