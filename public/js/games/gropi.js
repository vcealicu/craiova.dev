import { L } from '../site.js';
import { width } from '../font.js';
import { SPRITE } from '../sprites.js';
// A Dacia, four lanes, and a road that was fixed last week. Steer around what they forgot, carry
// things for people, and when you find a barrel of asphalt do the city's job for it. The road always
// has a way through, because it's laid from the way through outwards. No dog is hurt, the car stops.
export const size = (tall) => (tall ? [144, 184] : [176, 156]);
const CAR = ['..yyyyyyyyyy..', '.ywyyyyyyyywy.', '.yyyyyyyyyyyy.', 'kyyyyyyyyyyyyk', 'kyyyyyyyyyyyyk', 'kyyyyyyyyyyyyk', '.ynnnnnnnnnny.', '.ynssnnnnnnny.', '.yynssnnnnnyy.', '.yyyyyyyyyyyy.', '.nywwwwwwwwyn.', '.nywyyyyyyyyn.', '.nywyyyyyyyyn.', '.yywyyyyyyyyy.', '.nyyyyyyyyyyn.', '.yynnnnnnnnyy.', 'kynnnnnnnnnnyk', 'kyyyyyyyyyyyyk', 'kyyyyyyyyyyyyk', '.yryyyyyyyyry.', '..aaaaaaaaaa..'];
const DOG = ['.kk...........k', 'kttk.........tk', 'kttttkkkkkkktk.', 'ktktttttttttk..', '.kttttuuttttk..', '..ktttuuttttk..', '..kttkkkkttk...', '..ktk....ktk...', '..kk.....kk....'], ZZZ = ['....kkkkkkk....', '..kktttttttkk..', '.kttttuuuttttk.', 'kttttttuutttttk', 'ktkkttttttttttk', '.kttttkkkkkkkk.', '..kkkk.........'];
const JOBS = [ // who asks, what a bump does to it, and what goes on by itself
  { who: 'alin', name: L('CAKE', 'TORT'), bump: 38, cold: 0, near: 0, ask: L('A CAKE, GENTLY!', 'UN TORT, UȘOR!'), lost: L("IT'S A PUDDING NOW", 'SE FĂCU BUDINCĂ'), icon: 'p' },
  { who: 'robert', name: L('COFFEE', 'CAFEA'), bump: 24, cold: .035, near: 0, ask: L('BEFORE IT GETS COLD!', 'CÂT E CALDĂ!'), lost: L('ALL OVER THE SEAT', 'SE VĂRSĂ PE SCAUN'), icon: 'u' },
  { who: 'bunica', name: 'BUNICA', bump: 30, cold: 0, near: 7, ask: L('NO STUNTS, DEAR!', 'FĂRĂ FIGURI, MAMĂ!'), lost: L('SHE GOT OUT', 'BUNICA SE DĂDU JOS'), icon: 'r' },
];
const PLACES = L(['THE PARK', 'THE STATION', 'THE THEATRE', 'THE MARKET', 'ACE'], ['PARC', 'GARĂ', 'TEATRU', 'PIAȚĂ', 'ACE']), PAINT = L(['FIXED 2026', 'NEW ROAD', 'TEMPORARY'], ['REPARAT 2026', 'ASFALT NOU', 'PROVIZORIU']), ROOF = ['m', 'u', 'i', '#8a5238', 'v', 'f'];
export function make(m) {
  const tall = m.h > m.w, R = m.rect.bind(m), LW = 26, W = LW * 4, X0 = (m.w - W) / 2, CY = m.h - 40, mid = (l) => X0 + LW * (l + .5);
  let x, vx, aim, gone, things, wheels, hurt, stall, air, fix, horn, row, safe, turn, due, job, streak, notes, bits, big, plan, hand, shake, last, told, late, was, off;
  const note = (s, nx, y, c = 'y') => notes.push({ s, x: nx, y, t: 46, c }), any = (a) => a[Math.random() * a.length | 0], level = () => gone / 1000, speed = () => 1.3 + Math.min(1.75, gone / 9500);
  const say = (s, c = 'y') => { big = { s, c, t: 85 }; };
  const crumbs = (c, n = 7, y = CY + 6) => { for (let i = 0; i < n; i++) bits.push({ x: x + (Math.random() - .5) * 12, y, vx: (Math.random() - .5) * 2.4, vy: -1 - Math.random() * 1.6, c, t: 26 }); };
  function honk() { if (horn > 0 || m.ended) return; horn = 34; m.beep([349, 440], .07, 'square'); for (const o of things) { if (Math.abs(o.x - x) > 30 || o.y > CY || o.y < CY - 118) continue; if (o.k === 'dog' && !o.up) { o.up = o.x < m.w / 2 ? -1 : 1; note(L('WOOF', 'HAM'), o.x, o.y - 8, 'o'); } if (o.k === 'car' && o.to === o.lane) { const l = o.lane < 1 ? 1 : o.lane > 2 ? 2 : o.x < x ? o.lane - 1 : o.lane + 1; o.to = l; } if (o.k === 'granny' && !o.said) { o.said = 90; o.wait = 45; } } }
  function wear(n) { if (!job) return; job.good -= n; if (job.good > 0) return; note(job.lost, x, CY - 26, 'p'); job = null; streak = 0; due.ask = 420; m.beep([300, 240, 180], .1, 'triangle'); }
  function bump(o) {
    o.done = true; wheels--; hurt = 70; shake = 14; vx *= .3; crumbs(o.k === 'hole' ? 's' : 'y'); bits.push({ x: x + 7, y: CY + 6, vx: x < m.w / 2 ? 1.5 : -1.5, vy: -1.2, c: 'cap', t: 90 }); m.beep([150, 95], .1, 'sawtooth'); if (o.k === 'hole') note(L('CLUNK', 'BUF'), o.x, CY - 18, 'p'); if (o.k === 'cones') o.flat = true;
    if (wheels <= 0) { m.over(L('The last wheel went down Calea București by itself. City hall has been told.', 'Ultima roată o luă singură la vale pe Calea București. Primăria a fost anunțată.')); return; } wear(job?.bump || 0);
  }
  // ---- the road, a row at a time. Everything goes around the lane that stays free
  const hole = (l, y, w = 11 + Math.random() * 9, h = 8 + Math.random() * 5) => ({ k: 'hole', x: mid(l) + (Math.random() - .5) * 5, y, w, h, s: Math.random() * 9 | 0 });
  function lay(y) {
    const k = level(), was = safe, to = plan?.lane; if (to !== undefined ? safe !== to : Math.random() < .62) safe = to !== undefined ? safe + Math.sign(to - safe) : Math.max(0, Math.min(3, safe + (Math.random() < .5 ? -1 : 1)));
    row = Math.max(54, 68 - k * 1.2) + Math.random() * 14;
    if (plan && safe === plan.lane && was === safe) { things.push({ ...plan, x: mid(safe) + (plan.kerb ? (safe ? 5 : -5) : 0), y }); plan = null; return; }
    if (k > 2.5 && Math.random() < .06 && !plan) { things.push({ k: 'ramp', x: mid(safe), y, w: 30, h: 16 }); for (let l = 0; l < 4; l++) things.push(hole(l, y - 34, 25, 15)); row += 46; return; }
    if (k > 1.4 && Math.random() < .07) { const d = Math.random() < .5 ? 1 : -1; things.push({ k: 'granny', x: d > 0 ? X0 - 8 : X0 + W + 8, y, d, w: 10, h: 12, wait: 0 }); row += 24; return; }
    const free = [0, 1, 2, 3].filter((l) => l !== safe && l !== was); let n = Math.min(free.length, 1 + (Math.random() < .3 + k * .09) + (Math.random() < k * .06 - .15));
    if (k > .9 && free.length > 1 && free[1] - free[0] === 1 && Math.random() < .2) { things.push({ k: 'cones', x: X0 + LW * (free[0] + 1), y, w: LW * 2 - 4, h: 8 }); if (Math.random() < .5) things.push(hole(free[0], y - 14)); return; }
    while (n-- > 0 && free.length) { const l = free.splice(Math.random() * free.length | 0, 1)[0], p = Math.random(); if (k > .5 && p < .14) things.push({ k: 'dog', x: mid(l), y, w: 14, h: 7, up: 0 }); else if (k > 1 && p < .26 && !things.some((o) => o.k === 'car')) things.push({ k: 'car', x: mid(l), y: y - 10, w: 12, h: 20, lane: l, to: l, c: any(['b', 'r', 'a', 'l']) }); else things.push(hole(l, y)); }
  }
  const side = () => (Math.random() < .5 ? 0 : 3);
  function errands(v) { // what's coming, one at a time
    for (const k in due) due[k] -= v; if (plan || things.some((o) => o.pad || o.k === 'barrel')) return;
    if (job && due.drop <= 0) { due.drop = 330; plan = { k: 'drop', pad: 1, kerb: 1, lane: side(), w: 22, h: 26, name: job.to }; } else if (!job && due.ask <= 0) { due.ask = 480; const j = any(JOBS.filter((q) => q !== last)); plan = { k: 'ask', pad: 1, kerb: 1, lane: side(), w: 22, h: 26, job: j, name: j.name }; } else if (wheels < 4 && due.tyre <= 0) { due.tyre = 2400; plan = { k: 'tyre', pad: 1, kerb: 1, lane: side(), w: 22, h: 26, name: L('TYRES', 'VULCANIZARE') }; } else if (due.barrel <= 0) { due.barrel = 2300; plan = { k: 'barrel', lane: 1 + (Math.random() * 2 | 0), w: 14, h: 14 }; }
    if (plan?.pad) { told = { s: plan.name, r: plan.lane > 1, t: 150 }; m.beep(plan.k === 'ask' ? [523, 659] : [659, 523], .06, 'triangle'); }
  }
  function reach(o) { // drove over something good
    o.done = true;
    if (o.k === 'ask') { last = o.job; job = { ...o.job, good: 100, to: any(PLACES) }; due.drop = 850 + Math.random() * 500; note(job.ask, x, CY - 22, 'o'); m.beep([440, 554, 659], .06); }
    if (o.k === 'drop' && job) { streak++; const won = 10 + Math.round(job.good / 5) + Math.min(5, streak - 1) * 5; m.add(won); note('+' + won, x, CY - 22); if (job.good > 99) say(L('NOT A SCRATCH', 'NICI O ZGÂRIETURĂ'), 'l'); else if (streak > 1) say(L('IN A ROW: ', 'LA RÂND: ') + streak, 'y'); job = null; due.ask = 380; m.beep([523, 659, 784, 1047], .07); }
    if (o.k === 'tyre') { wheels = Math.min(4, wheels + 1); note(L('+1 WHEEL', '+1 ROATĂ'), x, CY - 22, 'l'); m.beep([392, 523], .08); }
    if (o.k === 'barrel') { fix = 460; say(L('ASPHALT! FIX THEM ALL', 'ASFALT! ASTUPĂ TOT'), 'l'); m.beep([262, 330, 392, 523], .07); }
  }
  return {
    start() { x = aim = m.w / 2; vx = gone = hurt = stall = air = fix = horn = shake = streak = 0; safe = 1; row = 60; wheels = 4; things = []; notes = []; bits = []; big = job = plan = hand = last = told = null; due = { ask: 260, drop: 0, tyre: 900, barrel: 1500 }; turn = was = off = 0; late = []; if (m.demo) gone = 2600; },
    touch(kind, id, tx, ty, type) { if (kind === 'off') { hand = null; return; } if (type === 'mouse') { aim = tx; if (kind === 'down') honk(); return; } if (kind === 'down') hand = { id, x: tx, from: aim ?? x, t: m.t, moved: 0 }; if (!hand || hand.id !== id) return; if (kind === 'move') { hand.moved = Math.max(hand.moved, Math.abs(tx - hand.x)); aim = Math.max(X0 + 7, Math.min(X0 + W - 7, hand.from + (tx - hand.x) * 1.35)); } if (kind === 'up') { if (hand.moved < 5 && m.t - hand.t < 16) honk(); hand = null; } },
    press(k) { if (k === 'fire' || k === 'up') honk(); },
    auto() { // looks at every place it could be and takes the cheapest
      if (m.t % 4) return; late.push(0); let best = 1e9, to = x; for (let q = X0 + 8; q <= X0 + W - 8; q += 4) { let c = Math.abs(q - x) * .12 + Math.abs(q - mid(safe)) * .01; for (const o of things) { const d = CY - o.y; if (o.done || d < -14 || d > 100) continue; const gap = Math.abs(o.x - q) - o.w / 2 - 6, near = 1.4 - d / 100; if (o.pad || o.k === 'barrel' || o.k === 'ramp') { if (Math.abs(o.x - q) < 9) c -= (o.k === 'ramp' ? 90 : 26) * near; } else if (o.k === 'hole' && fix) { if (gap < 0) c -= 9; } else if (gap < 3) c += (o.k === 'hole' || o.k === 'cones' || o.k === 'car' ? 60 : 25) * near * (gap < 0 ? 1 : .3); if (gap < 0 && d < 80 && d > 20 && Math.abs(o.x - x) < 14 && (o.k === 'dog' && !o.up || o.k === 'car' && o.to === o.lane)) honk(); } if (c < best) { best = c; to = q; } } late[late.length - 1] = to; if (late.length > 4) { const g = late.shift(); if (Math.abs(g - was) > 5) { was = g; off = (Math.random() - .5) * 13; } aim = g + off; } // a quarter of a second behind, and never quite where it meant
    },
    step() {
      notes = notes.filter((q) => --q.t > 0); bits = bits.filter((b) => { b.x += b.vx; b.y += b.vy; if (b.c !== 'cap') b.vy += .16; return --b.t > 0; }); if (big && --big.t <= 0) big = null; if (shake) shake--; if (m.ended) return;
      if (hurt) hurt--; if (horn) horn--; if (told && --told.t <= 0) told = null; if (air) { air--; if (!air) { crumbs('t', 6); m.beep(120, .06, 'triangle'); } } if (fix) { fix--; if (fix % 90 === 0 && fix && fix < 200) m.beep(330, .04); }
      const l = m.keys.has('left'), r = m.keys.has('right'); if (l || r) { vx = Math.max(-2.5, Math.min(2.5, vx + (r ? .34 : 0) - (l ? .34 : 0))); aim = x + vx * 4; } else { const d = aim - x; vx += (Math.max(-2.7, Math.min(2.7, d * .2)) - vx) * .45; } if (stall) vx *= .4; x = Math.max(X0 + 7, Math.min(X0 + W - 7, x + vx)); turn += (vx - turn) * .25;
      let v = speed() * (air ? 1.15 : 1) * (hurt > 50 ? .7 : 1); if (stall) { stall--; v = 0; } gone += v; for (const q of notes) q.y -= .25;
      if ((row -= v) <= 0) lay(-34); errands(v); if (job?.cold) wear(job.cold);
      for (const o of things) {
        o.y += o.k === 'car' ? v - speed() * .5 : v; if (o.k === 'car') { const to = mid(o.to); o.x += Math.max(-1.1, Math.min(1.1, to - o.x)); if (Math.abs(to - o.x) < 1) o.lane = o.to; } if (o.k === 'dog' && o.up) o.x += o.up * 1.3; if (o.said) o.said--; if (o.k === 'granny') { if (o.wait) o.wait--; else if (o.y > -10) o.x += o.d * .62; }
        if (o.done) continue; const dx = Math.abs(o.x - x), dy = Math.abs(o.y - CY), over = dx < o.w / 2 + 5 && dy < o.h / 2 + 8;
        if (o.k === 'hole') {
          if (!air && dx < o.w / 2 + 3 && dy < o.h / 2 + 5) { if (fix) { o.done = true; o.fixed = true; m.add(3); note('+3', o.x, CY - 14, 'l'); m.beep(392 + (m.score % 5) * 40, .05, 'triangle'); crumbs('k', 3); } else if (!hurt) { bump(o); if (m.ended) return; } }
          else if (o.y - o.h / 2 > CY + 10) { o.done = true; m.add(1); if (dx - o.w / 2 < 11 && !air && !hurt) { m.add(1); note(L('CLOSE', 'LA FIX'), o.x + Math.sign(o.x - x) * 14, CY + 16, 'w'); m.beep(740, .03); wear(job?.near || 0); } }
        } else if ((o.k === 'cones' || o.k === 'car') && over && !air) { if (!hurt) { if (o.k === 'car') { o.y -= 12; note(L('OI!', 'BĂĂĂI!'), o.x, o.y - 14, 'o'); } bump(o); if (m.ended) return; } }
        else if (o.k === 'dog' && over && !air && !stall && !o.met) { o.met = true; o.up ||= o.x < m.w / 2 ? -1 : 1; stall = 44; note(L('IT WAS ASLEEP', 'DORMEA'), o.x, o.y - 14, 'o'); wear(job ? 10 : 0); m.beep([520, 260], .07, 'triangle'); }
        else if (o.k === 'granny' && over && !air && !o.met) { o.met = true; stall = 62; o.said = 90; wear(job ? 8 : 0); m.beep([520, 260], .07, 'triangle'); }
        else if (o.k === 'ramp' && dx < 15 && dy < 9 && !air) { o.done = true; air = 52; m.add(5); note(L('+5 WHEE', '+5 IUHUU'), x, CY - 24); m.beep([330, 440, 587, 784], .05); }
        else if ((o.pad || o.k === 'barrel') && over && !air) reach(o);
        else if (o.pad && o.y > CY + 26) { o.done = true; if (o.k === 'drop') { note(L('MISSED IT', 'TRECUȘI DE EI'), x, CY - 22, 'p'); wear(18); } }
      }
      things = things.filter((o) => o.y < m.h + 30 && o.y > -80 && o.x > X0 - 24 && o.x < X0 + W + 24);
    },
    draw() {
      const sy = shake ? Math.round(Math.sin(shake * .9) * shake / 6) : 0; R(0, 0, m.w, m.h, 't');
      // roofs, gardens and trees go by on both sides
      const B = 46, f = Math.floor(gone / B); for (let i = f - 1; i < f + m.h / B + 1; i++) { const y = Math.round(gone % B) + (f - i) * B + m.h - B, q = ((i * 37) % 11 + 11) % 11; for (const s of [0, 1]) { const w = X0 - 6, bx = s ? X0 + W + 6 : 0, z = (q + s * 5) % 11; if (z < 7) { const c = ROOF[z % 6]; R(bx, y + 3, w, B - 8, 'k'); R(bx, y + 3, w - (s ? 0 : 1), B - 9, c); R(bx, y + 3 + (B - 9) / 2, w, 1, 'k'); for (let k = 5; k < B - 12; k += 5) R(bx, y + 3 + k, w, 1, 'rgba(8,10,40,.18)'); R(bx + w / 2 - 2, y + 9, 4, 5, '#8a5238'); } else if (z < 9) { R(bx, y + 2, w, B - 4, 'g'); for (let k = 0; k < 4; k++) for (let j = 2; j < w - 2; j += 5) { R(bx + j, y + 7 + k * 9, 1, 4, 'l'); R(bx + j, y + 11 + k * 9, 1, 2, 'o'); } } else { R(bx, y + 2, w, B - 4, '#7fae6a'); R(bx + w / 2 - 8, y + 12, 16, 16, 'f'); R(bx + w / 2 - 6, y + 10, 12, 20, 'f'); R(bx + w / 2 - 5, y + 13, 8, 8, 'g'); } } }
      R(X0 - 6, 0, 5, m.h, '#d9ccba'); R(X0 + W + 1, 0, 5, m.h, '#d9ccba'); R(X0 - 1, 0, 1, m.h, 'a'); R(X0 + W, 0, 1, m.h, 'a'); R(X0, 0, W, m.h, '#59638f');
      const D = 24; for (let y = Math.round(gone % D) - D; y < m.h; y += D) { R(X0 + LW - 1, y, 1, 11, '#aeb4cc'); R(X0 + LW * 3 - 1, y, 1, 11, '#aeb4cc'); R(X0 + LW * 2 - 1, y, 2, 14, 'o'); } for (let i = f - 1; i < f + 6; i++) { const y = Math.round(gone % B) + (f - i) * B + m.h - B, q = ((i * 53) % 17 + 17) % 17; R(X0 + q * 5, y, 14, 9, '#525b85'); }
      const P = 760, p = Math.floor((gone + m.h) / P), py = m.h - (p * P - gone); if (p > 0 && py > -10 && py < m.h) { const s = PAINT[p % 3]; m.text(s, X0 + W / 2 - width(s) / 2, py, 'o'); R(X0 + W / 2 - width(s) / 2, py + 8, width(s), 1, 'o'); }
      const order = [...things].sort((a, b) => (a.k === 'hole' ? 0 : 1) - (b.k === 'hole' ? 0 : 1) || a.y - b.y);
      for (const o of order) {
        const ox = Math.round(o.x), y = Math.round(o.y), w = Math.round(o.w), h = Math.round(o.h);
        if (o.k === 'hole') { if (o.fixed) { R(ox - w / 2 - 1, y - h / 2 - 1, w + 2, h + 2, '#2c3359'); R(ox - w / 2 + 1, y - h / 2, w - 4, 1, '#3f4870'); continue; } const n = 5, rh = h / n, lx = [2, 0, 1, 0, 3], rx = [3, 1, 0, 2, 2]; for (const [g, c] of [[1, '#98a0c2'], [0, '#1c2246']]) for (let i = 0; i < n; i++) { const l = lx[(i + o.s) % 5], r = rx[(i + o.s * 2) % 5]; R(ox - w / 2 + l - g, y - h / 2 + i * rh - g, Math.round(w - l - r) + g * 2, Math.ceil(rh) + g * 2, c); } // broken edges, no two the same
          R(ox - w / 2 - 5, y + 1, 4, 1, '#3a426e'); R(ox - w / 2 - 7, y - 1, 3, 1, '#3a426e'); R(ox + w / 2 + 1, y - 2, 5, 1, '#3a426e'); if (o.s % 3) { R(ox - w / 2 + 4, y, Math.round(w - 9), Math.max(2, Math.round(h / 2 - 3)), 'b'); R(ox - w / 2 + 5 + (m.t >> 5) % 3, y + 1, Math.max(2, w / 4 | 0), 1, 's'); } if (o.s < 2) { R(ox + w / 2 - 4, y - h / 2 - 7, 1, 9, 'u'); R(ox + w / 2 - 6, y - h / 2 - 8, 5, 3, 'g'); } } // and somebody planted a branch in it
        else if (o.k === 'cones') { for (let i = 0; i < 4; i++) { const cx = ox - w / 2 + 3 + i * (w - 6) / 3; if (o.flat) { R(cx - 4, y + 2, 8, 3, '#e8762c'); continue; } R(cx - 3, y + 3, 7, 2, 'k'); R(cx - 2, y - 1, 5, 4, '#e8762c'); R(cx - 1, y - 4, 3, 3, 'o'); R(cx, y - 6, 1, 2, '#e8762c'); } if (!o.flat) { R(ox - w / 2 + 4, y - 3, w - 8, 3, 'o'); for (let i = 0; i < w - 12; i += 8) R(ox - w / 2 + 5 + i, y - 3, 4, 3, 'r'); } }
        else if (o.k === 'dog') { m.put(o.up ? DOG : ZZZ, ox - 7, y - 4 - (o.up && (m.t >> 3) % 2), o.up > 0); if (!o.up) m.text('Z', ox + 7, y - 10 - (m.t >> 4) % 3, 'o'); }
        else if (o.k === 'car') m.put(CAR.map((r) => r.replace(/y/g, o.c)), ox - 7, y - 10);
        else if (o.k === 'granny') { for (let i = 0; i < 8; i++) R(X0 + 4 + i * 13, y - 4, 7, 14, 'o'); m.put(SPRITE.bunica, ox - 5, y - 10 - (o.wait ? 0 : (m.t >> 3) % 2)); if (o.said) tag(L('SLOW DOWN, DEAR', 'MAI ÎNCET, MAMĂ'), ox, y - 20, 'o', 'n'); }
        else if (o.k === 'ramp') { R(ox - 15, y - 8, 30, 16, 'u'); for (let i = 0; i < 4; i++) R(ox - 14, y - 7 + i * 4, 28, 3, i % 2 ? '#a5683f' : '#8a5238'); R(ox - 1, y - 6, 2, 11, 'y'); R(ox - 4, y - 3, 8, 2, 'y'); R(ox - 2, y - 5, 4, 2, 'y'); }
        else if (o.k === 'barrel') { R(ox - 5, y - 6, 10, 13, 'k'); R(ox - 4, y - 5, 8, 11, 'l'); R(ox - 4, y - 2, 8, 1, 'f'); R(ox - 4, y + 2, 8, 1, 'f'); R(ox - 3, y - 5, 6, 2, 'k'); }
        else if (o.pad) { const c = o.k === 'tyre' ? 's' : o.k === 'ask' ? 'y' : 'l', g = o.done ? 0 : (m.t >> 4) % 2; R(ox - 12 - g, y - 14 - g, 24 + g * 2, 28 + g * 2, c); R(ox - 10, y - 12, 20, 24, o.done ? c : '#59638f'); if (!o.done) for (let i = 0; i < 3; i++) R(ox - 2 - i * 2, y - 6 + i * 4, 4 + i * 4, 2, c); const r = o.lane > 1, bx = r ? X0 + W + 2 : X0 - 13; if (o.k === 'ask' && !o.done) m.put(SPRITE[o.job.who], bx, y - 8 - (m.t >> 4) % 2); if (!o.done) tag(o.name, ox, y - 23, c, 'k'); }
      }
      // the car
      const up = air ? Math.round(Math.sin((1 - air / 52) * Math.PI) * 13) : 0, cy = CY - 11 - up + sy; R(x - 7 + up * .3, CY - 8 + up * .8, 14, 20, 'rgba(8,10,40,.3)'); CAR.forEach((r, j) => { const s = Math.round(turn * (10 - j) * .16); [...r].forEach((c, i) => { if (c !== '.') R(x - 7 + s + i, cy + j, 1, 1, fix && c === 'y' ? '#8cc36a' : c); }); }); for (let i = 0; i < 4 - wheels; i++) { const wx = [6, -7, 6, -7][i], wy = [3, 16, 16, 3][i]; R(x + wx + Math.round(turn * (10 - wy) * .16), cy + wy, 1, 3, '#8a93b8'); }
      if (job) { R(x - 4, cy + 11, 8, 5, 'k'); R(x - 3, cy + 12, 6, 3, job.icon); if (job.who === 'alin') R(x - 2, cy + 12, 4, 1, 'o'); }
      if (horn > 18) for (const s of [-1, 1]) for (let i = 0; i < 3; i++) R(x + s * (9 + i * 2), cy - 3 - i, 1, 3 + i, 'o');
      for (const b of bits) if (b.c === 'cap') { R(b.x - 2, b.y - 2, 5, 5, 'a'); R(b.x - 1 + (b.t >> 3) % 2, b.y - 1, 2, 2, 'k'); } else R(b.x, b.y, 2, 2, b.c);
      for (const q of notes) tag(q.s, q.x, q.y, 'k', q.c);
      // what you're carrying, and what's coming
      R(0, 0, m.w, 13, 'k'); for (let i = 0; i < 4; i++) { const wx = 3 + i * 10; R(wx, 3, 8, 7, i < wheels ? 'a' : 'i'); R(wx + 1, 2, 6, 9, i < wheels ? 'a' : 'i'); R(wx + 3, 5, 2, 3, 'k'); }
      if (fix) { const w = m.w - 52; R(48, 3, w, 7, 'n'); R(48, 3, w * fix / 460, 7, 'l'); const s = L('ASPHALT', 'ASFALT'); m.text(s, 48 + w / 2 - width(s) / 2, 4, 'o'); } else if (job) { const s = `${job.name} > ${job.to}`, w = m.w - 52; R(48, 3, w, 7, 'n'); R(48, 3, w * Math.max(0, job.good) / 100, 7, job.good < 35 ? 'm' : job.good < 70 ? '#a86a12' : 'g'); m.text(s, 48 + w / 2 - width(s) / 2, 4, 'o'); }
      if (told) { const s = told.r ? told.s + ' >' : '< ' + told.s, w = width(s) + 8, tx = told.r ? m.w - w - 2 : 2; R(tx, 17, w, 11, 'k'); R(tx + 1, 18, w - 2, 9, 'y'); m.text(s, tx + 4, 20, 'k'); }
      if (!m.demo && gone < 230) { const a = L('STEER LEFT AND RIGHT', 'STÂNGA ȘI DREAPTA'), b = L('TAP TO HONK', 'O ATINGERE E CLAXONUL'); for (const [s, y] of [[a, 50], [b, 62]]) tag(s, m.w / 2, y, 'k', 'y'); }
      if (big) { const k = width(big.s, 2) < m.w - 6 ? 2 : 1, h = 5 * k + 12; R(0, 34, m.w, h, 'k'); R(0, 34, m.w, 1, big.c); R(0, 33 + h, m.w, 1, big.c); m.centre(big.s, 40, big.c, k); }
    },
  };
  function tag(s, x, y, bg, c) { const w = width(s), X = Math.round(Math.max(2, Math.min(m.w - w - 6, x - w / 2 - 2))); R(X - 1, y - 2, w + 6, 11, bg); m.text(s, X + 2, y + 1, c); }
}
