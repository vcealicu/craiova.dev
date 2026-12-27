import { L } from '../site.js';
import { width } from '../font.js';
import { horse, drawHorse } from '../horse.js';
// Arena polo at sunset. Tea rides Colonel, Ana rides Morita, you pick one and the other is on your
// team. The horse goes where you point and hits when you say. The yard is the one Colonel runs in.
export const size = (tall) => (tall ? [144, 184] : [208, 150]);
const FL = 430, GOAL = 19, TEAM = [
  { id: 'colonel', name: 'COLONEL', rider: 'TEA', max: 1.95, turn: .062, reach: 15, push: 1, what: L(['STRONG', 'JUMPS THE POLE'], ['PUTERNIC', 'SARE BARA']) },
  { id: 'morita', name: 'MORITA', rider: 'ANA', max: 2.1, turn: .085, reach: 18, push: .6, what: L(['QUICK', 'TURNS TIGHTLY'], ['IUTE', 'ÎNTOARCE STRÂNS']) },
];
const SEAT = ['r', 'y', 'b', '#3aa6c9', '#e8762c', 'v', 'r', 'y', 'f'];
export function make(m) {
  const tall = m.h > m.w, R = m.rect.bind(m), top = tall ? 86 : 74, FD = m.h - top - 14, mid = FD / 2, clampY = (y) => Math.max(2, Math.min(FD, y));
  let phase, pick, you, mate, foes, ball, cam, clock, us, them, streak, notes, dust, big, bump, carrot, turbo, hand, dir, pause, seen, from, plan, idle;
  const note = (s, x, y, c = 'y') => notes.push({ s, x, y, t: 55, c }), say = (s, c = 'y', t = 95) => { big = { s, c, t }; }, all = () => [you, mate, ...foes];
  const rider = (o, x, y, left) => ({ x, y, vx: 0, vy: 0, left, gait: Math.random() * 6, sw: 0, hit: false, rest: 0, dizzy: 0, air: 0, ...o });
  const spd = (h) => Math.hypot(h.vx, h.vy);
  function line() { // everybody back, and the umpire throws the ball in
    Object.assign(you, { x: FL / 2 - 60, y: mid + 14, vx: 0, vy: 0, left: false, sw: 0, air: 0 }); Object.assign(mate, { x: FL / 2 - 95, y: mid - 18, vx: 0, vy: 0, left: false, sw: 0, air: 0 });
    const n = us < 2 ? 1 : us < 6 ? 2 : 3; while (foes.length < n) foes.push(rider({ id: ['chestnut', 'black', 'palomino'][foes.length], max: 1.4, turn: .05, reach: 13, push: .5, foe: true }, 0, 0, true)); foes.forEach((f, i) => Object.assign(f, { x: FL / 2 + 75 + i * 26, y: clampY(mid + [6, -22, 28][i]), vx: 0, vy: 0, left: true, sw: 0, max: Math.min(1.88, 1.3 + us * .05 - i * .06) }));
    ball = { x: FL / 2, y: Math.random() < .5 ? 3 : FD - 3, vx: (Math.random() - .5) * .6, vy: 0, by: null, from: FL / 2 }; ball.vy = ball.y < mid ? 1.1 : -1.1; pause = 34; bump = us > 0 ? { x: FL * (.3 + Math.random() * .4), y: 14 + Math.random() * (FD - 40), h: 26 } : null; m.beep([392, 523], .08);
  }
  function goal(ours) {
    if (ours) { us++; streak++; const far = ball.by && ball.x - ball.from > 150, own = ball.by === you, n = 10 + Math.min(4, streak - 1) * 5 + (far ? 5 : 0); m.add(n); clock = Math.min(80 * 60, clock + Math.max(5, 14 - us * .7) * 60); say(far ? L('FROM MILES AWAY +', 'DIN CELĂLALT CAPĂT +') + n : own ? L('GOAL! +', 'GOOOL! +') + n : `${mate.rider}! +${n}`, 'y', 100); m.beep([523, 659, 784, 1047, 784, 1047], .08); } else { them++; streak = 0; clock -= 8 * 60; say(L('THEY SCORED. -8 SECONDS', 'NE DĂDURĂ GOL. -8 SECUNDE'), 'p', 100); m.beep([330, 262, 196], .12, 'triangle'); }
    pause = -80; ball.dead = true;
  }
  function strike(h, tx, ty, power, off = 0) { const a = Math.atan2(ty - ball.y, tx - ball.x) + off; ball.vx = Math.cos(a) * power; ball.vy = Math.sin(a) * power; ball.from = ball.x; ball.by = h; for (let i = 0; i < 6; i++) dust.push([ball.x, ball.y, (Math.random() - .5) * 1.6 - ball.vx * .15, -Math.random() * 1.3, 18]); }
  const swing = () => { if (phase !== 'play' || m.ended || you.sw || pause > 0) return; you.sw = 15; you.hit = false; m.beep(210, .04, 'triangle'); };
  function contact() { // yours. Pointing roughly at the goal is enough
    const f = you.left ? -1 : 1, dx = (ball.x - you.x) * f, dy = ball.y - you.y; if (you.hit || ball.dead || dx < -11 || dx > you.reach + 8 || Math.abs(dy) > you.reach - 2) return; you.hit = true;
    const v = spd(you), a = v > .35 ? Math.atan2(you.vy, you.vx) : f > 0 ? 0 : Math.PI, g = Math.atan2(mid - ball.y, FL + 6 - ball.x); let d = g - a; d = Math.atan2(Math.sin(d), Math.cos(d)); const b = Math.abs(d) < .8 ? a + d * .75 : a, clean = dx > 1 && dx < 16 && Math.abs(dy) < 7, p = 2.7 + v * .8 + (clean ? .9 : 0) + (turbo ? .5 : 0);
    if (foes.some((q) => ball.by === q)) { m.add(1); note(L('+1 STOLEN', '+1 LUATĂ'), you.x, you.y - 44); } strike(you, ball.x + Math.cos(b) * 60, ball.y + Math.sin(b) * 60, p); if (clean) note(L('CLEAN', 'CURAT'), ball.x, ball.y - 14, 'o'); m.beep(clean ? [740, 990] : 560, .05);
  }
  function ride(h, tx, ty, max) { // towards a place, the way something that weighs half a ton does it
    const dx = tx - h.x, dy = ty - h.y, d = Math.hypot(dx, dy) || 1, go = Math.min(1, d / 14) * max; h.vx += (dx / d * go - h.vx) * h.turn; h.vy += (dy / d * go * .8 - h.vy) * h.turn * 1.15;
  }
  function think(h, gx, others) { // the ones nobody is steering
    if (h.rest) h.rest--; if (h.dizzy) { h.dizzy--; h.vx *= .93; h.vy *= .93; return; } const s = gx > h.x ? 1 : -1, way = gx > FL / 2 ? 1 : -1, near = Math.hypot(ball.x - h.x, ball.y - h.y), mine = others.every((o) => o === h || Math.hypot(ball.x - o.x, ball.y - o.y) + (o === you ? -34 : 0) > near);
    if (mine) { const ahead = ball.x + ball.vx * 14, side = (ahead - h.x) * way; ride(h, side < 2 ? ahead - way * 34 : ahead - way * 4, side < 2 ? ball.y + (h.y > ball.y ? 17 : -17) : ball.y + ball.vy * 12, h.max); } else ride(h, Math.max(20, Math.min(FL - 20, ball.x + way * (h === mate ? 70 : -48))), clampY(mid + (h.y > mid ? 20 : -20)), h.max * .8);
    const dx = (ball.x - h.x) * (h.left ? -1 : 1); if (!h.rest && !h.sw && !ball.dead && dx > -6 && dx < h.reach + 5 && Math.abs(ball.y - h.y) < 11 && (h.vx * way > .1)) { h.sw = 15; h.rest = h === mate ? 60 : 72 - Math.min(26, us * 2); h.plan = { x: gx, off: (Math.random() - .5) * (h === mate ? .75 : Math.max(.45, 1.1 - us * .05)), p: 2.3 + Math.random() * .9 + Math.min(.7, us * .06) }; } if (h.sw === 9 && h.plan) { if (Math.hypot(ball.x - h.x, ball.y - h.y) < 25 && !ball.dead) { strike(h, h.plan.x, mid, h.plan.p, h.plan.off); m.beep(420, .04); } h.plan = null; } return s;
  }
  function start(i) { pick = i; phase = 'play'; you = rider(TEAM[i], 0, 0, false); mate = rider({ ...TEAM[1 - i], max: 1.5 }, 0, 0, false); foes = []; line(); cam = you.x - m.w / 2; if (!m.demo) say(`${TEAM[i].rider} + ${TEAM[i].name}`, 'o', 70); m.beep([392, 494, 587], .07); }
  return {
    start() { phase = 'pick'; pick = 0; us = them = streak = turbo = pause = seen = idle = 0; clock = 60 * 60; notes = []; dust = []; big = bump = hand = dir = plan = null; carrot = { x: -99, y: 0, n: 500 }; cam = 0; from = m.t; ball = { x: 0, y: 0, vx: 0, vy: 0 }; foes = []; if (m.demo) { us = 2; start(Math.random() * 2 | 0); us = 2; } },
    touch(kind, id, x, y, type) {
      if (kind === 'off') { hand = null; dir = null; return; } if (phase === 'pick') { if (type === 'mouse' && kind === 'move') pick = x < m.w / 2 ? 0 : 1; if (kind === 'down' && m.t - from > 12) start(x < m.w / 2 ? 0 : 1); return; }
      if (type === 'mouse') { dir = { x: x + cam, y: y - top, at: true }; if (kind === 'down') swing(); return; }
      if (kind === 'down') { if (hand) { swing(); return; } hand = { id, x, y, moved: 0, t: m.t }; return; } if (!hand || hand.id !== id) return;
      if (kind === 'move') { const dx = x - hand.x, dy = y - hand.y, d = Math.hypot(dx, dy); hand.moved = Math.max(hand.moved, d); if (d > 5) dir = { dx: dx / d, dy: dy / d }; if (d > 16) { hand.x = x - dx / d * 16; hand.y = y - dy / d * 16; } } if (kind === 'up') { hand = null; swing(); } // lifting your finger is the swing, and the horse goes on the way it was going
    },
    press(k) { if (phase === 'pick') { if (k === 'left') pick = 0; if (k === 'right') pick = 1; if (k === 'fire' && m.t - from > 12) start(pick); return; } if (k === 'fire') swing(); },
    auto() { // gets behind the ball, rides through it, and is a bit late like anybody
      if (phase === 'pick') { if (m.t - from > 30) start(Math.random() * 2 | 0); return; } if (m.t % 9 === 0) { const x = ball.x + ball.vx * 10, y = ball.y + ball.vy * 10, back = x - you.x < 6; plan = { x: back ? x - 30 : x + 14, y: clampY((back ? y + (you.y > y ? 15 : -15) : y + (y - mid) * .1) + (Math.random() - .5) * 7), at: true }; } dir = plan; const dx = (ball.x - you.x) * (you.left ? -1 : 1);
      if (!you.sw && !pause && dx > -4 && dx < 17 && Math.abs(ball.y - you.y) < 10 && you.vx > .2) { if (++seen > 5) { seen = Math.random() < .3 ? -14 : 0; swing(); } } else if (seen > 0) seen = 0;
    },
    step() {
      notes = notes.filter((n) => { n.y -= .2; return --n.t > 0; }); dust = dust.filter((d) => { d[0] += d[2]; d[1] += d[3]; d[3] += .09; return --d[4] > 0; }); if (big && --big.t <= 0) big = null; if (phase === 'pick') return;
      if (m.ended) { for (const h of all()) { h.vx *= .95; h.vy *= .95; } return; } if (pause < 0) { if (++pause === 0) line(); } else if (pause > 0) pause--; else if ((clock -= 1) <= 0) { m.over(us > them ? L(`${us} to ${them}. Colonel and Morita got a carrot each, and then another one each.`, `${us} la ${them}. Colonel și Morita primiră câte un morcov, apoi încă unul.`) : L(`${us} to ${them}. The horses say it was the umpire.`, `${us} la ${them}. Caii zic că de vină fu arbitrul.`)); return; }
      const k = m.keys, l = k.has('left'), r = k.has('right'), u = k.has('up'), d = k.has('down'), top2 = you.max * (turbo ? 1.28 : 1); if (turbo) turbo--;
      if (l || r || u || d) { dir = null; ride(you, you.x + (r - l) * 60, you.y + (d - u) * 60, top2); } else if (dir?.at) ride(you, dir.x, dir.y, top2); else if (dir) ride(you, you.x + dir.dx * 60, you.y + dir.dy * 60, hand ? top2 : top2 * .85); else ride(you, you.x, you.y, 0);
      if (l || r || u || d || hand || dir?.at) idle = 0; else if (++idle > 40) { dir = null; const bx = ball.x + ball.vx * 10; ride(you, you.x < bx - 8 ? bx - 12 : bx - 36, you.x < bx - 8 ? ball.y : ball.y + (you.y > ball.y ? 16 : -16), top2 * .72); } // a polo horse goes after the ball by itself
      think(mate, FL + 6, [you, mate]); for (const f of foes) think(f, -6, foes);
      for (const h of all()) {
        if (pause > 0) { h.vx *= .8; h.vy *= .8; } h.x = Math.max(-4, Math.min(FL + 4, h.x + h.vx)); h.y = clampY(h.y + h.vy); if (Math.abs(h.vx) > .25) h.left = h.vx < 0; const v = spd(h); h.gait = (h.gait + v * .15) % 6; if (v > 1.2 && m.t % 7 === 0) dust.push([h.x - Math.sign(h.vx) * 14, h.y - 1, -h.vx * .2, -.3 - Math.random() * .4, 14]); if (h.sw) h.sw--; if (h.air) h.air--;
        if (bump && !h.air && h.y > bump.y - 2 && h.y < bump.y + bump.h + 2 && Math.abs(h.x - bump.x) < 5) { if (h.id === 'colonel' && v > 1.05) { h.air = 26; if (h === you) { m.add(2); note(L('+2 HUP!', '+2 HOP!'), h.x, h.y - 48); m.beep([392, 587], .05); } } else { h.vx *= .8; } }
      }
      if (you.sw < 12 && you.sw > 3) contact();
      for (const f of foes) { // shoulder to shoulder is allowed in polo, and there's a name for it
        const dx = f.x - you.x, dy = f.y - you.y; if (Math.abs(dx) > 20 || Math.abs(dy) > 7) continue; const s = Math.sign(dy) || 1; f.y = clampY(f.y + s * .9); you.y = clampY(you.y - s * .5); if (!f.dizzy && !pause && spd(you) > 1.2) { f.dizzy = Math.round(46 * you.push); f.vy += s * 1.6 * you.push; m.add(1); note(L('+1 RIDE-OFF', '+1 UMĂR LA UMĂR'), f.x, f.y - 46, 'o'); m.beep(130, .08, 'triangle'); }
      }
      for (const a of all()) for (const b of all()) if (a !== b && a !== you && Math.abs(a.x - b.x) < 18 && Math.abs(a.y - b.y) < 6) a.y = clampY(a.y + (a.y >= b.y ? .4 : -.4));
      if (--carrot.n <= 0 && carrot.x < 0) { carrot = { x: Math.max(20, Math.min(FL - 20, you.x + (Math.random() - .3) * 160)), y: 8 + Math.random() * (FD - 16), n: 520 }; } else if (carrot.n <= 0) carrot = { x: -99, y: 0, n: 700 }; if (carrot.x > 0 && Math.abs(carrot.x - you.x) < 18 && Math.abs(carrot.y - you.y) < 9) { carrot = { x: -99, y: 0, n: 900 }; turbo = 300; m.add(1); note(L('A CARROT!', 'UN MORCOV!'), you.x, you.y - 48, 'l'); m.beep([440, 554, 659, 880], .05); }
      const near = (x) => Math.abs(ball.y - mid) < GOAL + (x ? 0 : 0); ball.x += ball.vx; ball.y += ball.vy; ball.vx *= .984; ball.vy *= .984; if (ball.y < 0 || ball.y > FD) { ball.y = Math.max(0, Math.min(FD, ball.y)); ball.vy *= -.7; m.beep(170, .03, 'triangle'); }
      if (ball.dead) { ball.vx *= .8; ball.vy *= .8; } else if (ball.x > FL || ball.x < 0) { if (near()) goal(ball.x > FL); else { ball.x = Math.max(0, Math.min(FL, ball.x)); ball.vx *= -.6; m.beep(170, .03, 'triangle'); } } else if (Math.abs(ball.vx) + Math.abs(ball.vy) < .05 && Math.min(ball.x, FL - ball.x) < 4) ball.vx = ball.x < 9 ? .8 : -.8; // stuck on the boards
      const want = Math.max(-26, Math.min(FL + 26 - m.w, you.x * .62 + ball.x * .38 - m.w / 2 + 6)), lim = you.x - m.w / 2; cam += (Math.max(lim - m.w * .3, Math.min(lim + m.w * .3, want)) - cam) * .08;
    },
    draw() {
      yard(); if (phase === 'pick') { chooser(); return; } const X = (x) => x - cam, Y = (y) => top + y;
      const lean = (y) => Math.round((mid - y) * .22), post = (x, y) => { const px = X(x) + lean(y); R(px - 2, Y(y), 6, 2, 'rgba(30,18,20,.35)'); for (let i = 0; i < 8; i++) R(px - 1, Y(y) - 31 + i * 4, 3, 4, i % 2 ? 'o' : 'r'); R(px - 1, Y(y) - 33, 3, 2, 'y'); }, net = (x) => { const s = x ? 1 : -1; for (let i = -GOAL; i <= GOAL; i++) { const px = X(x) + lean(mid + i); R(px, Y(mid + i), 1, 1, 'o'); if (i % 4 === 0) R(s > 0 ? px + 1 : px - 12, Y(mid + i) - 4, 12, 1, 'rgba(241,242,247,.55)'); } for (const j of [0, 6, 12]) for (let i = -GOAL; i <= GOAL; i++) R(X(x) + lean(mid + i) + s * j, Y(mid + i) - 4, 1, 1, 'rgba(241,242,247,.55)'); }; net(0); net(FL); const order = all().map((h) => [h.y, () => mount(h)]); order.push([ball.y + .5, () => { R(X(ball.x) - 2, Y(ball.y) - 1, 5, 2, 'rgba(30,18,20,.35)'); const b = Math.abs(ball.vx) > 1.5 ? (m.t >> 2) % 2 : 0; R(X(ball.x) - 2, Y(ball.y) - 5 - b, 5, 3, 'o'); R(X(ball.x) - 1, Y(ball.y) - 6 - b, 3, 5, 'o'); R(X(ball.x) - 1, Y(ball.y) - 3 - b, 3, 1, 'r'); }]);
      for (const x of [0, FL]) for (const s of [-1, 1]) order.push([mid + s * GOAL, () => post(x, mid + s * GOAL)]); if (bump) order.push([bump.y + 1, () => { const x = X(bump.x) + 5; R(x - 3, Y(bump.y) - 11, 2, 12, 'o'); R(x - 5, Y(bump.y), 6, 2, 'o'); }], [bump.y + bump.h, () => { const x = X(bump.x); for (let i = 0; i < bump.h; i++) R(x + 3 - Math.round(i * .38), Y(bump.y + i) - 7, 4, 3, (i >> 2) % 2 ? '#3f86ab' : 'o'); R(x - 6, Y(bump.y + bump.h) - 11, 2, 12, 'o'); R(x - 8, Y(bump.y + bump.h), 6, 2, 'o'); }]); if (carrot.x > 0 && (carrot.n > 90 || (carrot.n >> 4) % 2)) order.push([carrot.y, () => { const x = X(carrot.x), y = Y(carrot.y); R(x - 4, y - 4, 7, 3, '#e8762c'); R(x - 6, y - 3, 2, 1, '#e8762c'); R(x + 3, y - 6, 3, 2, 'l'); R(x + 3, y - 3, 4, 1, 'g'); }]);
      for (const d of dust) R(X(d[0]), Y(d[1]), 2, 2, '#c9ad89'); order.sort((a, b) => a[0] - b[0]).forEach((o) => o[1]());
      // is it within reach, and where is it if you can't see it
      if (!ball.dead) { const dx = (ball.x - you.x) * (you.left ? -1 : 1), bx = X(ball.x), by = Y(ball.y); if (dx > -11 && dx < you.reach + 8 && Math.abs(ball.y - you.y) < you.reach - 2) { R(bx - 6, by - 10, 3, 1, 'y'); R(bx - 6, by - 10, 1, 3, 'y'); R(bx + 5, by - 10, 3, 1, 'y'); R(bx + 7, by - 10, 1, 3, 'y'); R(bx - 6, by + 1, 3, 1, 'y'); R(bx - 6, by - 1, 1, 3, 'y'); R(bx + 5, by + 1, 3, 1, 'y'); R(bx + 7, by - 1, 1, 3, 'y'); } if (bx < 3 || bx > m.w - 3) { const e = bx < 3 ? 3 : m.w - 9; R(e, by - 7, 6, 9, 'k'); m.text(bx < 3 ? '<' : '>', e + 2, by - 5, 'y'); } }
      for (const n of notes) { const w = width(n.s), nx = Math.max(3, Math.min(m.w - w - 3, X(n.x) - w / 2)); R(nx - 2, Y(n.y) - 2, w + 4, 9, 'k'); m.text(n.s, nx, Y(n.y), n.c); }
      R(0, 0, m.w, 13, 'k'); const c = Math.max(0, Math.ceil(clock / 60)); m.text(`${us}:${them}`, 4, 4, 'o'); m.text(String(c), m.w - 4 - width(String(c)), 4, c <= 10 ? 'p' : 'y'); const bw = m.w - 62, bx = 28; R(bx, 3, bw, 7, '#8f7355'); for (const h of all()) R(bx + 1 + h.x / FL * (bw - 4), 3 + h.y / FD * 5, 2, 2, h === you ? 'y' : h === mate ? 'o' : 'b'); R(bx + 1 + Math.max(0, Math.min(1, ball.x / FL)) * (bw - 3), 4 + Math.max(0, Math.min(1, ball.y / FD)) * 4, 1, 1, 'k'); R(bx, 3, 1, 7, 'r'); R(bx + bw - 1, 3, 1, 7, 'l');
      if (!m.demo && us + them === 0 && clock > 52 * 60) { const s = [L('SCORE ON THE RIGHT >', 'DAI GOL ÎN DREAPTA >'), hand || dir && !dir.at ? L('LIFT YOUR FINGER TO HIT', 'RIDICI DEGETUL ȘI LOVEȘTI') : L('CLICK OR SPACE TO HIT', 'CLICK SAU SPACE LOVEȘTE')]; s.forEach((q, i) => { const w = width(q) + 8; R(m.w / 2 - w / 2, m.h - 25 + i * 11, w, 10, 'k'); m.centre(q, m.h - 22 + i * 11, 'y'); }); }
      if (big) { const z = width(big.s, 2) < m.w - 6 ? 2 : 1, h = 5 * z + 12; R(0, 22, m.w, h, 'k'); R(0, 22, m.w, 1, big.c); R(0, 21 + h, m.w, 1, big.c); m.centre(big.s, 28, big.c, z); }
    },
  };
  function mount(h) {
    const x = Math.round(h.x - cam), y = top + Math.round(h.y), up = h.air ? Math.round(Math.sin(h.air / 26 * Math.PI) * 14) : 0, v = spd(h); if (x < -40 || x > m.w + 40) return; R(x - 13, y - 1, 26, 3, 'rgba(30,18,20,.32)'); if (h === you) { R(x - 15, y + 2, 30, 1, 'y'); R(x - 17, y, 2, 2, 'y'); R(x + 15, y, 2, 2, 'y'); }
    drawHorse(R, horse(h.id, h.foe ? 'b' : 'r', h.air ? 3 : v < .3 ? -1 : h.gait | 0, h.sw ? Math.min(5, 1 + (15 - h.sw) / 3 | 0) : 0), x, y - up, h.left); if (h.dizzy) for (let i = 0; i < 3; i++) R(x - 6 + ((m.t >> 3) + i * 5) % 13, y - 44 - (i % 2) * 2, 2, 2, 'y'); if (h === you && turbo) for (let i = 0; i < 3; i++) R(x + (h.left ? 20 : -26) + (m.t * 3 + i * 7) % 8 * (h.left ? 1 : -1), y - 8 - i * 7, 6, 1, 'o');
  }
  function yard() { // the sky first, then hills, poplars, the tents with the hay, the seats and the rail
    const bands = ['#5d6ea6', '#8f86ad', '#c99a9c', '#eab07a', '#f8d083'], H = top - 26; bands.forEach((c, i) => R(0, i * H / 5, m.w, H / 5 + 1, c)); const sx = Math.round(m.w * .72 - cam * .04); R(sx - 6, H - 17, 13, 9, '#ffe9b0'); R(sx - 4, H - 19, 9, 13, '#ffe9b0');
    for (let x = -4; x < m.w + 4; x += 4) { const q = (x + cam * .12) / 60; R(x, H - 13 - Math.round(Math.sin(q) * 5 + Math.sin(q * 2.3) * 3), 4, 34, '#6d7399'); }
    const f = Math.floor(cam * .5 / 34); for (let i = f - 1; i < f + m.w / 34 + 2; i++) { const x = Math.round(i * 34 - cam * .5), q = ((i * 7) % 5 + 5) % 5; if (q < 3) { const h = 34 + q * 5, g = H + 14; R(x + 8, g - h, 2, h, '#4a3a44'); for (let j = 6; j < h - 6; j += 4) { const w = Math.round(Math.sin(j / h * Math.PI) * 8) + 1; for (let u = 1; u <= w; u += 2) { R(x + 8 - u, g - h + j - u / 2 + 2, 1, 4, '#5e4a50'); R(x + 9 + u, g - h + j - u / 2 + 2, 1, 4, '#5e4a50'); } } } else for (let j = 0; j < 22; j += 3) R(x + 10 - j * .4, H - 8 + j, Math.round(j * .8) + 2, 3, j % 2 ? '#1f3b38' : '#2a4b45'); }
    const F = top - 9, B = 118, b = Math.floor(cam * .85 / B); R(0, F - 6, m.w, 12, '#7d8a4c');
    for (let i = b - 1; i < b + m.w / B + 2; i++) {
      const x = Math.round(i * B - cam * .85); R(x, F - 24, 70, 10, '#efe6cf'); R(x + 2, F - 26, 66, 2, '#fbf5e4'); R(x, F - 14, 70, 17, '#ddd1b4'); for (let j = 0; j < 70; j += 10) R(x + j, F - 25, 1, 28, '#b9ab8c'); R(x + 31, F - 12, 18, 15, '#3a2c2a'); R(x + 33, F - 5, 7, 7, '#c79a45'); R(x + 40, F - 6, 8, 8, '#d9ae58'); R(x + 43, F - 3, 2, 2, '#a87c30'); // hay
      R(x + 74, F - 27, 40, 4, '#a14a35'); R(x + 75, F - 23, 2, 26, 'u'); R(x + 111, F - 23, 2, 26, 'u'); for (let r = 0; r < 3; r++) for (let j = 0; j < 6; j++) { const q = ((i * 5 + r * 4 + j * 7) % 9 + 9) % 9, sx2 = x + 78 + j * 5.6, sy = F - 19 + r * 7; if ((q + r) % 3 === 1) { const hop = big && big.c === 'y' && (m.t >> 3) % 2 === j % 2 ? 1 : 0; R(sx2, sy - 3 - hop, 4, 3, 'c'); R(sx2, sy - 4 - hop, 4, 1, q % 2 ? 'k' : 'u'); R(sx2 - 1, sy - hop, 5, 4, SEAT[(q + 3) % 9]); } else { R(sx2, sy, 4, 4, SEAT[q]); R(sx2, sy + 4, 4, 1, '#3a2c2a'); } }
    }
    R(0, F + 3, m.w, m.h, '#a98a68'); R(0, F + 3, m.w, 4, '#93765a'); for (let i = Math.floor(cam / 23) - 1; i < cam / 23 + m.w / 23 + 1; i++) for (let j = 0; j < 5; j++) { const q = ((i * 31 + j * 17) % 13 + 13) % 13; R(i * 23 - cam + q, top + 4 + j * (FD / 5) + q, 5 + q % 4, 1, q % 2 ? '#9a7c5c' : '#b89a78'); }
    for (const [x, c] of [[FL / 2, '#c9ad89'], [FL * .25, '#b89a78'], [FL * .75, '#b89a78']]) R(x - cam, top - 2, 1, FD + 6, c); const rail = (y) => { R(0, y - 9, m.w, 2, 'o'); R(0, y - 5, m.w, 1, '#d5d9e8'); for (let i = Math.floor(cam / 28); i < cam / 28 + m.w / 28 + 1; i++) R(i * 28 - cam, y - 11, 2, 12, 'o'); }; rail(top - 3); if (m.h - (top + FD) > 8) { R(0, m.h - 5, m.w, 1, '#93765a'); }
  }
  function chooser() {
    R(0, 0, m.w, 13, 'k'); m.centre(L('WHO DO YOU RIDE?', 'PE CINE CĂLĂREȘTI?'), 4, 'y'); TEAM.forEach((h, i) => { const x = m.w * (i ? .75 : .25), on = pick === i, y = top + FD * .5 + 4; R(x - m.w / 4 + 3, y - 62, m.w / 2 - 6, 88, on ? 'y' : 'k'); R(x - m.w / 4 + 4, y - 61, m.w / 2 - 8, 86, on ? '#b89a78' : '#8f7355'); R(x - 14, y - 1, 28, 3, 'rgba(30,18,20,.32)'); drawHorse(R, horse(h.id, 'r', on ? (m.t / 6 | 0) % 6 : -1, 0), x - 2, y, i === 1); const t = (s, yy, c) => m.text(s, x - width(s) / 2, yy, c); t(h.name, y + 5, 'k'); t(h.rider, y + 13, 'm'); }); const q = TEAM[pick], s = q.what.join(', '); R(0, m.h - 13, m.w, 13, 'k'); m.centre(s, m.h - 9, 'o');
  }
}
