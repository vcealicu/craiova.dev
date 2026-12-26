// Draws the small images the stylesheet uses and the carpet that curl gets. Nothing to install.
//   node tools/art.mjs
import { writeFileSync } from 'node:fs';
import { Cloth, MOTIF, carpet, colour } from '../public/js/kilim.js';
import { mark } from '../public/js/mark.js';
import { clothPNG, png } from './png.mjs';
const out = (f, b) => writeFileSync(new URL('../public/' + f, import.meta.url), b);

// a triangle wave, white on nothing, used as a mask between two colours
{ const w = 8, h = 4, d = new Uint8Array(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (h - y <= (x < 4 ? x + 1 : 8 - x)) d.set([255, 255, 255, 255], (y * w + x) * 4); const k = 6, D = new Uint8Array(w * h * k * k * 4); for (let y = 0; y < h * k; y++) for (let x = 0; x < w * k; x++) D.set(d.subarray((((y / k) | 0) * w + ((x / k) | 0)) * 4, (((y / k) | 0) * w + ((x / k) | 0)) * 4 + 4), (y * w * k + x) * 4); out('img/teeth.png', png(w * k, h * k, D)); }
{ const c = new Cloth(9, 18, 'm'); c.rect(0, 0, 1, 18, 'y'); c.rect(8, 0, 1, 18, 'y'); c.motif(MOTIF.cross, 2, 2, { 1: 'y', 2: 'o', 3: 'n' }); c.motif(MOTIF.cross, 2, 11, { 1: 's', 2: 'n', 3: 'y' }); out('img/edge.png', clothPNG(c, 8, colour)); }
{ const c = new Cloth(14, 7, 'n'); c.rect(0, 0, 14, 1, 'y'); c.rect(0, 6, 14, 1, 'y'); c.motif(MOTIF.cross, 1, 1, { 1: 'r', 2: 'y', 3: 'o' }); c.motif(['.l.', 'lol', '.l.'], 9, 2); out('img/band.png', clothPNG(c, 8, colour)); }
{ const c = new Cloth(6, 6, '-'); for (let y = 0; y < 6; y++) { c.set(1, y, y < 2 ? 'o' : 'a'); c.set(4, y, y < 2 ? 'o' : 'a'); } c.rect(0, 0, 6, 1, 'o'); c.set(0, 2, 'o'); c.set(2, 2, 'o'); c.set(3, 2, 'o'); c.set(5, 2, 'o'); c.set(2, 5, 'a'); c.set(5, 5, 'a'); out('img/fringe.png', clothPNG(c, 8, colour)); }
{ const c = new Cloth(6, 6, 'm'); c.rect(5, 0, 1, 6, 'y'); [[2, 1], [1, 2], [2, 2], [3, 2], [2, 3]].forEach(([x, y]) => c.set(x, y, 'w')); c.set(2, 5, 's'); out('img/selvedge.png', clothPNG(c, 1, colour, false)); }

// the logo, as a tile for icons and on nothing for the page header
const svg = (c) => { let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${c.w} ${c.h}" shape-rendering="crispEdges">`; const by = {}; for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w;) { const k = c.get(x, y); let n = 1; while (x + n < c.w && c.get(x + n, y) === k) n++; if (k !== '-') (by[k] ||= []).push(`M${x} ${y}h${n}v1h-${n}z`); x += n; } for (const [k, d] of Object.entries(by)) s += `<path fill="${colour(k)}" d="${d.join('')}"/>`; return s + '</svg>\n'; };
out('img/icon.svg', svg(mark(1))); out('img/mark.svg', svg(mark(0, '-')));
out('img/icon-180.png', clothPNG(square(180, 8), 1, colour, false)); out('img/icon-192.png', clothPNG(square(192, 8), 1, colour, false)); out('img/icon-512.png', clothPNG(square(512, 21), 1, colour, false));
{ const p = clothPNG(square(32, 1), 1, colour, false), q = clothPNG(square(48, 2), 1, colour, false), h = Buffer.alloc(6 + 32); h.writeUInt16LE(1, 2); h.writeUInt16LE(2, 4); [[32, p, 38], [48, q, 38 + p.length]].forEach(([n, d, at], i) => { const o = 6 + i * 16; h.set([n, n, 0, 0, 1, 0, 32, 0], o); h.writeUInt32LE(d.length, o + 8); h.writeUInt32LE(at, o + 12); }); out('favicon.ico', Buffer.concat([h, p, q])); }
// n pixels a side with the mark in the middle, k pixels to a stitch
function square(n, k) { const m = mark(0, 'n'), c = new Cloth(n, n, 'n'), o = (n - 17 * k) >> 1; for (let y = 0; y < 17 * k; y++) for (let x = 0; x < 17 * k; x++) c.set(x + o, y + o, m.get((x / k) | 0, (y / k) | 0)); return c; }

// curl's carpet. Two stitches to a character, the top one as ink and the bottom one as paper.
{
  const c = carpet('craiova', 61, 89), t = new Cloth(c.h, c.w); for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) t.set(y, x, c.get(x, y)); // lying on its side to fit 80 columns
  const pick = new Cloth(74, 28); for (let y = 0; y < 28; y++) for (let x = 0; x < 74; x++) pick.set(x, y, t.get(x < 37 ? x : x + 15, y < 14 ? y : y + 33));
  const rgb = (k) => [1, 3, 5].map((i) => parseInt(colour(k).slice(i, i + 2), 16)).join(';');
  let s = '\n'; for (let y = 0; y < pick.h; y += 2) { s += '  '; let f = '', b = ''; for (let x = 0; x < pick.w; x++) { const F = rgb(pick.get(x, y)), B = rgb(pick.get(x, y + 1)); if (F !== f) s += `\x1b[38;2;${F}m`; if (B !== b) s += `\x1b[48;2;${B}m`; f = F; b = B; s += '▀'; } s += '\x1b[0m\n'; }
  writeFileSync(new URL('./carpet.ans', import.meta.url), s);
}
console.log('art done');
