import { L } from '../site.js';
import { width } from '../font.js';
import { SPRITE } from '../sprites.js';
// Toni against every boss in Craiova. He never hits anybody. He dodges so closely that each near
// miss takes something out of the boss, so the brave way is also the quick one.
export const size = (tall) => (tall ? [144, 190] : [208, 150]);
const BOSS = [
  { id: 'groapa', name: L('THE POTHOLE', 'GROAPA'), say: L('THEY FIXED ME LAST WEEK', 'MĂ REPARARĂ SĂPTĂMÂNA TRECUTĂ'), bye: L('FILLED IN, FOR A MONTH', 'O ASTUPARĂ, PENTRU O LUNĂ'), bg: '#59638f', bg2: '#515a84' },
  { id: 'ghiseul', name: L('THE COUNTER', 'GHIȘEUL'), say: L('ONE MORE COPY IS MISSING', 'MAI LIPSEȘTE O COPIE'), bye: L('BACK IN FIVE MINUTES', 'REVIN ÎN CINCI MINUTE'), bg: '#6d7a5a', bg2: '#657252' },
  { id: 'sefu', name: L('THE BOSS', 'ȘEFU\''), say: L('GOT FIVE MINUTES?', 'AI CINCI MINUTE?'), bye: L('IT COULD HAVE BEEN AN EMAIL', 'PUTEA FI UN EMAIL'), bg: '#3c4b7c', bg2: '#364472' },
  { id: 'canicula', name: L('THE HEATWAVE', 'CANICULA'), say: L('42 IN THE SHADE', '42 LA UMBRĂ'), bye: L('IT RAINED AT LAST', 'PLOUĂ, ÎN SFÂRȘIT'), bg: '#c96a3c', bg2: '#c06236' },
  { id: 'monolit', name: L('THE MONOLITH', 'MONOLITUL'), say: L('I HAVE NO TESTS', 'EU N-AM TESTE'), bye: L('REWRITTEN IN GO', 'ÎL RESCRISERĂ ÎN GO'), bg: '#1b2456', bg2: '#17204e' },
  { id: 'praz', name: 'PRAZILLA', say: L('EAT ME WITH OLIVES', 'MĂ MÂNCAȚI CU MĂSLINE'), bye: L('THERE WAS LEEK STEW FOR ALL', 'IEȘI MÂNCARE DE PRAZ LA TOATĂ LUMEA'), bg: '#1f5a44', bg2: '#1b523e' },
];
export function make(m) {
  const tall = m.h > m.w, top = 14, R = m.rect.bind(m), cx = m.w / 2, floor = m.h - 6, SAFE = 2.4, NEAR = 11;
  let me, at, boss, shots, sparks, bits, notes, lives, mode, t, safe, finger, combo, big, shake, bot, aim, trail;
  const say = (s, c = 'y', n = 90) => { big = { s, c, n }; }, note = (s, x, y, c = 'o', n = 34) => notes.push([s, x, y, n, c]), hard = () => .78 + Math.min(1.25, at * .085), B = () => BOSS[at % BOSS.length];
  const by = () => top + 27, spray = (x, y, c, k = 8) => { for (let i = 0; i < k; i++) bits.push([x, y, (Math.random() - .5) * 3, (Math.random() - .7) * 3, c, 22]); };
  const shoot = (x, y, a, v, k, r = 3, more = {}) => shots.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, k, r, t: 0, ...more });
  const toMe = (x, y) => Math.atan2(me.y - y, me.x - x);
  function meet() { boss = { ...B(), x: cx, hp: 100, tough: Math.min(1.25, .5 + at * .11), seen: 100, t: 0, a: 0 }; shots = []; mode = 'in'; t = 0; say(boss.name, 'y', 110); m.beep([110, 104, 98], .16, 'sawtooth'); }

  // what each of them throws. b.t counts frames, h is how hard it has become, low is when they're getting tired
  const ATTACK = {
    groapa(b, h, low) { // lumps of asphalt that come up and fall down again
      b.x = cx + Math.sin(b.t / 70) * m.w * .3; if (b.t % Math.round((low ? 50 : 66) / h) === 0) for (let i = 0; i < 4; i++) shots.push({ x: b.x, y: by() + 6, vx: (i - 1.5) * .7 + (Math.random() - .5) * .5, vy: -1.5 - Math.random() * .6, g: .045, k: 'rock', r: 4, t: 0 });
      if (b.t % Math.round(130 / h) === 60) { const x = me.x; for (let i = -1; i < 2; i++) shoot(x + i * 9, top + 4, Math.PI / 2, 1.5 * h, 'cone', 4); }
    },
    ghiseul(b, h, low) { // sheets of paper with a gap, and a stamp
      if (b.t % Math.round((low ? 58 : 78) / h) === 0) { const gap = Math.random() * (m.w - 40) + 20; for (let x = 8; x < m.w; x += 15) if (Math.abs(x - gap) > 17) shoot(x, top + 6, Math.PI / 2, .95 * h, 'form', 4); m.beep(260, .03); }
      if (b.t % Math.round(150 / h) === 90) shots.push({ x: me.x, y: me.y, vx: 0, vy: 0, k: 'stamp', r: 13, t: 0, wait: Math.round(52 / h) + 12 });
    },
    sefu(b, h, low) { // meetings, straight at you, and they split
      b.x = cx + Math.sin(b.t / 50) * m.w * .34; if (b.t % Math.round((low ? 30 : 42) / h) === 0) shoot(b.x, by() + 10, toMe(b.x, by() + 10), 1.15 * h, 'mail', 4);
      if (b.t % Math.round(130 / h) === 100) shoot(b.x, by() + 10, toMe(b.x, by() + 10), .8, 'meet', 7, { split: 70 });
    },
    canicula(b, h, low) { // rays that turn
      const n = low ? 3 : 2; if (b.t % Math.max(5, Math.round(9 / h)) === 0) { b.a += .23; for (let i = 0; i < n; i++) shoot(cx, by(), b.a + i * Math.PI * 2 / n, .95 * h, 'sun', 3); }
      if (b.t % 190 === 150) for (let i = 0; i < 14; i++) shoot(cx, by(), i / 14 * Math.PI * 2, 1.25, 'sun', 3);
    },
    monolit(b, h, low) { // slabs that fall in a column, marked beforehand
      if (b.t % Math.round((low ? 34 : 48) / h) === 0) { const w = 24, n = Math.floor(m.w / w), i = Math.random() < .5 ? Math.floor(me.x / w) : Math.random() * n | 0; shots.push({ x: Math.min(m.w - 12, i * w + 14), y: top + 2, vx: 0, vy: 0, k: 'slab', r: 10, t: 0, wait: Math.round(34 / h) + 8, s: ['SOAP', 'XML', 'PHP', 'CRON', 'V2', 'JAR'][Math.random() * 6 | 0] }); }
      if (b.t % Math.round(96 / h) === 40) for (const d of [-1, 1]) shoot(cx + d * 30, by() + 8, toMe(cx + d * 30, by() + 8) + d * .25, 1.1 * h, 'bug', 4);
    },
    praz(b, h, low) { // a bit of everything, and leeks that sweep
      b.x = cx + Math.sin(b.t / 60) * m.w * .25; if (b.t % Math.round((low ? 46 : 62) / h) === 0) { const n = 9; for (let i = 0; i < n; i++) shoot(b.x, by() + 12, Math.PI * (.12 + .76 * i / (n - 1)) + Math.sin(b.t) * .12, 1.05 * h, 'leek', 4); }
      if (b.t % Math.round(140 / h) === 70) { const d = Math.random() < .5 ? 1 : -1; shots.push({ x: d > 0 ? -12 : m.w + 12, y: Math.max(by() + 34, Math.min(floor - 8, me.y)), vx: d * 1.7 * h, vy: 0, k: 'long', r: 5, t: 0 }); }
    },
  };
  function ouch() {
    if (safe) return; lives--; safe = 110; combo = 0; shake = 10; spray(me.x, me.y, 'r', 16); m.beep([200, 140, 90], .08, 'sawtooth'); note(L('OW', 'AU'), me.x - 4, me.y - 16, 'p'); shots = shots.filter((s) => Math.hypot(s.x - me.x, s.y - me.y) > 34);
    if (lives <= 0) m.over(L(`${B().name} got him. Toni says he slipped.`, `Îl prinse ${B().name}. Toni zice că alunecă.`));
  }
  function graze(s) { // that close
    s.near = true; combo = Math.min(9, combo + 1); m.add(combo > 5 ? 2 : 1); note('+' + (combo > 5 ? 2 : 1), me.x + (s.x > me.x ? -12 : 6), me.y - 10, combo > 5 ? 'y' : 'o', 22); m.beep(480 + combo * 60, .035); sparks.push({ x: me.x, y: me.y, px: me.x, py: me.y, t: 0, n: 1.5 + combo * .22 }); trail = 8;
  }
  function tired(n) { if (mode !== 'fight') return; boss.hp -= n / boss.tough; if (boss.hp > 0) return; boss.hp = 0; mode = 'out'; t = 0; for (const s of shots) spray(s.x, s.y, 'y', 2); shots = []; m.add(15 + at * 5); lives = Math.min(5, lives + 1); say(boss.bye, 'l', 170); m.beep([392, 523, 659, 784], .1); }
  // ---- the bosses. x and y is the middle, hit is when something has just got to them
  function eyes(x, y, w, hit, out, c = 'o') { const lx = Math.max(-2, Math.min(2, (me.x - x) / 30)), ly = Math.max(-1, Math.min(2, (me.y - y) / 50)); for (const s of [-1, 1]) { const X = x + s * w; if (out || hit) { R(X - 4, y, 8, 2, 'k'); if (hit) R(X - s * 3 - 1, y - 2, 3, 2, 'k'); continue; } R(X - 5, y - 4, 10, 9, 'k'); R(X - 4, y - 3, 8, 7, c); R(X - 1 + lx, y - 1 + ly, 3, 3, 'k'); R(X - 6, y - 7, 12, 2, 'k'); R(X - 6 * s - (s > 0 ? 0 : 3), y - 5, 3, 2, 'k'); } }
  const draws = {
    groapa(x, y, g, hit, out) { R(x - 34, y - 12, 68, 26, '#2a3052'); R(x - 40, y - 6, 80, 15, '#2a3052'); R(x - 28, y - 16, 56, 34, '#2a3052'); R(x - 34, y - 4, 68, 13, 'k'); R(x - 26, y - 11, 52, 26, 'k'); for (let i = 0; i < 9; i++) { const X = x - 32 + i * 8; R(X, y - 14 - (i * 5) % 4, 6, 4, '#7d86ad'); R(X + 2, y + 13 + (i * 3) % 4, 6, 4, '#7d86ad'); } eyes(x, y - 4, 13, hit, out); R(x - 11, y + 7, 22, out ? 2 : 5 + g, 'm'); for (let i = 0; i < 5; i++) if (!out) R(x - 10 + i * 4, y + 7, 2, 2, 'o'); R(x + 24, y - 24, 2, 12, 'u'); R(x + 16, y - 30, 18, 8, 'y'); m.text('GATA', x + 18, y - 28, 'k'); },
    ghiseul(x, y, g, hit, out) { R(x - 46, y - 24, 92, 48, 'k'); R(x - 45, y - 23, 90, 46, '#9c7b52'); R(x - 40, y - 12, 80, 27, 'k'); R(x - 39, y - 11, 78, 25, out ? 't' : 's'); R(x - 34, y - 21, 68, 8, 'o'); m.text(out ? L('CLOSED', 'ÎNCHIS') : L('COUNTER 4', 'GHIȘEUL 4'), x - (out ? 12 : 17), y - 19, 'm'); if (out) { for (let i = 0; i < 8; i++) R(x - 39, y - 11 + i * 3, 78, 1, 'a'); } else { R(x - 12, y - 9, 24, 23, 'c'); R(x - 14, y - 12, 28, 6, 'd'); R(x - 15, y - 9, 4, 12, 'd'); R(x + 11, y - 9, 4, 12, 'd'); eyes(x, y - 1, 6, hit, out); R(x - 4, y + 8, 8, 2, 'm'); } R(x - 46, y + 15, 92, 8, 'u'); R(x - 46, y + 15, 92, 2, '#8a5238'); R(x + 20, y + 9, 12, 6, 'o'); R(x + 21, y + 7, 12, 6, 'w'); R(x - 32, y + 10 - g * 3, 8, 5, 'm'); R(x - 30, y + 5 - g * 3, 4, 5, 'u'); },
    sefu(x, y, g, hit, out) { R(x - 25, y + 8, 50, 14, 'k'); R(x - 24, y + 9, 48, 13, 'n'); R(x - 5, y + 9, 10, 13, 'o'); R(x - 2, y + 9, 4, 13, 'r'); R(x - 15, y - 20, 30, 31, 'k'); R(x - 14, y - 19, 28, 29, 'c'); R(x - 14, y - 20, 28, 6, 'a'); R(x - 15, y - 18, 4, 11, 'a'); R(x + 11, y - 18, 4, 11, 'a'); eyes(x, y - 4, 7, hit, out); R(x - 6, y + 4, 12, out ? 1 : 2 + g * 2, 'm'); R(x + 24, y - 8 - g * 2, 9, 16, 'k'); R(x + 25, y - 7 - g * 2, 7, 13, 's'); R(x + 27, y - 4 - g * 2, 3, 3, 'r'); R(x - 34, y + 2, 9, 9, 'o'); R(x - 36, y + 4, 2, 4, 'o'); m.text('1', x - 31, y + 4, 'm'); },
    canicula(x, y, g, hit, out) { for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2 + m.t / 90, r = 27 + (i % 2 ? g * 3 : 3 - g * 3); if (!out) for (let q = 20; q < r; q += 3) R(x + Math.cos(a) * q - 2, y + Math.sin(a) * q - 2, 5, 5, i % 2 ? 'y' : 'r'); } const c = out ? 'a' : 'y'; for (let j = -19; j <= 19; j++) { const w = Math.floor(Math.sqrt(361 - j * j)); R(x - w, y + j, w * 2, 1, j % 6 === 0 ? 'w' : c); } eyes(x, y - 3, 8, hit, out); R(x - 7, y + 7, 14, 3, 'm'); if (!out) R(x - 7, y + 7, 14, 1, 'o'); else for (let i = 0; i < 14; i++) R(x - 40 + i * 6, y + 18 + (m.t * 2 + i * 17) % 40, 1, 5, 's'); R(x + 30, y - 18, 7, 26, 'o'); R(x + 32, y - 16 + (out ? 14 : 0), 3, out ? 9 : 23, 'r'); R(x + 30, y + 6, 7, 7, 'r'); },
    monolit(x, y, g, hit, out) { R(x - 36, y - 24, 72, 50, 'k'); for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) { const X = x - 35 + i * 24 + (out ? (i - 1) * 4 : 0), Y = y - 23 + j * 12 + (out ? j * 2 : 0); R(X, Y, 22, 11, out ? 'l' : ['a', '#7d86ad', 't'][(i + j) % 3]); R(X, Y + 9, 22, 2, out ? 'g' : '#59638f'); if (j === 0 || j === 3) m.text(out ? 'GO' : [['2009', 'PHP', 'XML'], ['CRON', 'SOAP', 'FTP']][j ? 1 : 0][i], X + 3, Y + 3, 'k'); } eyes(x, y - 1, 11, hit, out, 'r'); R(x - 12, y + 10, 24, 4, 'k'); for (let i = 0; i < 6; i++) R(x - 11 + i * 4, y + 10 + (i % 2) * 2, 3, 2, 'o'); for (const s of [-1, 1]) { R(x + s * 36 - 1, y - 32, 2, 10, 'k'); R(x + s * 36 - 2, y - 35, 4, 4, g ? 'r' : 'y'); } },
    praz(x, y, g, hit, out) { for (let i = 0; i < 7; i++) { const a = (i - 3) * .32 + Math.sin(m.t / 24 + i) * .06; for (let q = 0; q < 22; q += 2) R(x + Math.sin(a) * q * 1.7 - 3, y - 4 - Math.cos(a) * q, 6, 3, i % 2 ? 'g' : 'l'); } R(x - 18, y - 6, 36, 34, 'k'); R(x - 17, y - 5, 34, 12, 'l'); R(x - 17, y + 7, 34, 20, 'o'); for (let i = 0; i < 4; i++) R(x - 14 + i * 9, y - 5, 1, 32, i % 2 ? '#d5d8e6' : 'g'); eyes(x, y + 3, 8, hit, out); R(x - 9, y + 14, 18, out ? 2 : 6 + g * 2, 'm'); if (!out) for (let i = 0; i < 4; i++) { R(x - 8 + i * 5, y + 14, 2, 2, 'o'); } for (const s of [-1, 1]) { R(x + s * 24 - 6, y + 6 + g * 2 * s, 12, 5, 'l'); R(x + s * 30 - 3, y + 2 + g * 2 * s, 6, 9, 'g'); } },
  };
  return {
    start(from = 0) { me = { x: cx, y: m.h * .74, vx: 0, vy: 0, d: 1 }; at = from; lives = 5; sparks = []; bits = []; notes = []; safe = 0; finger = null; combo = 0; big = null; shake = bot = trail = 0; aim = null; meet(); },
    // your finger doesn't have to be on him. A mouse just leads the way
    touch(kind, id, x, y, type) {
      if (kind === 'off') { finger = aim = null; return; } if (type === 'mouse') { if (kind !== 'up') aim = [x, y]; return; }
      if (kind === 'down') { finger = { id, x, y }; aim = null; } else if (finger?.id === id) { if (kind === 'up') { finger = null; return; } go((x - finger.x) * 1.25, (y - finger.y) * 1.25); finger.x = x; finger.y = y; }
    },
    auto() { // looks a few frames ahead in eight directions, and likes it close
      if (m.t % 2) return; let best = null; for (let i = 0; i < 9; i++) { const a = i / 8 * Math.PI * 2, k = i === 8 ? 0 : 1; let bad = 0; for (const f of [2, 5, 9, 13, 18, 24]) { const x = me.x + Math.cos(a) * k * 1.7 * f, y = me.y + Math.sin(a) * k * 1.7 * f; if (x < 7 || x > m.w - 7 || y < by() + 30 || y > floor - 4) bad += 40; for (const s of shots) { const w = s.wait ? Math.max(0, s.wait - f) : 0, sy = s.k === 'slab' && !w ? s.y + (s.wait ? 0 : s.vy) * f + (s.wait ? 40 : 0) : s.y + s.vy * f + (s.g || 0) * f * f / 2, d = s.k === 'slab' ? Math.abs(s.x - x) - s.r + (sy > y + 10 ? 30 : 0) : Math.hypot(s.x + s.vx * f - x, sy - y) - s.r; if (d < 5) bad += 60 / (1 + f / 7); else if (d < 9 && !s.near) bad -= 1.2; } } bad += Math.hypot(me.x + Math.cos(a) * k * 20 - cx, (me.y + Math.sin(a) * k * 20 - m.h * .72) * .8) * .03 + Math.random() * .5; if (!best || bad < best[0]) best = [bad, Math.cos(a) * k, Math.sin(a) * k]; } bot = 3; me.bx = best[1]; me.by = best[2];
    },
    step() {
      t++; notes = notes.filter((n) => --n[3] > 0); if (big && --big.n <= 0) big = null; if (shake) shake--; if (safe) safe--; if (trail) trail--; for (const b of bits) { b[0] += b[2]; b[1] += b[3]; b[3] += .1; b[5]--; } bits = bits.filter((b) => b[5] > 0); if (m.ended) return;
      const kx = (m.keys.has('right') ? 1 : 0) - (m.keys.has('left') ? 1 : 0), ky = (m.keys.has('down') ? 1 : 0) - (m.keys.has('up') ? 1 : 0); if (kx || ky) aim = null;
      if (bot) { bot--; go(me.bx * 1.7, me.by * 1.7); } else if (kx || ky) { const n = Math.hypot(kx, ky); go(kx / n * 2, ky / n * 2); } else if (aim) { const dx = aim[0] - me.x, dy = aim[1] - me.y, n = Math.hypot(dx, dy); if (n > 1) go(dx / n * Math.min(3.2, n * .35), dy / n * Math.min(3.2, n * .35)); }
      boss.seen += (boss.hp - boss.seen) * .1; if (combo && m.t % 70 === 0) combo--;
      for (const s of sparks) { s.t++; const f = s.t / 24; s.px = s.x + (boss.x - s.x) * f + Math.sin(f * Math.PI) * 14 * (s.x > boss.x ? 1 : -1); s.py = s.y + (by() - s.y) * f; if (s.t > 24) { s.gone = true; spray(boss.x, by(), 'y', 4); tired(s.n); } } sparks = sparks.filter((s) => !s.gone);
      if (mode === 'in') { if (t > 130) { mode = 'fight'; t = 0; } return; } if (mode === 'out') { if (t > 190) { at++; meet(); } return; }
      boss.t++; tired(.018); if (mode !== 'fight') return; ATTACK[boss.id](boss, hard(), boss.hp < 35);
      for (const s of [...shots]) {
        s.t++; let on = true; if (s.wait) { s.wait--; on = false; if (!s.wait) { if (s.k === 'slab') s.vy = 3.4; if (s.k === 'stamp') { s.hot = 9; m.beep(90, .08); shake = 4; } } } else if (s.k === 'stamp') { if (!s.hot--) s.gone = true; }
        s.vy += s.g || 0; s.x += s.vx; s.y += s.vy; if (s.split && s.t > s.split) { s.gone = true; for (let i = 0; i < 7; i++) shoot(s.x, s.y, i / 7 * Math.PI * 2, 1.05, 'mail', 4); }
        if (s.y > m.h + 14 || s.x < -20 || s.x > m.w + 20 || s.y < -40 || s.t > 700) s.gone = true; if (!on) continue;
        const w = s.k === 'long' ? 11 : s.k === 'slab' ? 11 : 0, d = w ? Math.hypot(Math.max(0, Math.abs(s.x - me.x) - w), Math.max(0, Math.abs(s.y - me.y) - (s.k === 'slab' ? 5 : 2))) : Math.hypot(s.x - me.x, s.y - me.y) - s.r;
        if (d < SAFE) { ouch(); if (m.ended) return; } else if (d < NEAR && !s.near && !safe && s.k !== 'stamp') graze(s); else if (s.k === 'stamp' && !s.near && d < NEAR && !safe) graze(s);
      }
      shots = shots.filter((s) => !s.gone); if (shots.length > 220) shots.splice(0, shots.length - 220);
    },
    draw() {
      const b = boss, bx = Math.round(b.x), y0 = Math.round(by() + (mode === 'in' ? Math.min(0, -46 + t) : 0)), hit = sparks.some((s) => s.t > 20), g = (m.t >> 3) % 2; R(0, 0, m.w, m.h, b.bg); for (let y = 0; y < m.h; y += 12) for (let x = ((y / 12) % 2) * 12; x < m.w; x += 24) R(x, y, 12, 12, b.bg2);
      if (b.id === 'groapa') for (let y = (m.t >> 1) % 28; y < m.h; y += 28) R(cx - 1, y, 3, 14, 'o'); if (b.id === 'canicula') for (let i = 0; i < 6; i++) R((i * 37 + (m.t >> 2)) % m.w, m.h - 6 - i % 3 * 9, 14, 1, '#e08a4a');
      for (const s of shots) if (s.k === 'slab' && s.wait) { for (let y = top; y < m.h; y += 8) R(s.x - 11, y, 22, 1, s.wait % 12 < 6 ? 'y' : 'r'); } else if (s.k === 'stamp' && s.wait) { const q = s.r + 1 + Math.round(s.wait / 5); R(s.x - q, s.y - q, q * 2, 1, 'm'); R(s.x - q, s.y + q, q * 2, 1, 'm'); R(s.x - q, s.y - q, 1, q * 2, 'm'); R(s.x + q, s.y - q, 1, q * 2, 'm'); }
      draws[b.id](bx + (shake % 2), y0, g, hit, mode === 'out');
      for (const s of shots) if (!s.wait) shot(s); for (const s of sparks) { R(s.px - 2, s.py - 2, 4, 4, 'y'); R(s.px - 1, s.py - 1, 2, 2, 'o'); }
      // Toni
      if (trail) for (let i = 1; i < 4; i++) R(me.x - 3 - me.vx * i * 3, me.y - 4 - me.vy * i * 3, 6, 9, i === 1 ? 'y' : 'w'); if (!(safe && safe % 10 < 5)) { m.put(SPRITE.toni, me.x - 6, me.y - 9 - (Math.hypot(me.vx, me.vy) > .3 ? g : 0), me.d < 0); R(me.x - 1, me.y - 1, 3, 3, 'o'); R(me.x, me.y, 1, 1, 'r'); }
      for (const q of bits) R(q[0], q[1], 2, 2, q[4]); for (const [s, x, y, n, c] of notes) m.text(s, Math.max(2, Math.min(m.w - width(s) - 2, x)), y - (34 - n) / 3, c);
      R(0, 0, m.w, 13, 'k'); const w = m.w - 72; R(4, 4, w, 5, 'i'); R(4, 4, Math.round(w * b.seen / 100), 5, 'o'); R(4, 4, Math.round(w * b.hp / 100), 5, b.hp < 35 ? 'r' : 'm'); for (let i = 0; i < 5; i++) { const x = m.w - 9 - i * 9, on = i < lives; R(x, 4, 7, 4, on ? 'r' : 'i'); R(x + 1, 3, 2, 1, on ? 'r' : 'i'); R(x + 4, 3, 2, 1, on ? 'r' : 'i'); R(x + 1, 8, 5, 1, on ? 'r' : 'i'); R(x + 2, 9, 3, 1, on ? 'r' : 'i'); } m.text('X' + (combo > 5 ? 2 : 1), m.w - 66, 4, combo > 5 ? 'y' : 'a');
      if (mode === 'in' && t > 40) { const s = b.say, sw = width(s) + 8; R(cx - sw / 2, by() + 30, sw, 11, 'k'); R(cx - sw / 2 + 1, by() + 31, sw - 2, 9, 'o'); m.centre(s, by() + 33, 'n'); } if (at === 0 && mode === 'fight' && t < 260) { const s = L('SLIP PAST THEM, REALLY CLOSE', 'TRECI PE LÂNGĂ ELE, CÂT MAI APROAPE'); R(0, m.h - 13, m.w, 13, 'k'); m.centre(s, m.h - 9, 'y'); }
      if (big) { const k = width(big.s, 2) < m.w - 6 ? 2 : 1, h = 5 * k + 12, y = m.h * .5 - 8; R(0, y, m.w, h, 'k'); R(0, y, m.w, 1, big.c); R(0, y + h - 1, m.w, 1, big.c); m.centre(big.s, y + 6, big.c, k); }
    },
  };
  function go(dx, dy) { const x = me.x, y = me.y; me.x = Math.max(6, Math.min(m.w - 6, x + dx)); me.y = Math.max(by() + 26, Math.min(floor - 3, y + dy)); me.vx = me.x - x; me.vy = me.y - y; if (Math.abs(dx) > .2) me.d = Math.sign(dx); }
  function shot(s) {
    const x = Math.round(s.x), y = Math.round(s.y), q = (s.t >> 2) % 2;
    if (s.k === 'rock') { R(x - 4, y - 3, 8, 7, 'k'); R(x - 3, y - 4, 6, 9, 'k'); R(x - 3, y - 3, 6, 6, '#7d86ad'); R(x - 2, y - 2, 2, 2, 'a'); } if (s.k === 'cone') { R(x - 5, y + 3, 10, 2, 'k'); for (let i = 0; i < 8; i++) R(x - 4 + (i >> 1), y + 3 - i, 8 - (i >> 1) * 2, 1, i % 4 < 2 ? 'r' : 'o'); }
    if (s.k === 'form') { R(x - 5, y - 6, 10, 12, 'k'); R(x - 4, y - 5, 8, 10, 'o'); R(x - 3, y - 3, 6, 1, 'a'); R(x - 3, y - 1, 5, 1, 'a'); R(x, y + 2, 3, 2, 'r'); } if (s.k === 'stamp') { R(x - 13, y - 13, 26, 26, 'm'); R(x - 11, y - 11, 22, 22, 'o'); R(x - 10, y - 10, 20, 20, 'm'); m.text('NU', x - 7, y - 4, 'o', 2); }
    if (s.k === 'mail') { R(x - 6, y - 4, 12, 9, 'k'); R(x - 5, y - 3, 10, 7, 'w'); for (let i = 0; i < 4; i++) { R(x - 5 + i, y - 3 + i, 1, 1, 'm'); R(x + 4 - i, y - 3 + i, 1, 1, 'm'); } R(x - 1, y + 1, 2, 1, 'm'); } if (s.k === 'meet') { R(x - 9, y - 7, 18, 14, 'k'); R(x - 8, y - 6, 16, 12, q ? 'r' : 'o'); m.text('5M', x - 4, y - 2, q ? 'o' : 'm'); }
    if (s.k === 'sun') { R(x - 3, y - 1, 6, 3, 'y'); R(x - 1, y - 3, 3, 6, 'y'); R(x - 1, y - 1, 2, 2, 'o'); } if (s.k === 'slab') { R(x - 12, y - 6, 24, 12, 'k'); R(x - 11, y - 5, 22, 10, 'a'); R(x - 11, y + 3, 22, 2, '#7d86ad'); m.text(s.s, x - width(s.s) / 2, y - 3, 'k'); }
    if (s.k === 'bug') { R(x - 3, y - 3, 6, 7, 'k'); R(x - 2, y - 2, 4, 5, 'r'); R(x - 5 + q, y - 2, 2, 1, 'k'); R(x + 3 - q, y + 1, 2, 1, 'k'); } if (s.k === 'leek') { R(x - 2, y - 5, 4, 10, 'k'); R(x - 1, y - 4, 2, 4, 'l'); R(x - 1, y, 2, 4, 'o'); R(x - 3, y - 6, 2, 3, 'g'); R(x + 1, y - 6, 2, 3, 'g'); } if (s.k === 'long') { R(x - 13, y - 4, 26, 8, 'k'); R(x - 12, y - 3, 12, 6, s.vx > 0 ? 'g' : 'o'); R(x, y - 3, 12, 6, s.vx > 0 ? 'o' : 'g'); R(x - 3, y - 3, 6, 6, 'l'); }
  }
}
