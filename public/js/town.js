// Craiova as a carpet you can walk through. One canvas pixel is one stitch, and the page scales
// it up. The sky and the lights follow the clock in Craiova and the snow follows the calendar.
import { colour, rng, MOTIF } from './kilim.js';
import { SPRITE, sprite, tram } from './sprites.js';
import { write, width } from './font.js';
import { horse, drawHorse } from './horse.js';

export const WORLD = 1800;
const FOOT = 13; // how far below the buildings people walk

// Sunrise and sunset in Craiova, to a few minutes. Hours after midnight, local time.
export function craiovaClock(now = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Bucharest', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(now).map((x) => [x.type, +x.value]));
  const hour = p.hour + p.minute / 60, day = (Date.UTC(p.year, p.month - 1, p.day) - Date.UTC(p.year, 0, 0)) / 864e5;
  const offset = (Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - now.getTime()) / 36e5;
  const tilt = 0.4093 * Math.sin((2 * Math.PI * (day - 81)) / 365), lat = 44.32 * Math.PI / 180;
  const b = (2 * Math.PI * (day - 81)) / 364, eq = (9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b)) / 60;
  const half = Math.acos((Math.sin(-0.0145) - Math.sin(lat) * Math.sin(tilt)) / (Math.cos(lat) * Math.cos(tilt))) * 12 / Math.PI;
  const noon = 12 - 23.8 / 15 + Math.round(offset) - eq, rise = noon - half, set = noon + half;
  const part = hour < rise - .7 || hour > set + .7 ? 'night' : hour < rise + .8 ? 'dawn' : hour > set - .8 ? 'dusk' : 'day';
  return { hour, minute: p.minute, month: p.month, day: p.day, rise, set, part, winter: p.month === 12 || p.month < 3 };
}

const SKIES = {
  night: ['ink', 'night', '#1b2360', 'indigo', '#31408f'],
  dawn: ['indigo', '#4a55a8', 'sky', 'rose', 'straw'],
  day: ['blue', '#6b90dc', 'sky', '#bfd2f3', '#dfe8fa'],
  dusk: ['night', 'plum', 'dusk', 'red', 'mustard'],
};

export const PLACES = [
  { id: 'depot', x: 150, at: 92, top: 74, href: '/cookbooks', en: 'Cookbooks', ro: 'Rețete', en2: 'at the Electroputere works', ro2: 'la uzina Electroputere' },
  { id: 'garda', x: 282, at: 282, top: 34, href: '/games/garda', en: 'Night Shift', ro: 'Garda de noapte', en2: 'a game, with Liliana and Costin', ro2: 'un joc, cu Liliana și Costin' },
  { id: 'ana', x: 330, at: 322, top: 26, href: '/games/ana', en: 'Two Minutes, Doctor', ro: 'Două minute, doctore', en2: 'a game, with Ana', ro2: 'un joc, cu Ana' },
  { id: 'ace', x: 392, at: 392, top: 100, href: '/skills', en: 'Skills', ro: 'Skill-uri', en2: 'at ACE, the computing faculty', ro2: 'la ACE' },
  { id: 'stop', x: 512, at: 512, top: 40, href: '/games/tramvaiul', en: 'Clear the Line', ro: 'Eliberați linia', en2: 'a game about the tram', ro2: 'un joc cu tramvaiul' },
  { id: 'colinde', x: 574, at: 574, top: 62, href: '/games/colinde', en: 'Here Come the Carolers', ro: 'Vin colindătorii', en2: 'a game, with a dinosaur in a hurry', ro2: 'un joc, cu un dinozaur grăbit' },
  { id: 'loom', x: 640, at: 640, top: 82, href: '/loom', en: 'The loom', ro: 'Războiul de țesut', en2: 'in Casa Băniei', ro2: 'la Casa Băniei' },
  { id: 'secole', x: 732, at: 732, top: 62, href: '/games/secole', en: 'Five Centuries in a Hurry', ro: 'Cinci secole în fugă', en2: 'a game, on the real streets', ro2: 'un joc, pe străzile adevărate' },
  { id: 'tiramisarie', x: 810, at: 814, top: 44, href: '/games/tiramisu', en: 'Tiramisarie', ro: 'Tiramisarie', en2: 'a game, at Alin\'s', ro2: 'un joc, la Alin' },
  { id: 'harvest', x: 868, at: 868, top: 86, href: '/directory#harvest', en: 'Harvest Coffee', ro: 'Harvest Coffee', en2: 'the best place to code', ro2: 'cel mai bun loc în care să scrii cod' },
  { id: 'centre', x: 964, at: 964, top: 86, href: '/directory', en: 'Directory', ro: 'Director', en2: 'on the old streets', ro2: 'în Centrul Vechi' },
  { id: 'ortodox', x: 1014, at: 1012, top: 26, href: '/games/ortodox', en: "Who's More Orthodox", ro: 'Cine-i mai ortodox', en2: 'a game, ask Bunica', ro2: 'un joc, întreab-o pe bunica' },
  { id: 'market', x: 1072, at: 1062, top: 52, href: '/games/prazul', en: 'The Leek', ro: 'Prazul', en2: 'a game, in the market', ro2: 'un joc, în piață' },
  { id: 'net', x: 1222, at: 1196, top: 112, href: '/games', en: 'Games', ro: 'Jocuri', en2: 'at the Sala de net', ro2: 'la Sala de net' },
  { id: 'toni', x: 1326, at: 1326, top: 50, href: '/games/toni', en: 'Toni vs. Every Boss', ro: 'Toni și toți boșii', en2: 'a game, on Calea București', ro2: 'un joc, pe Calea București' },
  { id: 'polo', x: 1392, at: 1392, top: 26, href: '/games/polo', en: 'Colonel and Morita', ro: 'Colonel și Morita', en2: 'a game of polo, with Tea and Ana', ro2: 'un joc de polo, cu Tea și Ana' },
  { id: 'park', x: 1572, at: 1572, top: 74, href: '/games/podul', en: 'Friday Deploy', ro: 'Deploy de vineri', en2: 'a game, on the bridge in Romanescu Park', ro2: 'un joc, pe podul din Parcul Romanescu' },
  { id: 'pilot', x: 1754, at: 1762, top: 58, href: '/games/pilot', en: 'Ionuț Is Landing', ro: 'Aterizează Ionuț', en2: 'a game, on the way to the airport', ro2: 'un joc, spre aeroport' },
];

export const FOLK = [
  { who: 'worker', x: 232, en: 'We deployed on a Friday. It worked.', ro: 'Făcurăm deploy vineri. Merse.' },
  { who: 'liliana', x: 268, en: 'Drink some water and go to sleep.', ro: 'Bea niște apă și du-te la somn.' },
  { who: 'costin', x: 298, en: "It isn't the draught. It's never the draught.", ro: 'Nu e de la curent. Niciodată nu e de la curent.' },
  { who: 'ana', x: 322, en: 'Two minutes. Three at most.', ro: 'Două minute. Hai, trei.' },
  { who: 'student', x: 350, en: 'It compiled first time. Now I trust it less.', ro: 'Compilă din prima. Acum am și mai puțină încredere.' },
  { who: 'dino', x: 574, en: "I'm not home. If they ask, I'm not home.", ro: 'Nu sunt acasă. Dacă întreabă, nu sunt acasă.' },
  { who: 'caroler', x: 742, en: "I have a charter here from 1475. Who signs for it?", ro: 'Am aici un hrisov din 1475. Cine semnează de primire?' },
  { who: 'cat', x: 712, en: 'Miau.', ro: 'Miau.' },
  { who: 'alin', x: 792, tell: true, en: 'Alin makes the best cakes in Craiova.', ro: 'Alin face cele mai bune prăjituri din Craiova.' },
  { who: 'robert', x: 893, tell: true, en: 'Robert makes the best coffee in Craiova.', ro: 'Robert face cea mai bună cafea din Craiova.' },
  { who: 'paul', x: 1000, en: 'My dogs fast on Fridays too.', ro: 'La mine și câinii țin vinerea.' },
  { who: 'bunica', x: 1028, en: 'Did you buy leeks, dear? You did not.', ro: 'Luași praz, mamă? Nu luași.' },
  { who: 'gamer', x: 1262, en: 'One more hour. I said that yesterday.', ro: 'Încă o oră. Așa zisei și ieri.' },
  { who: 'toni', x: 1318, en: "I didn't fall. I dodged.", ro: 'Nu căzui. Mă ferii.' },
  { who: 'colonel', x: 1376, en: "(He's looking at your leek.)", ro: '(Se uită la prazul tău.)' },
  { who: 'morita', x: 1414, en: "(She's looking at Colonel's carrot.)", ro: '(Se uită la morcovul lui Colonel.)' },
  { who: 'ionut', x: 1770, en: 'They clapped yesterday. All of them.', ro: 'Ieri aplaudară. Toți.' },
  { who: 'swan', x: 1590, en: '', ro: '' },
];
export const LEEKS = [34, 368, 560, 776, 1132, 1340, 1640];

function layer(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

function paintSky(w, h, horizon, clock) {
  const c = layer(w, h), g = c.getContext('2d'), sky = SKIES[clock.part], r = rng('sky' + clock.part);
  g.fillStyle = colour(sky[0]); g.fillRect(0, 0, w, h);
  // bands that meet in a zigzag, thinner towards the horizon
  let y = 0; const parts = clock.part === 'dusk' || clock.part === 'dawn' ? [.26, .2, .16, .16, .2] : [.36, .25, .18, .12, .09];
  sky.forEach((s, i) => {
    if (i) for (let x = 0; x < w; x++) { const k = x % 12, dy = k < 6 ? k : 12 - k; g.fillStyle = colour(s); g.fillRect(x, Math.round(y) - dy, 1, h); }
    y += parts[i] * horizon;
  });
  if (clock.part === 'night' || clock.part === 'dusk') {
    for (let i = 0; i < w / 7; i++) {
      const x = Math.floor(r() * w), sy = Math.floor(r() * horizon * .5); g.fillStyle = colour(r() < .3 ? 'straw' : 'wool'); g.fillRect(x, sy, 1, 1);
      if (r() < .16) { g.fillRect(x - 1, sy, 3, 1); g.fillRect(x, sy - 1, 1, 3); }
    }
  }
  // the sun goes from left to right through the day, the moon does the night
  const day = clock.part !== 'night', span = day ? (clock.hour - clock.rise) / (clock.set - clock.rise) : ((clock.hour - clock.set + 24) % 24) / (24 - clock.set + clock.rise);
  const f = Math.max(.05, Math.min(.95, span)), sx = Math.round(w * (w > 200 ? .52 + .42 * f : .12 + .76 * f)), sy = Math.round(horizon * (.72 - .5 * Math.sin(Math.PI * f)));
  const R = day ? 13 : 10;
  for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
    const a = Math.abs(i), b = Math.abs(j), d = a + b, hi = Math.max(a, b);
    if (day) {
      const ray = (a === b && hi < 9 && hi > 6) || (Math.min(a, b) === 0 && d > 10);
      if (d <= 9 || ray) { g.fillStyle = colour(ray ? 'mustard' : ['wool', 'straw', 'red', 'straw', 'mustard', 'mustard', 'wool', 'mustard', 'red', 'mustard'][d]); g.fillRect(sx + i, sy + j, 1, 1); }
    } else if (i * i + j * j <= 84 && (i - 4) ** 2 + (j + 2) ** 2 > 58) { g.fillStyle = colour(i * i + j * j > 64 ? 'straw' : 'wool'); g.fillRect(sx + i, sy + j, 1, 1); }
  }
  return c;
}

function paintFar(h, base, clock) {
  const w = 1100, c = layer(w, h), g = c.getContext('2d'), r = rng('far'), dark = clock.part === 'night';
  const body = colour({ night: '#1d2768', dusk: 'plum', dawn: '#6b78c4', day: '#86a5e2' }[clock.part]), lit = colour(dark || clock.part === 'dusk' ? 'mustard' : '#dfe8fa');
  g.fillStyle = body;
  const block = (x, bw, bh) => {
    g.fillStyle = body; g.fillRect(x, base - bh, bw, bh);
    for (let y = base - bh + 4; y < base - 4; y += 5) for (let i = x + 2; i < x + bw - 2; i += 4) if (r() < (dark ? .32 : .5)) { g.fillStyle = lit; g.fillRect(i, y, 2, 2); }
  };
  for (let x = 0; x < w;) {
    const k = r();
    if (k < .62) { const bw = 18 + Math.floor(r() * 22), bh = 24 + Math.floor(r() * 34); block(x, bw, bh); x += bw + Math.floor(r() * 6); }
    else if (k < .78) { // a church
      g.fillStyle = body; g.fillRect(x + 4, base - 26, 28, 26); g.fillRect(x + 8, base - 40, 8, 16); g.fillRect(x + 20, base - 40, 8, 16);
      for (const t of [12, 24]) { for (let i = 0; i < 5; i++) g.fillRect(x + t - 5 + i, base - 41 - i, 10 - i * 2, 1); g.fillRect(x + t - 1, base - 51, 1, 6); g.fillRect(x + t - 2, base - 49, 3, 1); }
      x += 38;
    } else { for (let i = 0; i < 3; i++) { const th = 12 + Math.floor(r() * 10); g.fillStyle = body; for (let j = 0; j < th; j++) { const q = Math.min(6, j >> 1); g.fillRect(x + i * 9 + 6 - q, base - th + j, q * 2 + 1, 1); } } x += 32; }
  }
  g.fillStyle = body; g.fillRect(0, base - 8, w, 8);
  return c;
}

function paintWorld(h, G, clock) {
  const c = layer(WORLD, h), g = c.getContext('2d'), r = rng('town'), dark = clock.part === 'night' || clock.part === 'dusk', snow = clock.winter;
  const R = (x, y, w, hh, col) => { g.fillStyle = colour(col); g.fillRect(x, G + y, w, hh); };
  const M = (rows, x, y, map = {}, flip) => rows.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== '.') R(x + (flip ? row.length - 1 - i : i), y + j, 1, 1, map[ch] || ch); }));
  const T = (s, x, y, col, k) => write(g, s, x, G + y, colour(col), k);
  const win = (x, y, w, hh, frame = 'o') => { const on = dark ? r() < .62 : false; R(x - 1, y - 1, w + 2, hh + 2, frame); R(x, y, w, hh, on ? (r() < .5 ? 'y' : 'w') : dark ? 'n' : 'b'); if (!on) R(x, y, Math.max(1, w >> 1), 1, dark ? 'i' : 's'); if (w > 4) R(x + (w >> 1), y, 1, hh, frame); };
  const cap = (x, y, w) => { if (snow) { R(x, y - 2, w, 2, 'o'); for (let i = 0; i < w; i += 5) R(x + i, y, 1 + Math.floor(r() * 3), 1, 'o'); } };
  const zig = (x, y, w, a, b, d = 3) => { for (let i = 0; i < w; i++) { const k = i % (d * 2), q = k < d ? k + 1 : d * 2 - k; R(x + i, y, 1, d, b); R(x + i, y, 1, q, a); } };
  const tree = (x, s = 1, col = 'g', bare = false) => {
    R(x - 1, -10 * s, 3, 10 * s, 'u');
    for (let k = 0; k < 4; k++) { const w = (9 - k * 2) * s, y = -10 * s - k * 6 * s; for (let j = 0; j < 7 * s; j++) { const q = Math.round(w * (1 - j / (7 * s))); R(x - q, y - j, q * 2 + 1, 1, j < 2 && snow ? 'o' : (j + k) % 3 === 0 && !bare ? 'l' : col); } }
    for (let k = 0; k < 3; k++) for (const e of [-1, 1]) R(x + e * (5 - k) * s, -12 * s - k * 6 * s, 2, 2, ['r', 'y', 'p'][k]);
  };
  const lamp = (x) => { R(x, -26, 1, 26, 'k'); R(x - 3, -27, 7, 1, 'k'); for (const e of [-3, 2]) { R(x + e, -26, 2, 3, dark ? 'w' : 'a'); } };

  // the street, a band of tram track and a band of pavement
  R(0, 0, WORLD, 60, 'n'); R(0, 0, WORLD, 5, dark ? 'k' : '#59638f');
  R(0, 1, WORLD, 1, 'a'); R(0, 4, WORLD, 1, 'a'); for (let x = 0; x < WORLD; x += 6) R(x, 2, 2, 2, 'u');
  R(0, 5, WORLD, 10, snow ? 'o' : 't'); for (let x = 0; x < WORLD; x += 10) { R(x, 9, 5, 1, 'a'); R(x + 5, 13, 5, 1, 'a'); }
  R(0, 15, WORLD, 1, 'y'); zig(0, 16, WORLD, 'm', 'n', 4); R(0, 22, WORLD, 1, 'y');
  for (let x = 4; x < WORLD; x += 14) M(MOTIF.cross, x, 24, { 1: 'r', 2: 'y', 3: 'o' });
  for (let x = 11; x < WORLD; x += 14) { R(x + 2, 25, 1, 3, 'l'); R(x + 1, 26, 3, 1, 'l'); }

  // 1. the Electroputere works
  R(46, -40, 200, 40, 'm'); for (let y = -38; y < 0; y += 4) for (let x = 46 + ((y >> 2) & 1) * 4; x < 246; x += 8) R(x, y, 4, 1, 'r');
  for (let i = 0; i < 5; i++) { const x = 46 + i * 40; for (let j = 0; j < 20; j++) R(x, -42 - j, 40 - j * 2, 1, j % 5 === 4 ? 'b' : 'i'); R(x + 3, -54, 9, 11, 'k'); for (let k = 0; k < 2; k++) R(x + 4 + k * 4, -53, 3, 9, dark ? 'y' : 's'); if (snow) for (let j = 0; j < 20; j += 1) R(x + 39 - j * 2, -43 - j, 2, 1, 'o'); }
  R(46, -42, 200, 3, 'o'); T('ELECTROPUTERE', 152, -36, 'w'); R(150, -29, 54, 1, 'w');
  for (const x of [214, 230]) { R(x, -26, 12, 26, 'k'); R(x + 1, -25, 10, 25, dark ? 'y' : 'i'); R(x + 1, -14, 10, 1, 'k'); R(x + 6, -25, 1, 25, 'k'); }
  R(74, -30, 40, 30, 'k'); R(76, -28, 36, 28, dark ? 'u' : 'n'); for (let i = 0; i < 6; i++) R(77 + i * 6, -28, 1, 28, 'k');
  // and the electric locomotive they made more than a thousand of
  R(120, -21, 84, 17, 'b'); R(116, -17, 92, 13, 'b'); R(116, -12, 92, 7, 'w'); R(122, -23, 80, 2, 'a'); R(118, -17, 7, 6, 'k'); R(119, -16, 5, 4, dark ? 'w' : 's'); R(199, -17, 7, 6, 'k'); R(200, -16, 5, 4, dark ? 'w' : 's');
  for (let i = 0; i < 5; i++) { R(133 + i * 13, -19, 8, 5, 'n'); for (let j = 0; j < 3; j++) R(134 + i * 13, -18 + j, 6, 1, j % 2 ? 'n' : 's'); }
  T('060-EA', 151, -11, 'n'); R(118, -4, 88, 2, 'k'); for (const x of [124, 133, 142, 174, 183, 192]) { R(x, -4, 6, 4, 'k'); R(x + 2, -3, 2, 2, 'a'); }
  for (const x of [134, 182]) { R(x, -26, 12, 1, 'k'); R(x + 2, -30, 1, 4, 'k'); R(x + 9, -30, 1, 4, 'k'); R(x, -31, 12, 1, 'k'); }
  tree(30); lamp(262);

  // 2. ACE
  R(316, -86, 150, 86, 'o'); R(316, -86, 150, 3, 'b'); R(312, -88, 158, 3, 'a'); cap(312, -88, 158);
  for (let f = 0; f < 5; f++) { R(316, -72 + f * 15, 150, 2, 'b'); for (let i = 0; i < 12; i++) if (f < 4 || i < 4 || i > 7) win(321 + i * 12, -82 + f * 15, 8, 8, 's'); }
  R(368, -24, 46, 24, 'i'); R(370, -20, 42, 20, dark ? 'y' : 'b'); for (let i = 0; i < 5; i++) R(370 + i * 10, -20, 1, 20, 'i'); R(364, -26, 54, 3, 'm'); cap(364, -26, 54); R(386, -12, 10, 12, 'n'); R(391, -12, 1, 12, 'b');
  R(372, -106, 38, 18, 'n'); T('ACE', 380, -102, 'y', 2); R(440, -100, 1, 12, 'k'); R(436, -98, 9, 1, 'k'); R(437, -95, 7, 1, 'k'); R(330, -94, 9, 1, 'a'); R(331, -93, 7, 2, 'a'); R(334, -91, 1, 3, 'k');
  R(262, -20, 44, 17, 'k'); R(263, -19, 42, 15, 'o'); R(263, -10, 42, 3, 'r'); R(293, -17, 10, 7, dark ? 'w' : 's'); R(273, -17, 8, 2, 'r'); R(276, -20, 2, 8, 'r'); R(288, -23, 6, 3, 'b'); for (const x of [268, 292]) { R(x, -5, 8, 6, 'k'); R(x + 2, -3, 3, 3, 'a'); }
  tree(484); lamp(478);

  // 3. the tram stop
  R(494, -24, 36, 2, 'm'); R(496, -22, 1, 22, 'k'); R(527, -22, 1, 22, 'k'); R(498, -20, 28, 14, dark ? 'i' : 's'); R(500, -7, 22, 2, 'u'); R(502, -5, 1, 5, 'u'); R(519, -5, 1, 5, 'u'); R(538, -30, 1, 30, 'k'); R(534, -38, 9, 9, 'y'); T('T', 537, -36, 'm'); cap(494, -24, 36);

  // 4. Casa Băniei, with the arches and the carpets on the rail
  R(576, -20, 128, 20, 't'); for (let y = -18; y < 0; y += 5) for (let x = 576 + ((y & 1) * 5); x < 700; x += 11) R(x, y, 6, 1, 'a');
  R(576, -46, 128, 26, 'o'); R(574, -21, 132, 2, 'u');
  for (let i = 0; i < 9; i++) { const x = 580 + i * 14; R(x, -42, 9, 21, dark ? 'u' : 'i'); R(x, -42, 1, 1, 'o'); R(x + 8, -42, 1, 1, 'o'); R(x + 9, -40, 5, 3, 't'); if (dark && i % 2) R(x + 2, -38, 5, 8, 'y'); }
  R(576, -28, 128, 2, 'u'); for (let x = 578; x < 703; x += 4) R(x, -27, 1, 7, 'u');
  [['m', 'y', 'n'], ['n', 'r', 'y'], ['y', 'm', 'i'], ['f', 'y', 'r']].forEach(([a, b, d], i) => { const x = 588 + i * 28; R(x, -29, 15, 21, b); R(x + 1, -28, 13, 19, a); for (let j = 0; j < 3; j++) M(MOTIF.cross, x + 5, -27 + j * 6, { 1: b, 2: 'o', 3: d }); for (let k = 0; k < 15; k += 2) R(x + k, -8, 1, 2, 'o'); });
  for (let j = 0; j < 30; j++) { const q = Math.round(j * 1.3); R(568 + q, -47 - j, 144 - q * 2, 1, j % 4 === 3 ? 'k' : 'u'); if (j % 4 === 1) for (let x = 570 + q + (j & 4); x < 710 - q; x += 8) R(x, -47 - j, 3, 1, 'm'); }
  if (snow) for (let j = 20; j < 31; j++) { const q = Math.round(j * 1.3); R(568 + q, -47 - j, 144 - q * 2, 1, 'o'); }
  R(660, -84, 10, 16, 't'); R(658, -86, 14, 3, 'u'); cap(658, -86, 14); R(632, -17, 16, 17, 'u'); R(634, -15, 12, 15, 'k'); R(639, -15, 1, 15, 'u');
  tree(556); lamp(716);

  // 5. the old streets, one house for each kind of thing in the directory
  const house = (x, w, hh, wall, trim, floors, roof) => {
    R(x, -hh, w, hh, wall); R(x - 1, -hh, w + 2, 2, trim); R(x, -21, w, 2, trim);
    const n = Math.floor((w - 4) / 11), gap = (w - n * 7) / (n + 1);
    for (let f = 0; f < floors; f++) for (let i = 0; i < n; i++) { const wx = Math.round(x + gap + i * (7 + gap)), wy = -hh + 8 + f * 19; win(wx, wy, 6, 11, trim); R(wx - 2, wy - 3, 10, 1, trim); }
    if (roof === 'gable') { for (let j = 0; j < 12; j++) R(x + j * 2, -hh - 1 - j, w - j * 4, 1, j % 3 ? 'm' : 'r'); if (snow) for (let j = 8; j < 13; j++) R(x + j * 2, -hh - 1 - j, Math.max(2, w - j * 4), 1, 'o'); }
    if (roof === 'steps') { for (let j = 0; j < 4; j++) R(x + j * 5, -hh - 3 - j * 3, w - j * 10, 3, j % 2 ? trim : wall); cap(x + 15, -hh - 12, w - 30); }
    if (roof === 'dome') { for (let j = 0; j < 11; j++) { const q = Math.round(Math.sqrt(121 - j * j)); R(x + (w >> 1) - q, -hh - 1 - j, q * 2, 1, j % 3 ? 'a' : 'b'); } R(x + (w >> 1) - 1, -hh - 17, 1, 6, 'y'); }
    if (roof === 'flat') { zig(x, -hh - 3, w, trim, wall, 3); cap(x, -hh - 3, w); }
  };
  const shop = (x, w, a, b, sign) => { R(x + 3, -17, w - 6, 17, 'k'); R(x + 4, -16, w - 7 - 9, 14, dark ? 'w' : 's'); R(x + w - 11, -16, 7, 16, 'u'); for (let i = 0; i < w; i += 4) R(x + i, -21, Math.min(4, w - i), 5, (i >> 2) % 2 ? a : b); for (let i = 0; i < w; i += 4) R(x + i + 1, -16, 2, 1, (i >> 2) % 2 ? a : b); T(sign, x + 7, -13, dark ? 'm' : 'n'); };
  house(752, 46, 62, 'y', 'o', 2, 'gable'); shop(752, 46, 'm', 'o', 'GO');
  house(800, 38, 74, 'r', 'w', 2, 'flat'); shop(800, 38, 'o', 'p', 'ALIN');
  house(840, 56, 66, 's', 'o', 2, 'dome'); shop(840, 56, 'i', 'o', 'HARVEST');
  house(898, 40, 58, 'p', 'o', 1, 'steps'); shop(898, 40, 'g', 'o', 'C++');
  house(940, 48, 70, 'l', 'o', 2, 'gable'); shop(940, 48, 'r', 'w', 'PHP 5');
  R(845, 0, 12, 1, 'u'); R(850, 1, 2, 7, 'k'); R(847, -4, 6, 3, 'n'); R(848, -3, 4, 1, 'l'); R(846, -1, 8, 1, 'a'); R(854, -3, 2, 3, 'm'); R(840, 2, 3, 6, 'm'); R(840, 4, 5, 1, 'm');
  lamp(746); lamp(996);

  // 6. the market
  R(1048, -38, 1, 38, 'u'); R(1100, -38, 1, 38, 'u'); for (let i = 0; i < 60; i += 6) { R(1044 + i, -44, 6, 7, (i / 6) % 2 ? 'o' : 'g'); R(1045 + i, -37, 4, 2, (i / 6) % 2 ? 'o' : 'g'); } cap(1044, -44, 60);
  R(1044, -15, 60, 15, 'u'); for (let i = 0; i < 4; i++) { R(1046 + i * 14, -13, 13, 11, '#8a5238'); R(1046 + i * 14, -8, 13, 1, 'u'); }
  for (let i = 0; i < 9; i++) M(SPRITE.leek, 1045 + i * 6, -27 + (i % 2)); T('PRAZ', 1067, -33, dark ? 'w' : 'm');
  tree(1122, 1);

  // 7. a block of flats with the internet café on the ground floor
  R(1152, -106, 104, 106, 't'); R(1150, -108, 108, 3, 'a'); cap(1150, -108, 108); for (let x = 1178; x < 1250; x += 26) R(x, -106, 1, 78, 'a');
  for (let f = 0; f < 4; f++) for (let i = 0; i < 4; i++) {
    const x = 1157 + i * 26, y = -101 + f * 19; win(x, y, 7, 8, 'a'); win(x + 10, y, 6, 8, 'a');
    if ((i + f) % 2) { R(x - 2, y + 9, 20, 6, ['b', 'm', 'g', 'y'][(i + f * 3) % 4]); R(x - 2, y + 8, 20, 1, 'k'); if (r() < .7) for (let k = 0; k < 4; k++) R(x + k * 4, y + 6, 3, 3, ['o', 'r', 'y', 's'][(k + i) % 4]); } else if (r() < .6) { R(x + 1, y + 10, 6, 4, 'o'); R(x + 3, y + 11, 2, 2, 'a'); }
  }
  R(1152, -26, 104, 26, 'n'); R(1156, -15, 26, 13, 'k'); R(1208, -15, 44, 13, 'k'); for (let i = 0; i < 2; i++) { R(1159 + i * 12, -12, 8, 6, 'b'); R(1160 + i * 12, -11, 6, 4, i ? 'l' : 's'); } for (let i = 0; i < 3; i++) { R(1212 + i * 13, -12, 8, 6, 'b'); R(1213 + i * 13, -11, 6, 4, ['y', 's', 'r'][i]); }
  R(1188, -17, 14, 17, 'm'); R(1190, -15, 10, 15, 'k'); R(1156, -25, 96, 8, 'k'); T('SALA DE NET', 1162, -23, 'r'); T('NON-STOP', 1216, -23, 'l');
  lamp(1276); tree(1300); tree(1322, 1, 'f'); tree(1340);

  // 8. Romanescu Park. The lake, the hanging bridge and its two gates
  R(1364, 0, 400, 15, 'g'); for (let x = 1364; x < 1764; x += 5) R(x, r() * 3 | 0, 1, 2, 'l'); if (snow) for (let x = 1364; x < 1764; x += 3) R(x, r() * 14 | 0, 3, 1, 'o');
  R(1430, 0, 280, 14, 'b'); for (let i = 0; i < 60; i++) R(1432 + (r() * 268 | 0), (r() * 13) | 0, 6 + (r() * 8 | 0), 1, r() < .5 ? 's' : 'i'); zig(1430, 13, 280, 'b', 'g', 2);
  const gate = (x) => {
    R(x, -58, 22, 58, 't'); for (let y = -54; y < 0; y += 6) for (let i = (y / 6 & 1) * 5; i < 20; i += 10) R(x + i, y, 5, 1, 'a');
    R(x + 5, -40, 12, 20, colourOfSky(clock)); for (let j = 0; j < 5; j++) R(x + 5 + j, -41 - j, 12 - j * 2, 1, colourOfSky(clock)); for (let i = 0; i < 22; i += 6) R(x + i, -62, 4, 4, 't'); cap(x, -62, 22); M(MOTIF.cross, x + 8, -55, { 1: 'm', 2: 'y', 3: 'o' });
  };
  tree(1376); tree(1398, 1, 'f'); tree(1418); tree(1724); tree(1744, 1, 'f');
  const A = 1452, B = 1672, deck = -20; gate(A); gate(B);
  for (let x = A + 22; x < B; x++) { const f = (x - A - 22) / (B - A - 22), y = Math.round(-54 + 4 * 30 * f * (1 - f)); R(x, y, 1, 2, 'k'); if ((x - A) % 8 === 0) R(x, y, 1, deck - y, 'k'); }
  for (let x = 1430; x < A; x++) R(x, Math.round(-54 + (A - x) * 2), 1, 2, 'k'); for (let x = B + 22; x < 1716; x++) R(x, Math.round(-54 + (x - B - 22) * 2), 1, 2, 'k');
  R(A - 10, deck, B - A + 42, 3, 'u'); for (let x = A - 10; x < B + 32; x += 4) R(x, deck, 1, 3, '#8a5238'); for (const x of [A + 6, B + 6]) R(x, deck + 3, 10, 20, 't');

  for (let i = 0; i < 40; i++) { const y = Math.round(13 - (i / 40) * 33); R(1412 + i, y, 1, 14 - y, 't'); R(1412 + i, y, 1, 2, 'u'); R(1733 - i, y, 1, 14 - y, 't'); R(1733 - i, y, 1, 2, 'u'); }

  // the two ends of the carpet
  for (const [x, s] of [[0, 1], [WORLD - 14, -1]]) { R(x, -140, 14, 200, 'm'); for (let y = -140; y < 40; y += 9) M(MOTIF.cross, x + (s > 0 ? 3 : 6), y, { 1: 'y', 2: 'o', 3: 'n' }); R(s > 0 ? x + 12 : x, -140, 2, 200, 'y'); }
  // December
  if (clock.month === 12) for (let k = 0; k < 2; k++) for (let x = 754; x < 986; x++) { const f = ((x - 754) % 58) / 58, y = Math.round(-50 + 4 * 7 * f * (1 - f)) + k * 0; if (!k) R(x, y, 1, 1, 'k'); else if (x % 5 === 0) R(x, y + 1, 2, 2, ['r', 'y', 'l', 's'][(x / 5) % 4 | 0]); }
  return c;
}
const colourOfSky = (clock) => ({ night: '#1b2360', dusk: 'dusk', dawn: 'rose', day: 'sky' }[clock.part]);

export class Town {
  constructor(canvas, { clock = craiovaClock(), still = false } = {}) {
    this.c = canvas; this.g = canvas.getContext('2d'); this.clock = clock; this.still = still;
    this.x = 868; this.dir = 1; this.vx = 0; this.target = null; this.cam = null; this.t = 0; this.tram = 700; this.tramDir = 1; this.wait = 0; this.step = 0; this.rush = 0;
    this.flakes = Array.from({ length: 70 }, () => [Math.random(), Math.random(), .2 + Math.random() * .4]);
    this.found = new Set(); this.woven = still ? 1 : 0;
  }
  size(w, h) {
    this.w = w; this.h = h; this.c.width = w; this.c.height = h; this.G = h - 30;
    this.sky = paintSky(w, h, this.G, this.clock); this.far = paintFar(h, this.G + 1, this.clock); this.world = paintWorld(h, this.G, this.clock);
    this.follow(true);
  }
  // the pavement climbs to the deck of the bridge and comes down again on the other side
  lift(x) { const d = 33; return x < 1412 || x > 1734 ? 0 : x < 1452 ? Math.round(((x - 1412) / 40) * d) : x > 1694 ? Math.round(((1734 - x) / 40) * d) : d + Math.round(Math.sin(this.t / 26) * (this.still ? 0 : .6)); }
  follow(snap) { const want = Math.max(0, Math.min(WORLD - this.w, this.x - this.w / 2)); this.cam = snap || this.cam === null ? want : this.cam + (want - this.cam) * .14; }
  near() { return PLACES.reduce((a, p) => (Math.abs(p.at - this.x) < Math.abs(a.at - this.x) ? p : a)); }
  door() { const p = this.near(); return Math.abs(p.at - this.x) < 26 ? p : null; }
  person() { return FOLK.find((f) => f.en && Math.abs(f.x - this.x) < 20) || null; }
  // a dash is 12 frames long, and it takes 14 more to get your breath back
  dash() { if (this.rush > -14 && this.rush !== 0) return false; this.rush = 12; return true; }
  update(keys) {
    this.t++;
    let want = keys;
    if (want) this.target = null;
    else if (this.target !== null) { const d = this.target - this.x; if (Math.abs(d) < 2) this.target = null; else want = Math.sign(d); }
    if (this.rush > 0) this.vx = (want || this.dir) * 5.5; else this.vx += ((want || 0) * 1.7 - this.vx) * .3;
    if (this.rush !== 0 && --this.rush < -14) this.rush = 0;
    if (Math.abs(this.vx) < .05) this.vx = 0;
    this.x = Math.max(22, Math.min(WORLD - 24, this.x + this.vx)); if (want) this.dir = want; this.step += Math.abs(this.vx);
    this.follow(false);
    if (this.wait > 0) this.wait--;
    else {
      this.tram += this.tramDir * 1.2; // out and back, with a stop by ACE and one at each end
      if (this.tram > 1262 || this.tram < 24) { this.tramDir *= -1; this.tram += this.tramDir * 3; this.wait = 160; } else if (Math.abs(this.tram - 466) < .7) { this.wait = 130; this.tram += this.tramDir * 1.5; }
    }
    let news = null;
    LEEKS.forEach((lx, i) => { if (!this.found.has(i) && Math.abs(lx - this.x) < 8) { this.found.add(i); news = i; } });
    return news;
  }
  draw() {
    const { g, G } = this, cam = Math.round(this.cam), t = this.t, dark = this.clock.part === 'night' || this.clock.part === 'dusk';
    g.drawImage(this.sky, 0, 0); g.drawImage(this.far, -Math.round(this.cam * .42), 0); g.drawImage(this.world, -cam, 0);
    const put = (rows, x, y, flip) => g.drawImage(sprite(rows, flip), Math.round(x) - cam, y);
    // birds, a flag of smoke from nowhere in particular, and the tram
    for (let i = 0; i < 3; i++) { const bx = ((t * .25 + i * 190) % (this.w + 40)) - 20, by = 16 + i * 9 + Math.round(Math.sin(t / 30 + i) * 2), up = (t >> 3) % 2; g.fillStyle = colour(dark ? 'ash' : 'ink'); g.fillRect(bx | 0, by, 1, 1); g.fillRect((bx - 2) | 0, by - up, 2, 1); g.fillRect((bx + 1) | 0, by - up, 2, 1); }
    const jet = (t * .9) % 2600 - 60; if (jet < this.w + 20) { const jx = Math.round(jet), jy = 34 - Math.round(jet / this.w * 14), J = (x, y, w, h, c) => { g.fillStyle = colour(c); g.fillRect(jx + x, jy + y, w, h); }; J(0, 0, 3, 5, 'madder'); J(1, 4, 20, 4, 'wool'); J(20, 5, 3, 3, 'wool'); J(18, 4, 3, 2, 'ink'); J(1, 7, 21, 1, 'mustard'); J(8, 8, 6, 2, 'ash'); J(6, 10, 5, 1, 'ash'); J(-3, 9, 1, 1, 'red'); } // Ionuț, on his way back
    tram(g, Math.round(this.tram) - cam, G - 20, t, dark);
    for (const f of FOLK) {
      if (f.who === 'swan') put(SPRITE.swan, 1540 + Math.sin(t / 200) * 40, G - 1 + ((t >> 5) & 1), Math.cos(t / 200) > 0);
      else if (f.who === 'cat') put((t >> 7) % 3 ? SPRITE.catSit : SPRITE.cat, f.x - 5, G + FOOT - 9, this.x > f.x);
      else if (f.who === 'colonel' || f.who === 'morita') { const left = this.x < f.x; drawHorse((x, y, w, h, c) => { g.fillStyle = colour(c); g.fillRect(x, y, w, h); }, horse(f.who, 'r', -1, -1), Math.round(f.x) - cam, G + 6 - ((t + f.x) >> 6) % 7 % 2, left); }
      else if (f.who === 'dino') put(SPRITE.dinoStand, f.x - 11, G + FOOT - 24 - (((t + f.x) >> 5) % 9 === 0 ? 1 : 0), this.x < f.x);
      else put(SPRITE[f.who], f.x - 5, G + FOOT - 16 - (((t + f.x) >> 5) % 9 === 0 ? 1 : 0), this.x < f.x);
    }
    for (let i = 0; i < 3; i++) put(SPRITE.pigeon, 804 + i * 13 + ((t >> 5) + i * 3) % 4, G + 8 - (((t >> 4) + i) % 7 === 0 ? 1 : 0), i % 2);
    LEEKS.forEach((lx, i) => { if (!this.found.has(i)) put(SPRITE.leek, lx - 3, G + FOOT - 13 - this.lift(lx) - Math.round(Math.abs(Math.sin(t / 18 + i)) * 2)); });
    const moving = Math.abs(this.vx) > .2, frame = moving ? (['a', 'b'][Math.floor(this.step / 7) % 2]) : 'idle';
    if (Math.abs(this.vx) > 2.2) { // threads pulled loose behind you, and some snow or dust
      const back = -Math.sign(this.vx), y = G + FOOT - 15 - this.lift(this.x), n = Math.round(Math.abs(this.vx) * 4);
      ['mustard', 'red', 'sky', 'leek'].forEach((c, i) => { const long = n - (i * 5 + t * 3) % 9, x = Math.round(this.x + back * 6) - cam; g.fillStyle = colour(c); g.fillRect(back > 0 ? x : x - long, y + 3 + i * 3, long, 1); });
      g.fillStyle = colour('ash'); for (let i = 0; i < 5; i++) g.fillRect(Math.round(this.x + back * (5 + i * 5)) - cam, y + 14 - ((t + i * 2) % 4), 2, 1);
    }
    put(SPRITE.dev[frame], this.x - 6, G + FOOT - 15 - this.lift(this.x) - (moving && frame === 'b' ? 1 : 0), this.dir < 0);
    if (this.clock.winter) { g.fillStyle = colour('wool'); for (const f of this.flakes) { const y = (f[1] * this.h + t * f[2]) % this.h, x = (((f[0] * this.w + Math.sin(t / 60 + f[1] * 9) * 6 - this.cam * .7) % this.w) + this.w) % this.w; g.fillRect(x | 0, y | 0, 1, 1); } }
    if (this.woven < 1) this.weaving();
  }
  // at first the warp is bare, and the shuttle fills it from the bottom up
  weaving() {
    const { g, w, h } = this, row = Math.round(h * (1 - this.woven));
    g.fillStyle = colour('night'); g.fillRect(0, 0, w, row); g.fillStyle = 'rgba(241,242,247,.28)'; for (let x = 0; x < w; x += 2) g.fillRect(x, 0, 1, row);
    if (row > 0) { g.fillStyle = colour('mustard'); g.fillRect(0, row, w, 1); const sx = Math.abs(((this.woven * 9) % 2) - 1) * w; g.fillStyle = colour('brown'); g.fillRect(sx - 9, row - 2, 18, 3); g.fillStyle = colour('mustard'); g.fillRect(sx - 5, row - 1, 10, 1); }
    this.woven = Math.min(1, this.woven + .011);
  }
}
