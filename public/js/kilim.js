// Oltenian carpets are drawn on a grid, so they are pixel art with better materials.
// Everything here is deterministic: the same words always weave the same carpet.

export const THREAD = {
  night: '#141a4a', indigo: '#24317f', blue: '#4a6fc4', sky: '#9db9e8',
  madder: '#b3203c', red: '#d63a4c', rose: '#ee9ca9', mustard: '#f0b32e',
  straw: '#f8d982', leek: '#3f8f57', sprout: '#8cc36a', pine: '#1f5a44',
  wool: '#f1f2f7', ash: '#aeb4cc', brown: '#6b3a2e', ink: '#0f1436',
  skin: '#eab891', stone: '#c9b9a6', plum: '#5b2a6e', dusk: '#8d3b78',
};
// one letter per thread, for the hand-drawn motifs
const KEY = { n: 'night', i: 'indigo', b: 'blue', s: 'sky', m: 'madder', r: 'red', p: 'rose', y: 'mustard', w: 'straw', g: 'leek', l: 'sprout', f: 'pine', o: 'wool', a: 'ash', k: 'ink', u: 'brown', c: 'skin', t: 'stone', v: 'plum', d: 'dusk' };
export const colour = (c) => THREAD[KEY[c] || c] || c;

export function rng(seed) {
  let h = 1779033703 ^ seed.length;
  for (const ch of seed) { h = Math.imul(h ^ ch.codePointAt(0), 3432918353); h = (h << 13) | (h >>> 19); }
  return () => {
    h |= 0; h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Cloth {
  constructor(w, h, fill = 'n') { this.w = w; this.h = h; this.px = new Array(w * h).fill(fill); }
  set(x, y, c) { x |= 0; y |= 0; if (c && x >= 0 && y >= 0 && x < this.w && y < this.h) this.px[y * this.w + x] = c; }
  get(x, y) { return this.px[y * this.w + x]; }
  rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); }
  // map maps letters in the drawing to threads: 1 and 2 and 3 are the usual roles
  motif(rows, x, y, map = {}, flip = false) {
    rows.forEach((row, j) => [...row].forEach((ch, i) => {
      if (ch === '.' || ch === ' ') return;
      this.set(x + (flip ? row.length - 1 - i : i), y + j, map[ch] || ch);
    }));
  }
  centred(rows, cx, cy, map, flip) { this.motif(rows, Math.round(cx - rows[0].length / 2), Math.round(cy - rows.length / 2), map, flip); }
}

const half = (rows) => rows.map((r) => r + [...r].slice(0, -1).reverse().join(''));

export const MOTIF = {
  bird: [
    '.......11..',
    '......1121.',
    '......11133',
    '1.....111..',
    '11..11111..',
    '.112221111.',
    '..11222111.',
    '...111111..',
    '....111....',
    '.....3.....',
    '....33.....',
  ],
  rooster: [
    '........3.3..',
    '.........333.',
    '1.1......111.',
    '11.1....11213',
    '111.1...1111.',
    '.111.1.1111..',
    '..111111111..',
    '..11222211...',
    '...1222111...',
    '....11111....',
    '......1......',
    '.....33......',
  ],
  tulip: half(['1...', '11.1', '1111', '1221', '1122', '.112', '..11', '...4', '.4.4', '.444', '..44', '...4']),
  carnation: half(['..1.1', '.1111', '11212', '.1122', '11222', '.1121', '..111', '....4', '.4..4', '.44.4', '..444', '....4']),
  star: half(['...1', '1..1', '.111', '.122', '1123'].concat()).concat(half(['.122', '.111', '1..1', '...1'])),
  hooks: half(['111..', '1....', '1.1.2', '1112.', '..222']).concat(half(['1112.', '1.1.2', '1....', '111..'])),
  cross: ['..1..', '.121.', '12321', '.121.', '..1..'],
  tree: half([
    '.......4', '......14', '.....114', '......44', '...1..4.', '..114.4.', '...1444.', '......44', '.1....4.', '114...4.',
    '.14444..', '.....444', '......4.', '...4..4.', '....444.', '.......4', '.......4', '.....333', '....3333',
  ].map((r) => r.slice(0, 7) + '4')),
  leek: ['4..5..4', '.4.5.4.', '45.5.54', '.45554.', '..454..', '..454..', '...5...', '...o...', '...o...', '...o...', '..ooo..', '..o.o..'],
  person: half(['..11', '.1oo', '.1oo', '...o', '.222', '2222', '2.22', '2.22', '..33', '..33', '..3.', '.11.'].map((r) => r)),
  cat: ['1...1.....1', '11111......1', '1k1k1......1', '11p11.....11', '.111111111.', '..11111111.', '..11111111.', '..1.1..1.1.', '..1.1..1.1.'].map((r) => r.padEnd(12, '.')),
};

const FIELDS = [
  { field: 'n', a: 'y', b: 'r', c: 'o', d: 'l', border: 'm', border2: 'y' },
  { field: 'm', a: 'y', b: 'i', c: 'o', d: 'l', border: 'n', border2: 'p' },
  { field: 'i', a: 'r', b: 'y', c: 'o', d: 'l', border: 'y', border2: 'm' },
  { field: 'y', a: 'm', b: 'i', c: 'o', d: 'g', border: 'i', border2: 'r' },
  { field: 'f', a: 'y', b: 'r', c: 'o', d: 'l', border: 'm', border2: 'w' },
  { field: 'o', a: 'm', b: 'i', c: 'y', d: 'g', border: 'i', border2: 'y' },
  { field: 'r', a: 'o', b: 'n', c: 'y', d: 'f', border: 'n', border2: 'y' },
];
const GOLD = { field: 'y', a: 'u', b: 'm', c: 'w', d: 'u', border: 'u', border2: 'w' };

// A small medallion, used as the mark of a skill, a cookbook or a listing.
export function glyph(seed, n = 15) {
  const r = rng('glyph:' + seed), t = FIELDS[Math.floor(r() * FIELDS.length)];
  const c = new Cloth(n, n, t.field), m = (n - 1) / 2;
  const seq = [t.c, t.a, t.b, t.field, t.d, t.a, t.field, t.b];
  const shift = Math.floor(r() * 4), kind = Math.floor(r() * 4), bits = Math.floor(r() * 65536);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = Math.abs(x - m), dy = Math.abs(y - m), hi = Math.max(dx, dy), lo = Math.min(dx, dy);
    let d = [dx + dy, hi + (lo >> 1), dx + dy - (lo > 2 ? 2 : 0), Math.abs(dx - dy) + (hi >> 1)][kind];
    if (((bits >> ((lo * 5 + hi) % 16)) & 1) && lo > 0) d += 1;
    if (d <= m + 1) c.set(x, y, seq[(d + (d ? shift : 0)) % seq.length]);
  }
  for (let i = 0; i < n; i++) for (const [x, y] of [[i, 0], [i, n - 1], [0, i], [n - 1, i]]) c.set(x, y, i % 2 ? t.border : t.border2);
  return c;
}

function teeth(c, x, y, len, vertical, a, b, depth = 3, inward = 1) {
  for (let i = 0; i < len; i++) for (let d = 0; d < depth; d++) {
    const p = i % (depth * 2), on = d < (p < depth ? p + 1 : depth * 2 - p);
    const o = inward > 0 ? d : -d;
    vertical ? c.set(x + o, y + i, on ? a : b) : c.set(x + i, y + o, on ? a : b);
  }
}

// A whole carpet from some words.
export function carpet(seed, w = 61, h = 89, gold = false) {
  const r = rng('scoarta:' + seed.trim().toLowerCase()), t = gold ? GOLD : FIELDS[Math.floor(r() * FIELDS.length)];
  const pick = (list) => list[Math.floor(r() * list.length)];
  const c = new Cloth(w, h, t.border), cx = (w - 1) / 2, cy = (h - 1) / 2;
  teeth(c, 0, 0, w, false, t.border2, t.border, 3, 1); teeth(c, 0, h - 1, w, false, t.border2, t.border, 3, -1);
  teeth(c, 0, 0, h, true, t.border2, t.border, 3, 1); teeth(c, w - 1, 0, h, true, t.border2, t.border, 3, -1);
  // the main border, a run of small motifs that meets itself in the corners
  const small = pick([MOTIF.cross, ['.1.', '121', '.1.'], ['1..1', '.22.', '.22.', '1..1'], ['11.', '121', '.11']]);
  const run = (len, place) => { const n = Math.max(2, Math.round(len / 7)); for (let i = 0; i <= n; i++) place(6 + Math.round((len * i) / n), i % 2); };
  const roles = [{ 1: t.a === t.border ? t.c : t.a, 2: t.c, 3: t.b }, { 1: t.c, 2: t.border2, 3: t.a }];
  run(w - 13, (p, k) => { c.centred(small, p + .5, 6.5, roles[k]); c.centred(small, p + .5, h - 6.5, roles[k]); });
  run(h - 13, (p, k) => { c.centred(small, 6.5, p + .5, roles[k]); c.centred(small, w - 6.5, p + .5, roles[k]); });
  const b = 11;
  c.rect(b - 1, b - 1, w - 2 * b + 2, h - 2 * b + 2, t.border2); c.rect(b, b, w - 2 * b, h - 2 * b, t.field);
  for (let i = 0; i < w - 2 * b; i += 2) { c.set(b + i, b, t.a); c.set(b + i, h - 1 - b, t.a); }
  for (let i = 0; i < h - 2 * b; i += 2) { c.set(b, b + i, t.a); c.set(w - 1 - b, b + i, t.a); }
  // medallions down the middle
  const n = pick([1, 2, 3, 3]), R = n === 1 ? 17 : n === 2 ? 14 : 11, seq = [t.c, t.b, t.a, t.field, t.d, t.b, t.a];
  const kind = Math.floor(r() * 3), bits = Math.floor(r() * 65536), gap = (h - 2 * b) / n;
  for (let k = 0; k < n; k++) {
    const my = Math.round(b + gap * (k + .5)), off = n === 3 && k === 1 ? 2 : 0;
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
      const dx = Math.abs(x), dy = Math.abs(y), lo = Math.min(dx, dy), hi = Math.max(dx, dy);
      const outline = dx + dy; if (outline > R) continue;
      let d = kind === 0 ? outline : kind === 1 ? hi + (lo >> 1) : outline - ((lo * hi) % 3 === 1 ? 1 : 0);
      if (outline > 5 && outline < R - 2 && (bits >> ((lo * 7 + hi) % 16)) & 1) d += 2;
      const col = outline === R ? t.a : outline === R - 1 ? t.field : outline === R - 2 ? t.c : seq[((d >> 1) + off) % seq.length];
      c.set(cx + x, my + y, col);
    }
  }
  // pairs on both sides, mirrored, wherever there's still plain cloth
  const sides = [MOTIF.bird, MOTIF.rooster, MOTIF.tulip, MOTIF.carnation, MOTIF.leek, MOTIF.star, MOTIF.cat];
  const pairs = []; for (let k = 0; k <= n; k++) pairs.push(Math.round(b + gap * k));
  const free = (rows, x, y) => rows.every((row, j) => [...row].every((ch, i) => ch === '.' || (c.get(x + i, y + j) === t.field && x + i > b + 1 && x + i < cx && y + j > b + 1 && y + j < h - b - 2)));
  const place = (rows, y) => {
    const map = { 1: pick([t.a, t.c, t.b]), 2: t.b === t.field ? t.c : t.b, 3: t.a, 4: t.d, 5: t.d === 'l' ? 'g' : 'l', o: t.field === 'o' ? 'a' : 'o', k: 'k', p: 'p' };
    if (map[2] === map[1]) map[2] = map[1] === t.c ? t.a : t.c;
    for (let x = b + 3; x < cx - rows[0].length + 1; x++) if (free(rows, x, y)) {
      c.motif(rows, x, y, map); c.motif(rows, w - x - rows[0].length, y, map, true); return true;
    }
    return false;
  };
  for (const py of pairs) for (let tries = 0; tries < 14; tries++) {
    const m = pick(sides), y = Math.max(b + 3, Math.min(h - b - 3 - m.length, py - (m.length >> 1)));
    if (place(m, y)) break;
  }
  for (let y = b + 3; y < h - b - 7; y += 3) if (r() < .55) place(r() < .5 ? MOTIF.cross : ['.1.', '121', '.1.'], y);
  return c;
}

// Paint a cloth on a canvas, one stitch per pixel, with the shading of a flat weave.
export function paint(canvas, cloth, s = 4, weave = true) {
  canvas.width = cloth.w * s; canvas.height = cloth.h * s;
  const g = canvas.getContext('2d');
  for (let y = 0; y < cloth.h; y++) for (let x = 0; x < cloth.w; x++) { g.fillStyle = colour(cloth.get(x, y)); g.fillRect(x * s, y * s, s, s); }
  if (weave && s >= 3) {
    const lo = Math.max(1, Math.round(s / 5));
    for (let y = 0; y < cloth.h; y++) {
      g.fillStyle = 'rgba(8,10,40,.20)'; g.fillRect(0, (y + 1) * s - lo, canvas.width, lo);
      g.fillStyle = 'rgba(255,255,255,.10)'; g.fillRect(0, y * s, canvas.width, lo);
    }
    g.fillStyle = 'rgba(8,10,40,.13)';
    for (let x = 0; x < cloth.w; x++) g.fillRect((x + 1) * s - lo, 0, lo, canvas.height);
  }
  return canvas;
}
