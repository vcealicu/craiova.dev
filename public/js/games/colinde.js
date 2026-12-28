import { L } from '../site.js';
import { width } from '../font.js';
import { SPRITE } from '../sprites.js';
// A dinosaur running home through Craiova with the shopping, and a whole band of carolers behind him.
// Falling over things doesn't end it, it only lets them get closer. Covrigi keep them busy.
export const size = (tall) => (tall ? [152, 184] : [216, 140]);
const STREET = ['CENTRUL VECHI', 'CALEA UNIRII', 'CALEA BUCUREȘTI', 'ROVINE', 'LĂPUȘ', 'VALEA ROȘIE', '1 MAI', 'BRAZDA LUI NOVAC', 'CRAIOVIȚA NOUĂ', 'PARCUL ROMANESCU'];
const CALL = L(['DO YOU TAKE CAROLERS?', 'WE KNOW YOU ARE HOME!', 'ONLY ELEVEN VERSES!', 'WAIT, THERE IS A CHORUS!', 'WE SAW THE COVRIGI!'], ['PRIMIȚI COLINDĂTORII?', 'ȘTIM CĂ EȘTI ACASĂ!', 'SUNT DOAR 11 STROFE!', 'STAI, MAI E REFRENUL!', 'VĂZURĂM COVRIGII!']);
const GRAV = .23, JUMP = -4.25;
export function make(m) {
  const tall = m.h > m.w, G = m.h - (tall ? 44 : 27), DX = tall ? 58 : 82, R = m.rect.bind(m), any = (a) => a[Math.random() * a.length | 0];
  let y, vy, air, duck, gone, near, things, next, bag, stun, notes, bits, big, call, hand, goat, tune, seen, last, zone, flown, plan;
  const level = () => gone / 1000, speed = () => (tall ? 1.95 : 2.15) + Math.min(tall ? 1.35 : 1.75, gone / 9500), note = (s, x, yy, c = 'y') => notes.push({ s, x, y: yy, c, t: 46 }), puff = (x, yy, c, n = 5) => { for (let i = 0; i < n; i++) bits.push([x, yy, (Math.random() - .5) * 2 - 1, -Math.random() * 1.5, c, 20]); };
  // the ground he's over right now: the street, or the roof of a stall if he's above it
  const ground = () => { let g = G; for (const o of things) if (o.k === 'stall' && DX + 7 > o.x && DX - 5 < o.x + o.w && y <= G - 27 + 5 && vy >= 0) g = Math.min(g, G - 27); return g; };
  function jump() { if (m.ended) return false; if (!air) { vy = JUMP; air = true; duck = 0; m.beep([420, 560], .04); puff(DX - 6, y, 'o', 3); return false; } return toss(); }
  function toss() { if (!bag || flown) return false; bag--; flown = { x: DX - 8, y: y - 14, vx: -2.6, vy: -1.7 }; m.beep([700, 520], .04, 'triangle'); return true; }
  function trip(o) {
    if (stun > 24) return; o.hit = true; stun = 62; near -= o.k === 'note' ? 10 : 19; vy = Math.min(vy, -1.4); air = true; m.beep([170, 110], .09, 'sawtooth'); puff(DX + 4, y - 6, o.k === 'snowman' ? 'o' : 'y', 9); note(o.k === 'note' ? L('NOW HE IS HUMMING IT', 'ACUM O FREDONEAZĂ') : L('OUCH', 'AU'), DX + 6, y - 30, 'p'); call = { s: any(CALL), t: 100 };
  }
  // ---- what's on the street. Each piece knows how much room it needs after it
  function lay() {
    const x = m.w + 24, k = level(), p = Math.random(), room = 74 + speed() * 20, more = (o) => things.push({ y: G, ...o }); next = room + Math.random() * 44;
    const coins = (n, at, h, arc) => { for (let i = 0; i < n; i++) more({ k: 'covrig', x: at + i * 13, y: G - h - (arc ? Math.sin(i / (n - 1) * Math.PI) * arc : 0) }); };
    if (p < .16 && k > .25) { const w = 58 + Math.random() * 30 | 0; more({ k: 'stall', x, w, c: any(['m', 'g', 'b']), s: any(L(['HOT WINE', 'SAUSAGES', 'KURTOS'], ['VIN FIERT', 'CÂRNAȚI', 'KURTOS'])) }); coins(4, x + 9, 38); if (k > .8) more({ k: any(['tree', 'gifts']), x: x + w + 34, w: 14, h: 14 }); next += w + 30; } // up on the roof is where the covrigi are
    else if (p < .36 && k > .5) { more({ k: 'lights', x, w: 54, h: 15, gap: 13 }); if (Math.random() < .5) coins(3, x + 7, 5); next += 40; }
    else if (p < .48) { coins(5, x, 12, 26); more({ k: any(['snowman', 'tree']), x: x + 26, w: 11, h: 19 }); next += 26; }
    else if (p < .58 && k > 1.2) { more({ k: 'gifts', x, w: 15, h: 12 }); more({ k: 'tree', x: x + 30 + speed() * 17, w: 12, h: 20 }); next += 46 + speed() * 10; }
    else if (p < .66 && k > .8) { more({ k: 'ice', x, w: 34, h: 3 }); next += 18; }
    else { const t = any(['tree', 'snowman', 'gifts', 'pot']); more({ k: t, x, w: { tree: 12, snowman: 11, gifts: 16, pot: 14 }[t], h: { tree: 20, snowman: 19, gifts: 12, pot: 13 }[t] }); if (Math.random() < .3) coins(3, x + 34, 7); }
  }
  return {
    start() { y = G; vy = air = duck = gone = stun = seen = last = zone = 0; near = 78; things = []; next = 90; bag = 3; notes = []; bits = []; big = call = hand = goat = flown = plan = null; tune = 500; if (m.demo) { gone = 2400; near = 46; } },
    touch(kind, id, x, yy, type) {
      if (kind === 'off') { hand = null; duck = 0; return; } if (kind === 'down') { hand = { id, y: yy, threw: jump() }; return; } if (!hand || hand.id !== id) return; if (kind === 'move' && yy - hand.y > 9) { if (hand.threw && flown) { bag++; flown = null; } hand.threw = false; hand.low = true; if (air && vy < 3.4) vy = 3.4; duck = 2; } if (kind === 'up') { hand = null; duck = 0; } // pull down to duck, and he stays down while the finger does. If that finger threw a covrig on its way, he gets it back
    },
    press(k) { if (k === 'fire' || k === 'up') jump(); if (k === 'one') toss(); },
    auto() { // sees what's coming a little late, like people do
      if (plan && --plan.n <= 0) { if (plan.k === 'jump' && !air) jump(); else if (plan.k === 'toss' && air) toss(); plan = null; }
      if (air && vy < 0) m.keys.add('fire'); else m.keys.delete('fire'); const v = speed(), lead = 9 + v * 9, o = things.filter((o) => !o.hit && !['covrig', 'stall', 'ice'].includes(o.k) && o.x + o.w > DX - 8).sort((a, b) => a.x - b.x)[0]; m.keys.delete('down');
      if (o?.k === 'lights' || o?.k === 'note' && o.y < G - 13) { if (o.x < DX + 24 + v * 3) m.keys.add('down'); } else if (o && !air && o.x - DX < lead + 6 && o !== seen) { seen = o; plan = { k: 'jump', n: Math.random() < .13 ? 8 + Math.random() * 14 | 0 : 1 }; } else if (!o && things.some((q) => q.k === 'stall' && q.x - DX < 24 && q.x > DX + 14) && !air && !plan) plan = { k: 'jump', n: 1 };
      if (near < 46 && bag && air && vy > -2 && !flown && !plan && Math.random() < .2) plan = { k: 'toss', n: 2 };
      const g = goat; if (g && g.s === 'front' && g.x - DX < lead + 4 && g.x > DX && !air && g !== seen) { seen = g; plan = { k: 'jump', n: Math.random() < .12 ? 14 : 1 }; }
    },
    step() {
      notes = notes.filter((n) => { n.y -= .25; return --n.t > 0; }); bits = bits.filter((b) => { b[0] += b[2]; b[1] += b[3]; b[3] += .12; return --b[5] > 0; }); if (big && --big.n <= 0) big = null; if (call && --call.t <= 0) call = null; if (m.ended) { near = Math.max(-8, near - .5); return; }
      const slip = things.some((o) => o.k === 'ice' && !air && y >= G && DX > o.x && DX < o.x + o.w), v = speed() * (stun > 30 ? .55 : 1) * (slip ? 1.25 : 1); gone += v; if (stun) stun--; const mark = gone / 12 | 0; if (mark > last) { if (last) m.add(1); last = mark; }
      const z = gone / 1150 | 0; if (z !== zone) { zone = z; big = { s: STREET[z % STREET.length], c: 'y', n: 90 }; m.beep([523, 659, 784], .06, 'triangle'); }
      const low = m.keys.has('down') || hand?.low; if (low && air) vy = Math.max(vy, 3.2); duck = low && !air ? 1 : 0; // down in the air brings him back sooner
      const g = ground(); if (air) { const up = m.keys.has('fire') || m.keys.has('up') || hand && !hand.low; vy += vy < 0 && !up ? GRAV * 1.32 : GRAV; y += vy; const g2 = ground(); if (vy > 0 && y >= g2) { y = g2; vy = 0; air = false; puff(DX, y, 'o', 3); } } else if (y < g) { air = true; vy = 0; }
      if ((next -= v) <= 0) lay();
      // the band. It's a bit quicker than you, and the covrigi are what evens it out
      near -= .012 + Math.min(.03, level() * .0021); if (slip) near = Math.min(100, near + .08); if (near > 100) near = 100; if (near <= 0) { m.over(L('They caught him and sang all of it. He joined in for the last verse and gave them the leek.', 'Îl prinseră și cântară tot. La ultima strofă cântă și el și le dădu și prazul.')); m.beep([392, 440, 494, 523], .14, 'triangle'); return; }
      if (flown) { const f = flown; f.x += f.vx; f.y += f.vy; f.vy += .13; if (f.x < head() + 4 || f.y > G) { near = Math.min(100, near + 12); note(L('YUM', 'MULȚUMIM'), Math.max(12, head()), G - 34, 'l'); puff(Math.max(4, f.x), G - 8, 'y', 6); m.beep([523, 784], .05, 'triangle'); flown = null; if (goat?.s === 'back') goat = null; } }
      if (--tune <= 0) { // what the band does about it
        tune = Math.max(210, 520 - level() * 22) + Math.random() * 160; call = { s: any(CALL), t: 110 }; const p = Math.random(); if (p < .45 && level() > 1.6 && !goat) { goat = { s: 'back', x: head(), t: 0 }; m.beep([880, 880, 880], .05); note('CLAC CLAC', Math.max(26, head() + 10), G - 40, 'o'); } else if (level() > .9) { for (let i = 0; i < 2; i++) things.push({ k: 'note', x: Math.max(-10, head()) - i * 16, y: G - 20 - i * 2, w: 8, h: 8, vx: 1.25, t: 0 }); m.beep([587, 659, 784], .09, 'triangle'); }
      }
      if (goat) { const q = goat; q.t++; if (q.s === 'back') { q.x += 2.5; if (q.x > DX - 34) { q.s = 'over'; q.t = 0; q.from = q.x; } } else if (q.s === 'over') { const f = q.t / 46; q.x = q.from + (m.w - 26 - q.from) * f; q.h = Math.sin(f * Math.PI) * (tall ? 74 : 62); if (f >= 1) { q.s = 'front'; q.h = 0; q.t = 0; puff(q.x, G, 'o', 7); m.beep([880, 880], .04); } } else { q.x -= v * .9 + .35; if (!q.hit && Math.abs(q.x - DX) < 12 && y > G - 19) { q.hit = true; trip({ k: 'goat' }); } if (q.x < head()) goat = null; } }
      for (const o of things) {
        if (o.k === 'note') { o.t++; o.x += o.vx; o.y += Math.sin(o.t / 9) * .3; } else o.x -= v; if (o.hit || o.k === 'stall' || o.k === 'ice') continue;
        if (o.k === 'covrig') { if (Math.abs(o.x - DX - 2) < 11 && o.y > y - (duck ? 13 : 26) && o.y < y + 4) { o.hit = true; if (bag < 9) bag++; m.add(3); m.beep(780 + bag * 40, .03); } continue; }
        const t = y - (duck ? 10 : 21), L1 = DX - 5, R1 = DX + (duck ? 11 : 7); if (o.k === 'lights') { if (R1 > o.x + 2 && L1 < o.x + o.w - 2 && t < G - o.gap - 1 && y > G - o.gap - o.h - 8) trip(o); } else if (o.k === 'note') { if (Math.abs(o.x - DX) < 9 && t < o.y + 2 && y > o.y - 4) trip(o); } else if (R1 > o.x - o.w / 2 + 1 && L1 < o.x + o.w / 2 - 1 && y > G - o.h + 3) trip(o);
      }
      things = things.filter((o) => o.x + (o.w || 0) > -30 && o.x < m.w + 170 && !(o.hit && ['covrig', 'note'].includes(o.k)));
    },
    draw() {
      sky(); for (const o of things) if (o.k === 'stall') stall(o); // the street in front of the houses
      R(0, G, m.w, m.h - G, '#dce3f4'); R(0, G, m.w, 2, 'o'); R(0, G + 5, m.w, 5, '#59638f'); R(0, G + 5, m.w, 1, '#b8bdd2'); for (let x = -(gone % 22); x < m.w; x += 22) R(x, G + 7, 11, 1, 'a'); for (let i = 0; i < m.w / 9 + 2; i++) { const x = i * 9 - gone % 9, q = ((Math.floor(gone / 9) + i) * 7) % 11; if (q < 4) R(x, G + 13 + q * 3, 4, 1, '#b4bfdc'); } if (tall) { R(0, G + 27, m.w, 17, 'm'); for (let x = 0; x < m.w; x += 8) { R(x + 3, G + 32, 2, 6, 'y'); R(x + 1, G + 34, 6, 2, 'y'); } }
      for (const o of things) if (o.k !== 'stall') thing(o); if (goat && goat.s !== 'back') capra(goat.x, G - (goat.h || 0), goat.s === 'front');
      band(); if (flown) covrig(flown.x, flown.y);
      const step = air ? 0 : (gone / 9 | 0) % 2, wob = stun > 30 ? Math.round(Math.sin(stun * .5)) : 0, Y = Math.round(y); if (y >= G - 1) R(DX - 9, G + 1, 19, 1, '#b8bdd2'); else R(DX - 6, G + 1, 13, 1, '#b8bdd2');
      if (duck) { m.put(SPRITE.dinoDuck, DX - 14, Y - 12 + wob); R(DX - 8 + step * 3, Y - 3, 3, 3, 'g'); R(DX + 1 - step * 3, Y - 3, 3, 3, 'f'); } else { m.put(SPRITE.dino, DX - 11, Y - 24 + wob); if (air) { R(DX - 5, Y - 6, 3, 3, 'g'); R(DX - 7, Y - 4, 3, 2, 'g'); R(DX, Y - 6, 3, 4, 'f'); R(DX + 1, Y - 3, 4, 2, 'f'); } else { R(DX - 5 + step * 5, Y - 6, 3, 5, 'g'); R(DX - 5 + step * 5, Y - 1, 5, 1, 'g'); R(DX + step * -5, Y - 6, 3, 4, 'f'); R(DX + step * -5, Y - 3, 4, 1, 'f'); } R(DX + 4, Y - 9 + wob, 8, 7, 'k'); R(DX + 5, Y - 8 + wob, 6, 6, 'p'); R(DX + 7, Y - 15 + wob, 1, 7, 'o'); R(DX + 6, Y - 17 + wob, 1, 3, 'g'); R(DX + 8, Y - 18 + wob, 1, 4, 'l'); } if (stun > 24) for (let i = 0; i < 3; i++) R(DX - 4 + ((m.t >> 3) + i * 5) % 14, Y - 29 - i % 2 * 2, 2, 2, 'y');
      for (const b of bits) R(b[0], b[1], 2, 2, b[4]); for (let i = 0; i < 26; i++) { const x = ((i * 53 - m.t * (.5 + i % 3 * .22) - gone * .35) % m.w + m.w) % m.w; R(x, (i * 37 + m.t * (.35 + i % 4 * .12)) % G, 1 + (i % 5 === 0), 1 + (i % 5 === 0), 'o'); }
      if (call && !m.ended && !big) { const x = Math.max(8, head()); bubble(call.s, x, G - (tall ? 82 : 78)); } for (const n of notes) tag(n.s, n.x, n.y, n.c);
      R(0, 0, m.w, 13, 'k'); covrig(7, 6); m.text('X' + bag, 13, 4, bag ? 'y' : 'a'); const bx = 32, bw = m.w - 38, f = Math.max(0, near) / 100, c = near < 25 ? 'r' : near < 50 ? 'y' : 'l'; R(bx, 5, bw, 3, 'i'); const px = bx + (bw - 8) * (1 - f); R(px, 5, bx + bw - px, 3, c); R(px - 2, 2, 7, 9, 'k'); R(px - 1, 3, 5, 3, 'm'); R(px - 1, 6, 5, 4, 'c'); R(bx + bw - 6, 2, 7, 9, 'k'); R(bx + bw - 5, 3, 5, 7, 'g'); R(bx + bw - 3, 4, 1, 1, 'o'); // the band on the left, him on the right
      if (!m.demo && gone < 700) { const a = [L('TAP TO JUMP, PULL DOWN TO DUCK', 'ATINGI ȘI SARE, TRAGI ÎN JOS ȘI SE APLEACĂ'), L('TAP AGAIN IN THE AIR TO THROW A COVRIG', 'ÎNCĂ O ATINGERE ÎN AER ARUNCĂ UN COVRIG')], s = a[gone < 330 ? 0 : 1], rows = wrap(s, (m.w - 14) / 4 | 0); R(0, 18, m.w, rows.length * 8 + 5, 'k'); rows.forEach((r, i) => m.centre(r, 21 + i * 8, 'y')); }
      if (big) { const k = width(big.s, 2) < m.w - 8 ? 2 : 1, w = width(big.s, k) + 14, h = 5 * k + 13; R(m.w / 2 - w / 2, 22, w, h, 'o'); R(m.w / 2 - w / 2 + 1, 23, w - 2, h - 2, 'b'); m.centre(big.s, 30, 'o', k); } // like a street sign
    },
  };
  function head() { return DX - 15 - near * (DX / 78); }
  function wrap(s, n) { const out = ['']; for (const w of s.split(' ')) { const l = out.length - 1; if (out[l] && out[l].length + w.length >= n) out.push(w); else out[l] += (out[l] ? ' ' : '') + w; } return out; }
  function tag(s, x, yy, c) { const w = width(s), X = Math.max(3, Math.min(m.w - w - 4, x - w / 2)); R(X - 2, yy - 2, w + 4, 9, 'k'); m.text(s, X, yy, c); }
  function bubble(s, x, yy) { const w = width(s) + 8, X = Math.max(2, Math.min(m.w - w - 2, x - 12)); R(X - 1, yy - 1, w + 2, 13, 'k'); R(X, yy, w, 11, 'o'); R(Math.max(X + 3, x - 2), yy + 11, 4, 3, 'o'); m.text(s, X + 4, yy + 3, 'm'); }
  function covrig(x, yy) { x = Math.round(x); yy = Math.round(yy); R(x - 2, yy - 3, 5, 7, 'k'); R(x - 3, yy - 2, 7, 5, 'k'); R(x - 1, yy - 2, 3, 1, 'y'); R(x - 2, yy - 1, 1, 3, 'y'); R(x + 2, yy - 1, 1, 3, 'y'); R(x - 1, yy + 2, 3, 1, 'y'); R(x, yy, 1, 1, 'u'); R(x - 1, yy - 2, 1, 1, 'w'); }
  function thing(o) {
    const x = Math.round(o.x), Y = G; if (o.k === 'covrig') { covrig(x, o.y + Math.round(Math.sin(m.t / 14 + x / 20))); return; } if (o.k === 'note') { const y0 = Math.round(o.y); R(x - 3, y0 + 1, 5, 4, 'k'); R(x - 2, y0 + 2, 3, 2, 'p'); R(x + 1, y0 - 5, 2, 9, 'k'); R(x + 1, y0 - 4, 1, 7, 'p'); R(x + 1, y0 - 6, 5, 3, 'k'); R(x + 2, y0 - 5, 3, 1, 'p'); return; }
    if (o.k === 'ice') { R(x, Y + 1, o.w, 4, 's'); R(x + 4, Y + 2, 10, 1, 'o'); R(x + 18, Y + 3, 8, 1, 'o'); return; }
    if (o.k === 'lights') { const b = Y - o.gap; R(x, Y - 58, 2, 58, 'k'); R(x + o.w - 2, Y - 58, 2, 58, 'k'); R(x, b - o.h, o.w, o.h, 'k'); R(x + 1, b - o.h + 1, o.w - 2, o.h - 2, 'm'); m.text(L('MERRY XMAS', 'LA MULȚI ANI'), x + o.w / 2 - width(L('MERRY XMAS', 'LA MULȚI ANI')) / 2, b - o.h + 5, 'o'); for (let i = 2; i < o.w - 3; i += 6) { R(x + i, b, 1, 2 + i % 4, 'o'); R(x + i + 1, b, 1, 1 + i % 3, 's'); } for (let i = 0; i < o.w; i += 5) R(x + i, b - o.h - 3 + (i / 5) % 2, 2, 2, ['y', 'l', 's', 'r'][((i / 5) + (m.t >> 5)) % 4]); return; }
    const t = o.hit ? 3 : 0; if (o.k === 'tree') { R(x - 1, Y - 3, 3, 3, 'u'); for (let i = 0; i < 6; i++) { const w = 3 + i * 2; R(x - (w >> 1) + t * (1 - i / 6), Y - 20 + i * 3, w, 3, i % 2 ? 'f' : 'g'); } R(x - 3, Y - 9, 2, 2, 'r'); R(x + 2, Y - 13, 2, 2, 'y'); R(x + 3, Y - 6, 2, 2, 'p'); R(x - 1 + t, Y - 23, 3, 3, 'y'); }
    if (o.k === 'snowman') { R(x - 6, Y - 9, 13, 9, 'k'); R(x - 5, Y - 8, 11, 8, 'o'); R(x - 4, Y - 16, 9, 8, 'k'); R(x - 3 + t, Y - 15, 7, 7, 'o'); R(x - 2 + t, Y - 13, 1, 1, 'k'); R(x + 1 + t, Y - 13, 1, 1, 'k'); R(x - 5 + t, Y - 12, 4, 1, '#e8762c'); R(x - 3 + t, Y - 20, 7, 4, 'n'); R(x - 5 + t, Y - 17, 11, 1, 'n'); R(x, Y - 6, 1, 1, 'k'); R(x, Y - 3, 1, 1, 'k'); }
    if (o.k === 'gifts') { R(x - 8, Y - 8, 10, 8, 'k'); R(x - 7, Y - 7, 8, 7, 'b'); R(x - 4, Y - 7, 2, 7, 'y'); R(x + 1, Y - 6, 8, 6, 'k'); R(x + 2, Y - 5, 6, 5, 'v'); R(x + 4, Y - 5, 2, 5, 'o'); R(x - 5, Y - 13, 8, 6, 'k'); R(x - 4, Y - 12, 6, 4, 'r'); R(x - 2, Y - 12, 2, 4, 'l'); }
    if (o.k === 'pot') { R(x - 7, Y - 10, 15, 9, 'k'); R(x - 6, Y - 9, 13, 7, '#59638f'); R(x - 6, Y - 10, 13, 2, 'm'); R(x - 4, Y - 1, 2, 1, 'k'); R(x + 3, Y - 1, 2, 1, 'k'); for (let i = 0; i < 3; i++) R(x - 4 + i * 4 + Math.round(Math.sin(m.t / 12 + i)), Y - 14 - (m.t / 4 + i * 5 | 0) % 7, 1, 3, 'o'); }
  }
  function stall(o) { const x = Math.round(o.x), Y = G; R(x, Y - 24, o.w, 24, 'k'); R(x + 1, Y - 18, o.w - 2, 10, '#ffd98a'); R(x + 1, Y - 8, o.w - 2, 8, 'u'); for (let i = 2; i < o.w - 3; i += 6) R(x + i, Y - 7, 1, 7, '#8a5238'); m.put(SPRITE.worker.slice(0, 9), x + o.w / 2 - 5, Y - 17); R(x + 1, Y - 9, o.w - 2, 2, '#8a5238'); R(x - 3, Y - 28, o.w + 6, 6, 'k'); for (let i = 0; i < o.w + 4; i += 6) R(x - 2 + i, Y - 27, Math.min(6, o.w + 4 - i), 5, (i / 6) % 2 ? 'o' : o.c); R(x - 3, Y - 28, o.w + 6, 1, 'o'); const s = o.s, w = width(s) + 4; R(x + 2, Y - 7, w, 7, 'k'); m.text(s, x + 4, Y - 6, 'y'); }
  function capra(x, Y, front) { // ribbons, horns and a wooden jaw that claps
    x = Math.round(x); Y = Math.round(Y); const j = (m.t >> 3) % 2, d = front ? -1 : 1, C = ['r', 'y', 'b', 'o', 'l', 'p']; for (let i = 0; i < 12; i++) R(x - 6 + i, Y - 15 + (i * 5 % 3), 1, 13 + (i + j) % 3 - (i * 5 % 3), C[i % 6]); R(x - 3, Y - 2, 2, 2, 'k'); R(x + 2, Y - 2, 2, 2, 'k'); R(x + d * 3 - 3, Y - 23, 7, 9, 'u'); R(x + (d > 0 ? 6 : -11), Y - 21, 6, 3, 'u'); R(x + (d > 0 ? 6 : -11), Y - 17 + j * 2, 6, 2, '#8a5238'); R(x + (d > 0 ? 7 : -7), Y - 18, 2, 1 + j * 2, 'r'); R(x + d * 4, Y - 21, 1, 1, 'o'); R(x + d * 3 - 3, Y - 28, 2, 6, 'y'); R(x + d * 3 + 2, Y - 28, 2, 6, 'y'); R(x + d * 3 - 5, Y - 29, 3, 2, 'y'); R(x + d * 3 + 3, Y - 29, 3, 2, 'y');
  }
  function band() { // more of them join every now and then
    const x = Math.round(head()), n = Math.min(7, 3 + (level() / 1.3 | 0)), hop = (i) => Math.abs(Math.round(Math.sin(m.t / 7 + i * 1.3) * 2.4)); if (x < -14) return;
    for (let i = n - 1; i >= 0; i--) { const X = x - i * 13, Y = G + (i % 2 ? 1 : 3) - hop(i); if (X < -20) continue; if (i === 2 && goat?.s !== 'over' && goat?.s !== 'front' && level() > 1.6) { capra(goat?.s === 'back' ? goat.x : X, Y); continue; } if (i === 4) { m.put(SPRITE.bear, X - 7, Y - 16); continue; } m.put(i % 2 ? SPRITE.carolerGirl : SPRITE.caroler, X - 5, Y - 15); if (i === 1) { R(X + 6, Y - 12, 3, 4, 'y'); R(X + 6, Y - 8, 3, 1, 'k'); } if (i === 3) { R(X + 4, Y - 9, 7, 6, 'r'); R(X + 4, Y - 9, 7, 1, 'o'); R(X + 4, Y - 4, 7, 1, 'o'); } }
    const X = x + 7, Y = G - 25 - hop(0), a = m.t / 26; R(X, Y, 1, 18, 'u'); R(X - 3, Y - 3, 7, 7, 'y'); for (let i = 0; i < 6; i++) { const q = a + i * Math.PI / 3; R(X + Math.cos(q) * 6 - 1, Y + Math.sin(q) * 6 - 1, 3, 3, i % 2 ? 'r' : 'y'); } R(X - 1, Y - 1, 3, 3, 'o');
  }
  function sky() { // the evening, the blocks of flats, and lights across the street
    const H = G, cols = ['#0e1238', '#161c4c', '#232a63', '#3a3670', '#5c4577']; cols.forEach((c, i) => R(0, i * H / 5, m.w, H / 5 + 1, c)); for (let j = -6; j <= 6; j++) { const w = Math.round(Math.sqrt(36 - j * j)), q = Math.round(Math.sqrt(Math.max(0, 30 - (j + 1) * (j + 1)))); R(m.w - 26 - w, 27 + j, w * 2, 1, 'w'); if (q) R(m.w - 30 - q, 27 + j, q * 2, 1, j < -4 ? cols[0] : cols[0]); }
    const f = Math.floor(gone * .22 / 38); for (let i = f - 1; i < f + m.w / 38 + 2; i++) { const x = Math.round(i * 38 - gone * .22), q = ((i * 7) % 5 + 5) % 5, h = 34 + q * 9; R(x, H - h - 8, 34, h + 8, '#1a2050'); for (let a = 0; a < 5; a++) for (let b = 0; b < h / 8; b++) if ((a * 3 + b * 5 + i * 11) % 4 === 0) R(x + 3 + a * 6, H - h - 3 + b * 8, 3, 4, '#c98f2e'); if (q === 3) { R(x + 12, H - h - 20, 10, 12, '#1a2050'); R(x + 9, H - h - 24, 16, 6, '#1a2050'); } }
    const B = 62, b0 = Math.floor(gone * .55 / B); for (let i = b0 - 1; i < b0 + m.w / B + 2; i++) { const x = Math.round(i * B - gone * .55), q = ((i * 13) % 7 + 7) % 7, h = 30 + q * 3, c = ['#54264a', '#2f3b6e', '#6a4350', '#3a4777', '#5e3a62', '#33505e', '#5d5060'][q]; R(x, H - h, B - 5, h, c); R(x - 2, H - h - 4, B - 1, 4, 'o'); R(x, H - h, B - 5, 2, '#1b2050'); for (let a = 0; a < 4; a++) { const on = (a + i * 3) % 3 !== 0; R(x + 6 + a * 12, H - h + 8, 7, 10, 'k'); R(x + 7 + a * 12, H - h + 9, 5, 8, on ? '#ffd98a' : '#232a63'); if (on) R(x + 9 + a * 12, H - h + 9, 1, 8, c); } if (q % 2) { R(x + 24, H - 12, 9, 12, 'k'); R(x + 25, H - 11, 7, 11, 'u'); R(x + 26, H - 9, 5, 5, 'g'); R(x + 28, H - 5, 1, 1, 'r'); } }
    for (let i = Math.floor(gone / 70); i < gone / 70 + m.w / 70 + 1; i++) { const x = Math.round(i * 70 - gone); R(x, H - 62, 2, 62, '#10132e'); for (let a = 0; a < 70; a += 7) R(x + a, H - 60 + Math.round(Math.sin(a / 70 * Math.PI) * 9), 2, 2, ['y', 'r', 'l', 's'][((a / 7 + (m.t >> 5) + i) % 4 + 4) % 4]); }
  }
}
