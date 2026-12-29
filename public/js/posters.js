// Little woven scenes for the game list and the café, drawn once from the same sprites.
import { colour, MOTIF } from './kilim.js';
import { SPRITE, sprite, tram } from './sprites.js';
import { horse, drawHorse } from './horse.js';
import { write, width } from './font.js';
import { portrait } from './games/perechi.js';

export function parked(R, x, y, c) {
  R(x, y, 20, 11, c); R(x + 4, y + 1, 4, 9, 'k'); R(x + 14, y + 1, 3, 9, 'k'); R(x, y + 1, 1, 2, 'y'); R(x, y + 8, 1, 2, 'y'); R(x + 19, y + 1, 1, 2, 'r'); R(x + 19, y + 8, 1, 2, 'r'); R(x + 3, y - 1, 4, 1, 'k'); R(x + 13, y - 1, 4, 1, 'k'); R(x + 3, y + 11, 4, 1, 'k'); R(x + 13, y + 11, 4, 1, 'k'); R(x + 8, y + 2, 6, 7, c);
}

const POSTER = {
  suveica(g, R, put) {
    R(0, 0, 96, 72, '#2a1636'); R(5, 0, 4, 72, 'u'); R(87, 0, 4, 72, 'u'); R(2, 4, 92, 5, 'u'); R(2, 4, 92, 1, '#8a5238'); for (let x = 13; x < 86; x += 4) R(x, 9, 1, 30, x % 8 < 5 ? 'o' : 'a');
    const P = [0, 0, 1, 0, 1, 1, 0, 1, 1], cell = (x, y, v, a, b) => { R(x, y, 8, 8, v ? b : a); R(x, y + 7, 8, 1, 'k'); R(x + 2 + v * 2, y + 2, 2, 2, v ? a : b); R(x + 4 + v * 2, y + 4, 1, 1, v ? a : b); };
    for (let j = 0; j < 4; j++) P.forEach((v, i) => { if (j || i < 4) cell(12 + i * 8, 32 + j * 8, (v + j) % 2, 'y', 'm'); }); R(12, 64, 72, 8, 'n'); for (let x = 14; x < 80; x += 8) for (let d = 0; d < 4; d++) { R(x + 3 - d, 64 + d, d * 2 + 1, 1, 'y'); if (d) R(x + d, 67 + d, 7 - d * 2, 1, 'y'); }
    R(44, 36, 8, 1, 'm'); R(48, 32, 26, 8, 'k'); R(46, 33, 30, 6, 'k'); R(50, 33, 22, 6, 'm'); R(47, 34, 3, 4, 'u'); R(72, 34, 3, 4, 'u'); R(56, 35, 10, 2, 'y'); R(50, 33, 22, 1, 'p');
    R(66, 16, 4, 5, 'o'); R(73, 16, 4, 5, 'o'); R(67, 20, 3, 2, 't'); R(73, 20, 3, 2, 't'); R(70, 15, 3, 7, 'u'); R(69, 13, 1, 2, 'u'); R(73, 13, 1, 2, 'u');
  },
  tiramisu(g, R, put) {
    R(0, 0, 96, 30, '#7f2f45'); for (let x = 0; x < 96; x += 8) R(x, 0, 1, 30, '#8b374e'); R(0, 24, 96, 48, '#c48f55'); R(0, 24, 96, 2, '#fbf1dc'); for (let y = 36; y < 72; y += 11) R(0, y, 96, 1, '#b17f48');
    put(SPRITE.alin, 10, 13); R(0, 26, 96, 10, 'u'); R(0, 24, 96, 2, '#fbf1dc'); write(g, 'TIRAMISARIE', 40, 8, colour('w'));
    R(4, 58, 28, 10, 'o'); R(7, 68, 22, 2, 'o'); R(6, 59, 24, 2, '#5a2f25'); R(32, 60, 4, 1, 'o'); R(35, 60, 1, 6, 'o'); R(32, 65, 4, 1, 'o'); R(13, 40, 9, 19, '#e2b877'); R(13, 50, 9, 9, '#7c4530'); for (let y = 42; y < 58; y += 4) R(16, y, 3, 1, y > 49 ? '#5a2f25' : '#c99a5b'); R(14, 36, 7, 5, 'c'); R(13, 32, 9, 5, 'o');
    R(41, 41, 1, 29, 's'); R(92, 41, 1, 29, 's'); R(41, 69, 52, 1, 's'); for (const y of [61, 48]) { for (let i = 0; i < 3; i++) { R(43 + i * 16, y, 15, 8, '#7c4530'); R(44 + i * 16, y, 13, 1, '#9a5a3c'); for (let k = 3; k < 13; k += 4) R(43 + i * 16 + k, y + 3, 2, 2, '#5a2f25'); } R(42, y - 5, 50, 5, '#fbf1dc'); } for (let x = 42; x < 92; x++) R(x, 42 - (x % 3 ? 1 : 0), 1, x % 3 ? 2 : 1, '#4a2620');
  },
  ortodox(g, R, put) {
    R(0, 0, 48, 72, '#8a5238'); R(48, 0, 48, 72, '#7f2f45'); for (let x = 0; x < 48; x += 7) R(x, 0, 1, 72, '#7a4630'); for (let x = 48; x < 96; x += 7) R(x, 0, 1, 72, '#8b374e'); for (let i = 0; i < 60; i++) R(46 + Math.round(Math.sin(i / 3) * 3), i, 4, 1, 'y'); R(0, 58, 96, 14, 't'); R(0, 58, 96, 1, 'o');
    const big = (rows, x, y, k, flip) => rows.forEach((r, j) => [...r].forEach((c, i) => { if (c !== '.') R(x + (flip ? 10 - i : i) * k, y + j * k, k, k, c); })); big(SPRITE.robert, 6, 26, 2); big(SPRITE.alin.map((r, i) => (i < 4 ? ['...........', '...........', '...ccccc...', '..ccwwccc..'][i] : r)), 68, 26, 2, true); R(29, 33, 9, 7, 'o'); R(38, 34, 2, 4, 'o'); R(30, 33, 7, 2, 'u'); for (let i = 0; i < 6; i++) for (let x = 0; x < 26; x += 2) R(70 - x, 31 + i * 2 + Math.round(Math.sin(x / 4 + i) * 2), 3, 1, 'u');
    R(4, 4, 38, 5, 'm'); R(8, 4, 34, 5, 'y'); R(54, 4, 38, 5, 'm'); R(54, 4, 26, 5, 'y'); R(27, 11, 42, 11, 'k'); write(g, 'ORTODOX', 34, 14, colour('y'));
  },
  toni(g, R, put) {
    R(0, 0, 96, 72, '#1f5a44'); for (let y = 0; y < 72; y += 8) for (let x = ((y >> 3) % 2) * 8; x < 96; x += 16) R(x, y, 8, 8, '#1b523e'); for (let i = 0; i < 7; i++) for (let q = 0; q < 14; q++) R(47 + Math.round((i - 3) * q * .45), 16 - q, 4, 2, i % 2 ? 'g' : 'l'); R(34, 14, 28, 26, 'k'); R(35, 15, 26, 10, 'l'); R(35, 25, 26, 14, 'o'); for (const x of [38, 50]) { R(x, 18, 8, 8, 'k'); R(x + 1, 19, 6, 6, 'o'); R(x + 2, 22, 3, 3, 'k'); } R(40, 30, 16, 5, 'm'); for (let i = 0; i < 4; i++) R(41 + i * 4, 30, 2, 2, 'o');
    for (const [x, y] of [[14, 30], [22, 42], [34, 52], [62, 52], [74, 42], [82, 30], [8, 56], [88, 58]]) { R(x, y, 4, 9, 'k'); R(x + 1, y + 1, 2, 3, 'l'); R(x + 1, y + 4, 2, 4, 'o'); R(x - 1, y - 1, 2, 3, 'g'); R(x + 3, y - 1, 2, 3, 'g'); } R(38, 56, 6, 10, 'w'); put(SPRITE.toni, 46, 54);
  },
  ana(g, R, put) {
    R(0, 0, 96, 50, '#dbe6d2'); R(0, 34, 96, 16, '#b4cdb0'); R(0, 50, 96, 22, '#8a93a8'); for (let x = 0; x < 96; x += 12) for (let y = 50; y < 72; y += 6) if ((x / 12 + (y - 50) / 6) % 2) R(x, y, 12, 6, '#7d869c');
    R(72, 14, 20, 37, 'u'); R(74, 16, 16, 35, '#3a4668'); put(SPRITE.liliana, 77, 35); R(84, 19, 5, 5, 'o'); R(86, 19, 1, 5, 'r'); R(84, 21, 5, 1, 'r');
    R(2, 45, 44, 2, 'b'); for (const x of [4, 18, 32]) R(x, 47, 1, 4, 'a'); put(SPRITE.bunica, 4, 35); put(SPRITE.worker, 18, 35); put(SPRITE.student, 33, 35); R(15, 38, 15, 9, 'o'); R(22, 38, 1, 9, 'a'); for (let i = 0; i < 3; i++) { R(17, 40 + i * 2, 4, 1, 'a'); R(24, 40 + i * 2, 4, 1, 'a'); }
    R(34, 21, 10, 12, 'k'); R(35, 22, 8, 10, 'r'); write(g, '!', 38, 25, colour('o')); for (let x = 46; x < 55; x += 4) R(x, 39, 2, 1, 'r');
    R(51, 44, 5, 6, 'm'); R(55, 38, 1, 7, 'a'); put(SPRITE.ana, 57, 35); R(52, 20, 19, 9, 'k'); R(53, 21, 17, 7, 'o'); write(g, 'PSST', 54, 22, colour('n')); R(60, 29, 2, 2, 'o');
  },
  garda(g, R, put) {
    R(0, 0, 96, 40, '#a9cfc4'); for (let x = 0; x < 96; x += 10) R(x, 0, 1, 40, '#9cc3b8'); for (let y = 8; y < 40; y += 10) R(0, y, 96, 1, '#9cc3b8'); R(0, 36, 96, 6, '#6f9c92'); put(SPRITE.liliana, 8, 22); put(SPRITE.costin, 77, 22); for (const [x, c, who] of [[22, 'r', 'bunica'], [50, 'b', 'toni']]) { R(x, 18, 2, 20, 'o'); put(SPRITE[who], x + 3, 16); R(x + 1, 25, 23, 7, c); R(x + 1, 25, 23, 2, 'o'); R(x, 32, 25, 3, 'a'); }
    R(0, 42, 96, 30, 'k'); R(1, 43, 46, 28, '#0c1a24'); R(49, 43, 46, 28, '#0c1a24'); R(2, 58, 44, 1, 'l'); R(50, 58, 44, 1, 'l'); for (const x of [10, 34, 62, 80]) { R(x - 2, 56, 1, 3, 'l'); R(x - 1, 50, 1, 9, 'l'); R(x, 46, 1, 12, 'l'); R(x + 1, 50, 1, 14, 'l'); R(x + 2, 58, 1, 5, 'l'); } for (const x of [5, 57]) { R(x, 45, 11, 1, 'o'); R(x, 66, 11, 1, 'o'); R(x, 45, 1, 22, 'o'); R(x + 10, 45, 1, 22, 'o'); }
  },
  pilot(g, R, put) {
    ['#4a6fc4', '#6b90dc', '#9db9e8', '#cfdcf5'].forEach((c, i) => R(0, i * 14, 96, 15, c)); R(76, 6, 10, 10, 'w'); for (const [x, y, w] of [[6, 10, 22], [58, 24, 18]]) { R(x, y, w, 4, 'o'); R(x + 4, y - 3, w - 9, 3, 'o'); } for (let i = 0; i < 8; i++) R(i * 13, 50 - (i * 7) % 12, 10, 20, '#7f9fd8'); R(0, 54, 96, 18, 'g'); R(0, 56, 96, 9, '#59638f'); for (let x = 2; x < 96; x += 14) R(x, 60, 7, 1, 'o'); for (let i = 0; i < 3; i++) { R(66 + i * 9, 49, 7, 5, 'o'); R(72 + i * 9, 48, 3, 3, 'k'); R(67 + i * 9, 54, 1, 2, 'k'); R(71 + i * 9, 54, 1, 2, 'k'); }
    const X = 14, y = 26; R(X, y, 4, 9, 'm'); R(X + 3, y + 3, 4, 6, 'm'); R(X + 2, y + 8, 44, 7, 'o'); R(X + 44, y + 10, 6, 5, 'o'); R(X + 40, y + 9, 5, 3, 'k'); R(X + 2, y + 13, 47, 1, 'y'); for (let i = 0; i < 9; i++) R(X + 8 + i * 3, y + 10, 1, 1, 'n'); for (let i = 0; i < 8; i++) R(X + 16 - i, y + 14 + i, 12, 1, 'a'); R(X + 20, y + 16, 9, 4, '#7d86ad'); R(X + 10, y + 16, 1, 5, 'k'); R(X + 8, y + 20, 4, 4, 'k'); R(X + 38, y + 15, 1, 5, 'k'); R(X + 36, y + 19, 4, 4, 'k'); write(g, 'CRAIOVA', 34, 67, colour('w'));
  },
  secole(g, R, put) { // the same street, old on the left and new on the right
    R(0, 0, 48, 72, '#2a4a2f'); R(48, 0, 48, 72, '#1b2256'); for (const [x, y, c] of [[5, 7, '#8a5238'], [28, 5, '#75572f'], [8, 57, '#8a5238'], [31, 59, '#75572f']]) { R(x + 1, y + 2, 11, 7, 'rgba(8,8,30,.45)'); R(x, y, 11, 7, c); R(x, y + 3, 11, 1, 'rgba(8,8,30,.3)'); } for (const [x, y] of [[19, 9], [22, 60], [2, 20]]) { R(x, y + 1, 6, 6, 'f'); R(x + 1, y, 4, 3, 'g'); }
    for (const [x, y, c] of [[55, 4, '#4a2d4f'], [76, 6, '#33436f'], [53, 56, '#57412f'], [74, 58, '#3e2f5e']]) { R(x + 1, y + 2, 14, 10, 'rgba(8,8,30,.45)'); R(x, y, 14, 10, c); R(x + 2, y + 2, 2, 2, 'w'); R(x + 8, y + 5, 2, 2, 'w'); }
    R(0, 24, 48, 24, '#6b5236'); R(0, 26, 48, 20, '#a98558'); R(48, 24, 48, 24, '#10143a'); R(48, 26, 48, 20, '#59638f'); for (let x = 52; x < 96; x += 8) R(x, 36, 4, 1, 'w'); for (let i = 0; i < 9; i++) R(28 + i * 7, 32, 2, 2, 'y');
    const rows = ['..uuuuuu.........', '.uuuuouuuuu......', 'nuuuooooouuuuuuu.', 'nnuuokkkouunnuuut', 'nuuuooooouuuuuuu.', '.uuuuouuuuu......', '..uuuuuu.........']; put(rows, 8, 36); put(['..kk....kk...', '.ooooooooooo.', 'roonooooonoow', 'ooonooooonooo', 'roonooooonoow', '.ooooooooooo.', '..kk....kk...'], 68, 38);
    R(4, 14, 18, 9, 'k'); write(g, '1475', 5, 16, colour('y')); R(74, 14, 18, 9, 'k'); write(g, '2026', 75, 16, colour('y')); R(47, 0, 2, 72, 'm'); for (let y = 0; y < 72; y += 6) R(46, y, 4, 3, 'y');
  },
  colinde(g, R, put) {
    ['#0e1238', '#161c4c', '#232a63', '#3a3670', '#5c4577'].forEach((c, i) => R(0, i * 11, 96, 11, c)); for (const [x, w, h, c] of [[0, 26, 32, '#54264a'], [28, 32, 28, '#2f3b6e'], [62, 34, 34, '#33505e']]) { R(x, 54 - h, w, h, c); R(x - 1, 51 - h, w + 2, 3, 'o'); for (let i = 4; i < w - 6; i += 10) { R(x + i, 60 - h, 6, 9, 'k'); R(x + i + 1, 61 - h, 4, 7, '#ffd98a'); } }
    for (let x = 0; x < 96; x += 6) R(x, 11 + Math.round(Math.sin(x / 96 * Math.PI) * 6), 2, 2, 'yrls'[(x / 6) % 4]); R(0, 54, 96, 18, '#dce3f4'); R(0, 54, 96, 1, 'o'); R(0, 61, 96, 5, '#59638f'); for (let x = 3; x < 96; x += 16) R(x, 63, 8, 1, 'a');
    put(SPRITE.carolerGirl, 1, 42); put(SPRITE.bear, 11, 42); put(SPRITE.caroler, 25, 43); R(38, 31, 1, 20, 'u'); R(35, 26, 7, 7, 'y'); for (let i = 0; i < 6; i++) R(38 + Math.cos(i * Math.PI / 3) * 7 - 1, 29 + Math.sin(i * Math.PI / 3) * 7 - 1, 3, 3, i % 2 ? 'r' : 'y'); R(37, 28, 3, 3, 'o');
    put(SPRITE.dino, 58, 29); R(63, 46, 3, 4, 'g'); R(61, 49, 3, 2, 'g'); R(70, 46, 3, 5, 'f'); R(71, 50, 5, 2, 'f'); R(73, 43, 8, 7, 'k'); R(74, 44, 6, 6, 'p'); R(76, 37, 1, 7, 'o'); R(75, 35, 1, 3, 'g'); R(77, 34, 1, 4, 'l'); for (const [x, y] of [[50, 36], [46, 24]]) { R(x - 2, y - 1, 5, 3, 'y'); R(x - 1, y - 2, 3, 5, 'y'); R(x, y, 1, 1, 'k'); } for (let i = 0; i < 18; i++) R((i * 37) % 96, (i * 23) % 54, 1, 1, 'o');
  },
  polo(g, R) {
    ['#5d6ea6', '#8f86ad', '#c99a9c', '#eab07a', '#f8d083'].forEach((c, i) => R(0, i * 5, 96, 5, c)); R(66, 13, 11, 7, '#ffe9b0'); R(68, 11, 7, 11, '#ffe9b0'); for (let x = 0; x < 96; x += 3) R(x, 21 - Math.round(Math.sin(x / 15) * 3), 3, 12, '#6d7399');
    R(0, 20, 34, 13, '#ddd1b4'); R(0, 19, 34, 4, '#fbf5e4'); for (let x = 0; x < 34; x += 8) R(x, 19, 1, 14, '#b9ab8c'); for (let r = 0; r < 2; r++) for (let x = 0; x < 6; x++) R(62 + x * 5.5, 22 + r * 5, 4, 4, ['r', 'y', 'b', 'v', '#e8762c'][(x * 3 + r) % 5]); R(0, 31, 96, 41, '#a98a68'); R(0, 29, 96, 2, 'o'); R(0, 33, 96, 1, 'o'); for (let x = 6; x < 96; x += 18) R(x, 28, 2, 9, 'o');
    R(68, 54, 24, 2, 'rgba(30,18,20,.32)'); drawHorse(R, horse('morita', 'r', 1, 0), 72, 55, true); R(18, 68, 28, 3, 'rgba(30,18,20,.32)'); drawHorse(R, horse('colonel', 'r', 3, 3), 32, 70); R(52, 65, 5, 3, 'o'); R(53, 64, 3, 5, 'o');
  },
  gropi(g, R, put) {
    R(0, 0, 96, 72, '#59638f'); R(0, 0, 13, 72, 'g'); R(83, 0, 13, 72, 'm'); for (let y = 2; y < 72; y += 6) R(83, y, 13, 1, 'k'); for (let y = 4; y < 72; y += 9) for (const x of [2, 6, 10]) { R(x, y, 1, 4, 'l'); R(x, y + 4, 1, 2, 'o'); } R(13, 0, 3, 72, '#d9ccba'); R(80, 0, 3, 72, '#d9ccba');
    for (let y = -3; y < 72; y += 15) { R(47, y, 2, 9, 'o'); R(31, y + 4, 1, 6, 'a'); R(64, y + 4, 1, 6, 'a'); } write(g, 'REPARAT 2026', 25, 5, colour('o'));
    for (const [x, y, w, h] of [[19, 17, 17, 10], [54, 22, 14, 9], [20, 51, 13, 9], [62, 47, 15, 11]]) { R(x + 1, y - 1, w - 2, h + 2, '#98a0c2'); R(x - 1, y + 2, w + 2, h - 4, '#98a0c2'); R(x + 2, y, w - 4, h, '#1c2246'); R(x, y + 2, w, h - 4, '#1c2246'); R(x + 4, y + h / 2, w - 8, 3, 'b'); R(x + 5, y + h / 2 + 1, 3, 1, 's'); } R(33, 9 + 5, 1, 9, 'u'); R(30, 13, 6, 4, 'l');
    const c = ['..yyyyyyyyyy..', '.ywyyyyyyyywy.', 'kyyyyyyyyyyyyk', 'kyyyyyyyyyyyyk', '.yyyyyyyyyyyy.', '.ynnnnnnnnnny.', '.ynssnnnnnnny.', '.yyyyyyyyyyyy.', '.nywwwwwwwwyn.', '.nywyyyyyyyyn.', '.nywooooooyyn.', '.yywpppppyyyy.', '.nyypppppyyyn.', '.yynnnnnnnnyy.', 'kyyyyyyyyyyyyk', 'kyyyyyyyyyyyyk', '.yryyyyyyyyry.', '..aaaaaaaaaa..']; R(43, 39, 14, 18, 'rgba(8,10,40,.35)'); put(c, 41, 36);
  },
  bugs(g, R, put) {
    R(0, 0, 96, 72, 'n'); for (let y = 0; y < 72; y += 8) for (let x = ((y >> 3) % 2) * 8; x < 96; x += 16) R(x, y, 8, 8, '#181f55');
    for (let i = 0; i < 6; i++) { const x = 16 + (i % 3) * 32, y = 25 + (i > 2 ? 33 : 0), b = i === 1 || i === 3 || i === 5; if (b) { const c = i === 5 ? 'y' : 'r'; R(x - 8, y - 14, 16, 14, c); R(x - 6, y - 15, 12, 1, c); R(x - 1, y - 9, 2, 9, 'k'); for (const k of [-6, 2]) { R(x + k, y - 12, 4, 3, 'o'); R(x + k + 2, y - 11, 2, 2, 'k'); } R(x - 5, y - 18, 1, 3, 'a'); R(x + 4, y - 18, 1, 3, 'a'); } if (i === 4) put(SPRITE.catSit, x - 5, y - SPRITE.catSit.length); R(x - 14, y, 28, 11, 'k'); R(x - 13, y + 1, 26, 9, 'a'); R(x - 11, y + 3, 12, 2, 'k'); R(x - 11, y + 6, 12, 2, 'k'); R(x + 4, y + 3, 3, 3, b ? 'r' : 'g'); R(x + 9, y + 3, 3, 3, 'l'); }
  },
  cobilita(g, R, put) {
    R(0, 0, 96, 72, 's'); for (let i = 0; i < 96; i++) { const h = 24 + Math.sin(i / 14) * 6; R(i, 60 - h, 1, h, 'g'); } R(0, 0, 96, 8, 'f'); for (let i = 0; i < 96; i += 8) R(i, 8, 8, 2 + (i * 7) % 7, 'f'); R(0, 60, 96, 12, 'u'); R(0, 60, 96, 2, 'l');
    put(SPRITE.leek, 20, 18); put(SPRITE.leek, 70, 26); R(47, 20, 9, 5, 'y'); R(48, 19, 7, 7, 'y'); R(52, 16, 3, 2, 'g'); put(SPRITE.worker, 43, 44); R(22, 49, 53, 2, 'u'); R(34, 48, 29, 1, '#8a5238'); for (const b of [27, 69]) { R(b - 6, 51, 1, 3, 'k'); R(b + 6, 51, 1, 3, 'k'); R(b - 6, 52, 13, 3, b < 40 ? 'l' : 'y'); R(b - 8, 54, 17, 7, '#c99a5b'); R(b - 8, 54, 17, 1, 'w'); for (let i = -6; i < 8; i += 3) R(b + i, 56, 1, 4, 'u'); }
  },
  perechi(g, R, put) {
    R(0, 0, 96, 72, 'v'); for (let y = 0; y < 72; y += 8) for (let x = ((y >> 3) % 2) * 8; x < 96; x += 16) R(x, y, 8, 8, '#642f78');
    [['leek', 'f'], 0, ['catSit', 'd'], 0, ['leek', 'f'], ['robert', 'i']].forEach((f, i) => { const x = 5 + (i % 3) * 30, y = 6 + (i > 2 ? 32 : 0); R(x, y, 26, 28, 'k'); R(x + 1, y + 1, 24, 26, f ? f[1] : 'm'); if (f) { portrait(g, f[0], x, y + 1, 26); if (f[0] === 'leek') { R(x + 1, y + 1, 24, 1, 'y'); R(x + 1, y + 26, 24, 1, 'y'); R(x + 1, y + 1, 1, 26, 'y'); R(x + 24, y + 1, 1, 26, 'y'); } } else { R(x + 3, y + 3, 20, 1, 'y'); R(x + 3, y + 24, 20, 1, 'y'); for (let d = 0; d < 6; d++) { R(x + 13 - d, y + 8 + d, d * 2 + 1, 1, 'y'); R(x + 13 - d, y + 19 - d, d * 2 + 1, 1, 'y'); } R(x + 11, y + 12, 5, 4, 'i'); } });
  },
  prazul(g, R, put) {
    R(0, 0, 96, 72, 'f'); for (let y = 0; y < 72; y += 8) for (let x = (y / 8 % 2) * 8; x < 96; x += 16) R(x, y, 8, 8, '#1a4f3c');
    const path = [[8, 52], [16, 52], [24, 52], [32, 52], [32, 44], [32, 36], [40, 36], [48, 36], [56, 36], [56, 28], [56, 20], [64, 20]];
    path.forEach(([x, y], i) => { const k = path.length - 1 - i; R(x, y, 8, 8, k < 3 ? 'o' : k < 6 ? 'l' : 'g'); R(x + 1, y + 1, 6, 2, k < 3 ? 'w' : k < 6 ? 'w' : 'l'); });
    R(3, 50, 5, 3, 'g'); R(3, 55, 5, 3, 'g'); R(0, 53, 8, 2, 'l'); R(69, 22, 1, 2, 'k'); R(69, 25, 1, 2, 'k'); for (const y of [19, 23, 27]) R(72, y, 3, 1, 'w');
    for (const [x, y, c] of [[80, 20, 'r'], [72, 52, 'y'], [16, 16, 'r']]) { R(x + 1, y + 1, 6, 5, c); R(x + 3, y, 2, 7, 'k'); R(x, y + 2, 8, 1, 'k'); R(x + 2, y + 2, 1, 1, 'o'); R(x + 5, y + 4, 1, 1, 'o'); }
    R(40, 56, 8, 8, 'u'); R(41, 57, 6, 6, '#8a5238'); R(41, 60, 6, 1, 'u');
  },
  podul(g, R, put) {
    R(0, 0, 96, 72, 'n'); R(0, 18, 96, 54, 'v'); R(0, 34, 96, 38, 'd'); R(0, 48, 96, 10, 'r'); for (let x = 0; x < 96; x++) { const k = x % 12, d = k < 6 ? k : 12 - k; R(x, 18 - d, 1, 6, 'v'); R(x, 34 - d, 1, 6, 'd'); R(x, 48 - d, 1, 6, 'r'); }
    R(0, 60, 96, 12, 'b'); for (let i = 0; i < 14; i++) R((i * 29) % 92, 61 + (i * 7) % 10, 7, 1, 's');
    for (let x = 0; x < 96; x++) { const f = x / 96, y = Math.round(14 + 100 * f * (1 - f)); R(x, y, 1, 2, 'k'); if (x % 8 === 0) R(x, y, 1, 54 - y, 'k'); } R(0, 54, 96, 3, 'u'); for (let x = 0; x < 96; x += 4) R(x, 54, 1, 3, '#8a5238');
    put(SPRITE.dev.a, 40, 38); for (let i = 0; i < 4; i++) { const x = 40 + i * 2; R(x, 31 - i * 7, 14, 6, 'k'); R(x + 1, 32 - i * 7, 12, 4, 'a'); R(x + 2, 33 - i * 7, 2, 1, 'g'); R(x + 5, 33 - i * 7, 2, 1, i % 2 ? 'r' : 'g'); R(x + 9, 34 - i * 7, 3, 1, 'k'); }
    for (const [x, y] of [[8, 24], [70, 30], [16, 40]]) { R(x, y, 12, 1, 'o'); R(x + 11, y - 2, 1, 2, 'o'); R(x + 9, y - 2, 2, 1, 'o'); }
  },
  tramvaiul(g, R, put) {
    R(0, 0, 96, 72, '#59638f'); R(0, 0, 96, 12, 't'); R(0, 60, 96, 12, 't'); for (let x = 0; x < 96; x += 10) { R(x, 5, 5, 1, 'a'); R(x + 5, 66, 5, 1, 'a'); }
    for (const y of [13, 29, 45]) { for (let x = 0; x < 96; x += 6) R(x, y, 2, 14, 'u'); R(0, y + 3, 96, 1, 'a'); R(0, y + 10, 96, 1, 'a'); }
    parked(R, 58, 30, 'y'); parked(R, 70, 46, 'g'); R(0, 31, 44, 10, 'm'); R(0, 35, 44, 2, 'o'); R(38, 32, 5, 8, 's'); R(43, 32, 1, 2, 'y'); R(43, 38, 1, 2, 'y'); R(10, 33, 12, 6, 'a'); R(15, 30, 2, 12, 'k');
    write(g, 'DING', 48, 21, colour('w')); put(SPRITE.bunica, 60, -4); put(SPRITE.gamer, 73, -4);
  },
  facui(g, R) {
    R(0, 0, 96, 72, 'm'); for (let x = 0; x < 96; x += 3) R(x, 0, 1, 72, '#c4405a');
    [['AM REPARAT', 8, 8, 'o'], ['AM FĂCUT', 48, 22, 'w'], ['AM ȘTERS', 12, 36, 'o']].forEach(([s, x, y, c]) => { R(x - 3, y - 4, width(s) + 6, 13, 'k'); write(g, s, x, y, colour(c)); });
    R(0, 52, 96, 20, 'k'); R(0, 50, 96, 2, 'y'); write(g, '>FĂCUI', 6, 58, colour('y'), 2); R(58, 57, 6, 12, 'o');
  },
  monolitul(g, R) {
    R(0, 0, 96, 72, 'n'); [['AUTH', 'SOAP', 'XML', 'PHP', 'CRON'], ['PDF', '', '', 'TEMP', 'JAR'], ['OLD', '', '', 'FTP', 'PERL'], ['JAR', 'SMS', 'BASH', '', '']].forEach((r, j) => r.forEach((t, i) => { if (!t) return; const c = t === 'JAR' ? '#e8762c' : t === 'CRON' ? 'g' : t === 'OLD' ? 'a' : 'myrs'[j]; R(3 + i * 18, 4 + j * 9, 17, 8, c); R(3 + i * 18, 11 + j * 9, 17, 1, 'k'); write(g, t, 3 + i * 18 + Math.round((17 - width(t)) / 2), 5 + j * 9, colour(t === 'CRON' || c === 'm' || c === 'r' ? 'o' : 'k')); }));
    R(20, 12, 37, 19, 'k'); R(21, 13, 35, 17, '#59638f'); for (const x of [26, 42]) { R(x - 1, 15, 9, 8, 'k'); R(x, 17, 7, 5, 'r'); R(x + 3, 18, 3, 3, 'k'); } R(32, 25, 13, 2, 'k'); for (let i = 0; i < 3; i++) R(33 + i * 4, 25 + i % 2, 2, 1, 'o'); [['o', 0], ['y', 1], ['#e8762c', 2], ['r', 3], ['m', 4]].forEach(([c, i]) => R(68 - i * 4, 40 + i * 4, 5 - (i >> 1), 5 - (i >> 1), c)); for (const [x, y] of [[74, 36], [80, 41], [66, 33]]) R(x, y, 2, 2, 'y'); R(28, 62, 34, 4, 'u'); R(28, 62, 4, 4, 'r'); R(58, 62, 4, 4, 'r');
  },
  rush(g, R, put) {
    R(0, 0, 96, 72, '#8a5238'); R(0, 0, 96, 10, 'i'); write(g, 'HARVEST', 4, 3, colour('w')); for (let i = 0; i < 3; i++) { R(68 + i * 9, 3, 5, 5, 'o'); R(73 + i * 9, 4, 1, 3, 'o'); }
    [15, 34, 53].forEach((y, i) => { put(SPRITE[['student', 'bunica', 'gamer'][i]], [22, 8, 30][i], y - 3); R(0, y + 12, 78, 5, 'u'); R(0, y + 11, 78, 2, 'y'); R(86, y + 1, 9, 12, 'a'); R(87, y + 3, 7, 3, 'k'); R([46, 52, 58][i], y + 6, 6, 5, 'o'); R([52, 58, 64][i], y + 7, 1, 3, 'o'); }); put(SPRITE.robert, 76, 30, true);
  },
  blocul(g, R) {
    R(0, 0, 96, 72, 's'); for (let i = 0; i < 5; i++) { R(i * 21, 40 - (i * 13) % 17, 17, 40, '#86a5e2'); } R(0, 66, 96, 6, 'g'); [[26, 44, 't'], [28, 44, 'y'], [28, 40, 's'], [31, 37, 'p'], [31, 34, 'l']].forEach(([x, w, c], i) => { const y = 55 - i * 11; R(x, y, w, 11, c === 's' ? 'b' : c); R(x, y + 10, w, 1, 'k'); for (let k = x + 3; k + 8 < x + w; k += 11) { R(k, y + 2, 7, 6, 'o'); R(k + 1, y + 3, 5, 4, (k + i) % 3 ? 'w' : 'n'); } }); R(48, 0, 1, 2, 'k'); R(38, 1, 32, 9, 'r'); R(38, 9, 32, 1, 'k'); for (let k = 41; k < 66; k += 11) { R(k, 3, 7, 5, 'o'); R(k + 1, 4, 5, 3, 'w'); }
  },
  pisica(g, R, put) {
    R(0, 0, 96, 72, '#59638f'); R(0, 0, 96, 12, 't'); R(0, 60, 96, 12, 't'); for (let x = 0; x < 96; x += 14) { R(x, 27, 7, 1, 'o'); R(x, 44, 7, 1, 'o'); } R(42, 4, 12, 5, 'm'); R(44, 3, 8, 2, 'u'); R(45, 2, 2, 1, 'p'); R(49, 2, 2, 1, 'p'); parked(R, 6, 15, 'y'); parked(R, 62, 15, 'g'); parked(R, 34, 47, 'r'); parked(R, 74, 47, 'b'); put(SPRITE.cat, 40, 31, true); write(g, 'MIAU', 56, 31, colour('w'));
  },
  harvest(g, R, put) {
    R(0, 0, 96, 60, 's'); for (let y = 0; y < 48; y += 6) R(0, y, 96, 1, '#8aa9df'); R(0, 48, 96, 12, 't'); for (let x = 0; x < 96; x += 10) R(x, 53, 5, 1, 'a');
    R(8, 12, 80, 36, 'k'); R(9, 13, 78, 34, 'w'); R(48, 13, 1, 34, 'k'); for (let i = 0; i < 96; i += 6) { R(i, 0, 6, 9, (i / 6) % 2 ? 'o' : 'i'); R(i + 1, 9, 4, 2, (i / 6) % 2 ? 'o' : 'i'); }
    write(g, 'HARVEST', 14, 16, colour('m')); write(g, 'COFFEE', 54, 16, colour('m'));
    // an old radio on the shelf, the machine, and Robert
    R(12, 25, 32, 1, 'u'); R(14, 26 - 9, 0, 0, 'u'); R(52, 34, 34, 14, 'u'); R(52, 33, 34, 2, '#8a5238'); R(68, 24, 14, 9, 'a'); R(69, 25, 12, 3, 'k'); R(71, 28, 2, 2, 'k'); R(77, 28, 2, 2, 'k'); R(71, 31, 3, 2, 'o'); put(SPRITE.robert, 54, 23); R(52, 35, 14, 13, 'u'); R(52, 33, 16, 2, '#8a5238');
    R(14, 26, 0, 0, 'k'); R(30, 40, 14, 2, 'u'); R(36, 42, 2, 12, 'k'); R(33, 34, 8, 5, 'n'); R(34, 35, 6, 3, 'l'); R(31, 39, 11, 1, 'a'); put(SPRITE.dev.idle, 16, 38); R(42, 37, 3, 3, 'o'); for (let i = 0; i < 3; i++) R(43 + (i % 2), 35 - i * 2, 1, 1, 'o');
  },
};
for (const c of document.querySelectorAll('[data-poster]')) {
  const g = c.getContext('2d'), k = 4, w = c.width, h = c.height, small = document.createElement('canvas'); small.width = w; small.height = h;
  const s = small.getContext('2d');
  POSTER[c.dataset.poster]?.(s, (x, y, a, b, col) => { s.fillStyle = colour(col); s.fillRect(x, y, a, b); }, (rows, x, y, f) => s.drawImage(sprite(rows, f), x, y));
  c.width = w * k; c.height = h * k; g.imageSmoothingEnabled = false; g.drawImage(small, 0, 0, w * k, h * k);
  g.fillStyle = 'rgba(8,10,40,.2)'; for (let y = 1; y <= h; y++) g.fillRect(0, y * k - 1, w * k, 1); g.fillStyle = 'rgba(8,10,40,.1)'; for (let x = 1; x <= w; x++) g.fillRect(x * k - 1, 0, 1, h * k);
}
