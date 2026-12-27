import { L } from '../site.js';
import { width } from '../font.js';
import { SPRITE } from '../sprites.js';
// Ana is a pharma rep and she only needs two minutes with the doctor. The queue has been there since
// six. Hold to talk, let go before anybody looks up. The medicine is made up, and so are its leeks.
export const size = (tall) => (tall ? [144, 184] : [208, 140]);
const QUEUE = { // how long they leave you alone, how long they take to look up, how long they stare, and what's in their hands
  bunica: [1.15, 1.1, 1.25, 'z'], worker: [1.1, .95, 1, 'paper'], student: [.75, .8, .6, 'phone'], gamer: [1.3, .8, .8, 'phone'], toni: [.8, 1, .8, 'z'], paul: [1, 1, .9, 'paper'],
};
const SHOUT = L(["THERE'S A QUEUE, MISS!", "WE'VE BEEN HERE SINCE SIX!", 'JUST A QUESTION, IS IT?', 'I SAW THAT!', 'BACK OF THE LINE!'], ['E COADĂ, DOMNIȘOARĂ!', 'NOI STĂM DE LA ȘASE!', 'DOAR O ÎNTREBARE, NU?', 'TE VĂZUI!', 'LA RÂND, MAMĂ!']);
const TALK = L(['OLTENOL!', 'ONE A DAY', 'WITH LEEKS', 'NEW BOX', 'NO QUEUE', 'TASTES OK'], ['OLTENOL!', 'UNA PE ZI', 'CU PRAZ', 'CUTIE NOUĂ', 'FĂRĂ COADĂ', 'E ȘI BUN']);
const DOCS = [ // sprite, hair, patience in seconds, and what they say when they open the door and when you're done
  ['liliana', '', 24, 'DR. LILIANA', L('COME IN, QUICKLY', 'HAI REPEDE, ANA'), L('LEAVE ME A LEAFLET', 'LASĂ-MI UN PLIANT')], ['costin', '', 21, 'DR. COSTIN', L('IS IT FOR DRAUGHTS?', 'E PENTRU CURENT?'), L('GOT A PEN TOO?', 'UN PIX N-AI?')],
  ['liliana', 'a', 26, 'DR. RĂBDARE', L('SIT DOWN, DEAR', 'STAI JOS, MAMĂ'), L('SAY IT ONCE MORE?', 'MAI ZI O DATĂ?')], ['costin', 'y', 15, 'DR. GRĂBITU', L('ONE MINUTE', 'UN MINUT'), L('FINE, FINE, BYE', 'BINE, BINE, PA')], ['liliana', 'm', 18, 'DR. CAFELUȚĂ', L('IS THERE COFFEE?', 'AI CAFEA?'), L("WE'LL SEE", 'MAI VEDEM')],
];
export function make(m) {
  const tall = m.h > m.w, R = m.rect.bind(m), F = m.h - (tall ? 38 : 28), slot = tall ? [54, 29, 4] : [78, 44, 10], AX = tall ? 86 : 122, DX = tall ? 115 : 164, k = 2, names = Object.keys(QUEUE);
  let queue, n, lives, doc, pitch, need, shown, run, state, t, clean, notes, cart, caught, word, big, taught, bot, hop;
  const big2 = (rows, x, y, to = rows.length) => rows.slice(0, to).forEach((r, j) => [...r].forEach((c, i) => { if (c !== '.') R(x + i * k, y + j * k, k, k, c); }));
  const mult = () => Math.min(5, 1 + (run / 50 | 0)), note = (s, x, y, c) => notes.push([s, x, y, 44, c]), any = (a) => a[Math.random() * a.length | 0], seen = () => !cart || cart.s !== 'here';
  const rest = (p) => { p.s = 'rest'; p.n = p.full = (80 + Math.random() * 150) * QUEUE[p.who][0] * Math.max(.6, 1 - n * .025); };
  const come = (i) => { const p = { who: any(names.filter((w) => !queue.some((q) => q.who === w))), x: -26 }; rest(p); p.n += 40 + i * 25; queue.push(p); };
  function knock() { // the next door. One in the queue at first, then two, then three
    doc = DOCS[n < 2 ? n : Math.random() * DOCS.length | 0]; const [who, hair] = doc; doc.rows ||= SPRITE[who].map((r, j) => (hair && j < 3 ? r.replace(/[uk]/g, hair) : hair && who === 'liliana' ? r.replace(/u/g, hair) : r));
    pitch = shown = run = 0; need = 95 + Math.min(120, n * 6); state = 'open'; t = 0; doc.left = doc.full = doc[2] * 60 * Math.max(.7, 1 - n * .015); const most = n < 1 ? 1 : n < 3 ? 2 : 3; while (queue.length < most) come(queue.length); word = 0;
    if (cart?.s !== 'here') cart = n > 1 && Math.random() < .55 ? { s: 'wait', n: 200 + Math.random() * 300, x: -40 } : null;
  }
  function lose(why) { lives--; clean = 0; run = 0; if (lives <= 0) m.over(L('Visiting hours are over. Ana took her bag on wheels and went to Harvest.', 'Se termină programul. Ana își luă geanta pe roți și plecă la Harvest.')); else if (why) note(why, DX + 10, F - 52, 'p'); m.beep([300, 220, 160], .11, 'sawtooth'); }
  function sold() {
    const x = mult(), won = 10 * x + (caught ? 0 : 5); m.add(won); note('+' + won, AX + 8, F - 54, 'y'); if (!caught) clean++; n++; state = 'bye'; t = 0; m.beep([523, 659, 784, 1047], .08);
    if (clean && clean % 5 === 0 && !caught) { lives = Math.min(4, lives + 1); big = [L('NOBODY SAW A THING', 'NU VĂZU NIMENI NIMIC'), 'l', 90]; } else if (n % 8 === 0) { m.add(40); big = [L('MONTHLY TARGET. +40', 'ȚINTA PE LUNĂ. +40'), 'y', 110]; }
  }
  return {
    hold: true,
    start() { queue = []; notes = []; n = m.demo ? 4 : 0; lives = 4; clean = 0; caught = 0; cart = null; big = null; taught = 0; bot = { on: false, wait: 0, slip: 0 }; hop = 0; knock(); },
    press() {},
    auto() { // talks when nobody looks, reacts like a person and now and then a bit late
      const risk = seen() && queue.some((p) => p.s === 'look' || p.s === 'warn' && p.full - p.n > 12 + bot.slip); if (bot.on !== !risk && --bot.wait <= 0) { bot.on = !risk; bot.wait = 5; bot.slip = Math.random() < .07 ? 44 : Math.random() * 12; } if (bot.on && state === 'talk') m.keys.add('fire'); else m.keys.delete('fire');
    },
    step() {
      notes = notes.filter((q) => --q[3] > 0); if (big && --big[2] <= 0) big = null; t++; if (hop) hop--; queue.forEach((p, i) => { p.x += (slot[i] - p.x) * .09; if (p.shout) p.shout--; }); if (m.ended) return;
      if (caught > 1) { caught--; if (caught === 1) for (const p of queue) rest(p); return; } // everybody's staring, and it takes a moment to pass
      if (state === 'open') { if (t > 45) { state = 'talk'; t = 0; caught = 0; } return; }
      if (state === 'bye') { if (t === 40) { queue.shift(); m.beep(880, .12, 'sine'); } if (t > 80) knock(); return; } // and the first in the queue gets their turn at last
      if (cart) { if (cart.s === 'wait') { if (--cart.n <= 0) { cart.s = 'in'; m.beep([196, 220], .06, 'triangle'); } } else if (cart.s === 'in') { cart.x += 1.6; if (cart.x >= AX - 22) { cart.s = 'here'; cart.n = 130; } } else if (cart.s === 'here') { if (--cart.n <= 0) cart.s = 'out'; } else { cart.x -= 1.6; if (cart.x < -40) cart = null; } }
      for (const p of queue) if (--p.n <= 0) {
        if (p.s === 'rest') { p.s = 'warn'; p.n = p.full = Math.max(28, (52 - n * 1.3) * QUEUE[p.who][1]); m.beep(p.who === 'bunica' ? 330 : 294, .05, 'triangle'); if (!taught && m.keys.has('fire')) { taught = 1; big = [L('LET GO', 'DĂ DRUMUL'), 'y', 60]; } } else if (p.s === 'warn' && !(n > 3 && Math.random() < .25)) { p.s = 'look'; p.n = p.full = (55 + Math.random() * 35) * QUEUE[p.who][2]; p.kind = 9; } else rest(p); // some only stretch
      }
      if (--doc.left <= 0) { lose(L('CALLED AWAY', 'PLECĂ LA URGENȚE')); state = 'bye'; t = 0; n++; return; }
      if (!m.keys.has('fire')) { run = 0; return; }
      const eye = seen() && queue.find((p) => p.s === 'look' && --p.kind < 0); // a sixth of a second to stop once they look
      if (eye) { eye.say = any(SHOUT); eye.shout = 95; for (const p of queue) { p.s = 'look'; p.n = 80; } pitch *= .5; caught = 80; hop = 12; lose(); return; }
      const was = mult(); run++; const x = mult(); pitch += (.3 + .09 * x) * (seen() ? 1 : 1.7); if (x > was) m.beep(330 + x * 70, .06, 'triangle'); else if (run % 9 === 0) m.beep(180 + (run * 37) % 70 + x * 22, .03, 'triangle'); if (run % 30 === 0) m.add(x); if (run % 46 === 1) word++; if (pitch >= need) sold();
    },
    draw() {
      const holding = state === 'talk' && m.keys.has('fire') && caught < 2, py = F - 32; shown += (pitch - shown) * .25;
      // the corridor
      R(0, 0, m.w, F, '#dbe6d2'); R(0, F - 26, m.w, 26, '#b4cdb0'); R(0, F - 27, m.w, 1, '#8fb08f'); R(0, F, m.w, m.h - F, '#8a93a8'); for (let x = 0; x < m.w; x += 16) for (let y = F; y < m.h; y += 8) if ((x / 16 + (y - F) / 8) % 2) R(x, y, 16, 8, '#7d869c'); R(0, 14, m.w, 3, '#f1f2f7'); for (const x of [slot[1] - 6, AX - 6]) { R(x, 17, 34, 2, 'w'); R(x + 1, 19, 32, 1, 'o'); }
      const q0 = L('QUIET', 'LINIȘTE'), sx = slot[2] + 4, sw = width(q0) + 8; R(sx, F - 76, sw, 15, 'b'); R(sx + 1, F - 75, sw - 2, 13, 'o'); m.text(q0, sx + 4, F - 71, 'b');
      if (tall) { // a window on the park, a clock, and a sign that sends everybody the wrong way
        R(8, 24, 44, 34, 'u'); R(10, 26, 40, 30, 's'); R(10, 44, 40, 12, 'o'); for (const [x, h] of [[18, 4], [30, 6], [42, 4]]) { R(x, 44, 1, 3, 'u'); for (let i = 0; i < h; i++) R(x - 1 - (i >> 1), 44 - (h - i) * 2, 3 + (i >> 1) * 2, 2, i % 2 ? 'f' : 'g'); } R(29, 26, 2, 30, 'u'); R(6, 58, 48, 3, '#f1f2f7');
        R(74, 17, 1, 9, 'a'); R(126, 17, 1, 9, 'a'); R(62, 26, 76, 25, 'i'); m.text(L('< SURGERY', '< CHIRURGIE'), 66, 30, 'o'); const er = L('EMERGENCY >', 'URGENȚE >'); m.text(er, 134 - width(er), 41, 'w');
      }
      // the doctor's door
      const wide = state === 'open' ? Math.min(1, t / 30) : state === 'bye' ? Math.max(0, Math.min(1, (82 - t) / 24)) : 1, dw = 28; R(DX - 5, F - 56, dw + 8, 56, 'u'); R(DX - 2, F - 53, dw + 2, 53, '#3a4668'); R(DX - 2, F - 53, dw + 2, 20, '#4a5880'); R(DX + 14, F - 50, 11, 9, 'o'); R(DX + 19, F - 49, 2, 7, 'r'); R(DX + 16, F - 47, 8, 2, 'r'); if (wide > .4) { big2(doc.rows, DX + 1, py); if (holding && (run >> 4) % 2) R(DX + 9, py + 10, 4, 2, 'm'); } const door = Math.round((dw + 2) * (1 - wide)); if (door) { R(DX - 2, F - 53, door, 53, '#8a5238'); if (door > 6) R(DX - 6 + door, F - 26, 2, 3, 'y'); }
      const tag = doc[3], tw = width(tag) + 6, tx = Math.min(m.w - tw - 1, DX + dw / 2 - tw / 2); R(tx, F - 70, tw, 9, 'n'); m.text(tag, tx + 3, F - 68, 'o'); const left = Math.max(0, doc.left / doc.full); R(tx, F - 61, tw, 3, 'k'); R(tx, F - 61, Math.round(tw * left), 3, left < .25 ? 'r' : left < .5 ? 'y' : 'l');
      // the queue
      R(slot[2] - 2, F - 11, slot[0] - slot[2] + 27, 3, 'b'); for (const x of slot) { R(x, F - 24, 22, 3, 'b'); R(x + 2, F - 8, 2, 8, 'a'); R(x + 18, F - 8, 2, 8, 'a'); }
      for (const p of queue) {
        const x = Math.round(p.x), up = p.s === 'look' ? 2 : 0, y = F - 33 - up, prop = QUEUE[p.who][3], pants = SPRITE[p.who][12].match(/[a-z]/)?.[0] || 'n', walking = Math.abs(p.x - slot[queue.indexOf(p)]) > 5; if (walking) { big2(SPRITE[p.who], x, py - ((t >> 3) % 2)); continue; }
        big2(SPRITE[p.who], x, y, 11); if (p.s === 'rest' && prop === 'z') SPRITE[p.who].forEach((r, j) => j > 1 && j < 5 && [...r].forEach((c, i) => { if (c === 'k') R(x + i * 2, y + j * 2, 2, 1, 'c'); })); // asleep R(x + 4, F - 11, 14, 4, pants); R(x + 5, F - 7, 4, 7, pants); R(x + 13, F - 7, 4, 7, pants);
        if (p.s === 'rest') { if (prop === 'paper') { R(x - 1, y + 5, 24, 14, 'o'); R(x + 10, y + 5, 1, 14, 'a'); for (let i = 0; i < 4; i++) { R(x + 1, y + 8 + i * 3, 8, 1, 'a'); R(x + 13, y + 8 + i * 3, 8, 1, 'a'); } R(x + 1, y + 6, 8, 2, 'k'); } else if (prop === 'phone') { R(x + 8, y + 13, 6, 8, 'k'); R(x + 9, y + 14, 4, 5, 's'); } else { const q = (t + x * 3) % 90; m.text('Z', x + 16 + q / 18, y - 2 - q / 10, 'i'); } } else {
          const hot = p.s === 'look', c = hot ? 'r' : 'y', by = y - 17; R(x + 4, by - 1, 14, 14, 'k'); R(x + 5, by, 12, 12, hot ? 'r' : 'o'); if (!hot) { const f = Math.round(12 * (1 - p.n / p.full)); R(x + 5, by + 12 - f, 12, f, 'y'); } R(x + 9, by + 13, 4, 2, 'k'); m.text(hot ? '!' : '?', x + 8, by + 1, hot ? 'o' : 'k', 2);
          if (hot && seen()) for (let i = x + 24; i < AX - 2; i += 6) R(i, y + 8, 3, 1, c);
        }
      }
      // Ana, her bag, and what she's saying
      const ay = py - (hop ? Math.round(Math.sin(hop / 12 * Math.PI) * 5) : 0); R(AX - 11, F - 15, 11, 13, 'k'); R(AX - 10, F - 14, 9, 11, 'm'); R(AX - 8, F - 12, 5, 2, 'o'); R(AX - 3, F - 27, 1, 12, 'a'); R(AX - 5, F - 28, 4, 1, 'a'); R(AX - 10, F - 2, 3, 2, 'k'); R(AX - 4, F - 2, 3, 2, 'k'); big2(SPRITE.ana, AX, ay);
      if (holding) { R(AX + 18, ay + 14, 6, 3, 'm'); R(AX + 23, ay + 8, 9, 12, 'k'); R(AX + 24, ay + 9, 7, 10, 'o'); R(AX + 24, ay + 9, 7, 3, 'l'); R(AX + 25, ay + 14, 5, 1, 'a'); R(AX + 25, ay + 16, 4, 1, 'a'); if ((run >> 3) % 2) R(AX + 9, ay + 10, 4, 2, 'm'); } else if (state === 'talk' && caught < 2 && queue.some((p) => p.s === 'look')) { const q = t % 60; R(AX + 22 + (q >> 4), ay + 2 - (q >> 3), 1, 5, 'i'); R(AX + 20 + (q >> 4), ay + 6 - (q >> 3), 3, 2, 'i'); }
      if (state === 'open' && t > 24) bubble(doc[4], DX + 8, py - 32, 'n'); if (state === 'bye' && t < 56 && pitch >= need) bubble(doc[5], DX + 8, py - 32, 'n');
      if (cart && cart.s !== 'wait') { const x = Math.round(cart.x); R(x, F - 52, 26, 48, 'k'); R(x + 1, F - 51, 24, 46, 'o'); for (let i = 0; i < 4; i++) { R(x + 2, F - 49 + i * 11, 22, 8, i % 2 ? 's' : '#dfe8fa'); R(x + 2, F - 42 + i * 11, 22, 1, 'a'); } R(x + 3, F - 4, 4, 4, 'k'); R(x + 19, F - 4, 4, 4, 'k'); if (cart.s === 'here') { const s = L('HIDDEN', 'ASCUNSĂ'); R(x + 13 - width(s) / 2 - 3, F - 62, width(s) + 6, 9, 'g'); m.text(s, x + 13 - width(s) / 2, F - 60, 'o'); } }
      if (holding) bubble(TALK[word % TALK.length], AX + 14, ay - 4, 'n');
      for (const p of queue) if (p.shout) bubble(p.say, p.x + 12, F - 54, 'm');
      // how far she's got, and how brave she's being
      const gy = F + (tall ? 14 : 10), gw = m.w - 34, x = mult(); R(5, gy, gw + 2, 11, 'k'); R(6, gy + 1, gw, 9, 'n'); R(6, gy + 1, Math.round(gw * Math.min(1, shown / need)), 9, holding ? ['l', 'l', 'y', 'y', 'p'][x - 1] : 'l'); m.text('OLTENOL', 10, gy + 3, shown / need > .28 ? 'k' : 'o'); R(m.w - 25, gy - 2, 20, 15, 'k'); m.text('X' + (holding ? x : 1), m.w - 22, gy + 1, holding && x > 1 ? 'y' : 'a', 2);
      if (!m.demo && n < 1 && state === 'talk' && !holding && caught < 2) { const ok = !queue.some((p) => p.s !== 'rest'), s = ok ? L('HOLD TO TALK', 'ȚINE APĂSAT CA SĂ VORBEȘTI') : L('WAIT', 'AȘTEAPTĂ'); R(m.w / 2 - width(s) / 2 - 4, gy + 13 + (tall ? 2 : 0), width(s) + 8, 9, 'k'); m.centre(s, gy + 15 + (tall ? 2 : 0), ok ? 'y' : 'p'); }
      for (const [s, nx, y, q, c] of notes) { const w = width(s), X = Math.max(3, Math.min(m.w - w - 3, nx - w / 2)); R(X - 2, y - 2 - (44 - q) / 5, w + 4, 9, 'k'); m.text(s, X, y - (44 - q) / 5, c); }
      R(0, 0, m.w, 12, 'k'); for (let i = 0; i < 4; i++) heart(4 + i * 9, 3, i < lives ? 'r' : 'i'); const s = L('DOOR ', 'UȘA ') + (n + 1); m.text(s, m.w - width(s) - 4, 4, 's');
      if (big) { const q = width(big[0], 2) < m.w - 6 ? 2 : 1, h = 5 * q + 12, y = 30; R(0, y, m.w, h, 'k'); R(0, y, m.w, 1, big[1]); R(0, y + h - 1, m.w, 1, big[1]); m.centre(big[0], y + 6, big[1], q); }
    },
  };
  function heart(x, y, c) { R(x, y + 1, 7, 3, c); R(x + 1, y, 2, 1, c); R(x + 4, y, 2, 1, c); R(x + 1, y + 4, 5, 1, c); R(x + 2, y + 5, 3, 1, c); R(x + 3, y + 6, 1, 1, c); }
  function bubble(s, x, y, c) { const rows = [], most = tall ? 16 : 22; for (const q of s.split(' ')) { const l = rows.at(-1); if (l && l.length + q.length < most) rows[rows.length - 1] += ' ' + q; else rows.push(q); } const w = Math.max(...rows.map((r) => width(r))) + 7, h = rows.length * 9 + 4, X = Math.round(Math.max(2, Math.min(m.w - w - 2, x - w / 2))); R(X - 1, y - h - 1, w + 2, h + 2, 'k'); R(X, y - h, w, h, 'o'); R(Math.round(x) - 2, y, 4, 3, 'o'); rows.forEach((r, i) => m.text(r, X + 4, y - h + 4 + i * 9, c)); }
}
