// A horse and rider in stitches, worked out from a few lines and ovals, so the legs can gallop. Drawn
// facing right with the ground at 0, as [x, y, width, colour] runs. Colonel is drawn from life. He's a
// Hungarian sport horse, very dark brown, with one white hind foot and a red wrap on a front leg.
export const COAT = {
  colonel: { body: '#3a2019', lit: '#5d382d', mane: '#140e10', nose: '#6e463b', sock: 'o', wrap: 'r' },
  morita: { body: '#d9dce6', lit: '#f7f8fc', mane: '#aab0c4', nose: '#94909f', hat: 'm' }, // a light grey polo mare from Singureni, nearly white
  palomino: { body: '#d39a45', lit: '#edc275', mane: '#f7ecd2', nose: '#a87436', sock: 'o' },
  chestnut: { body: '#9c4f27', lit: '#c06d3b', mane: '#e0b071', nose: '#7a3c1d', sock: 'o' },
  black: { body: '#23263f', lit: '#3d4265', mane: '#10122a', nose: '#3d4265' },
};
const W = 52, H = 50, OX = 22, OY = 47, kept = new Map();
// step is 0 to 5 in the gallop, or -1 for standing. arm is 0 with the mallet up, 1 to 5 through a swing, -1 for nobody in the saddle
export function horse(coat, shirt, step, arm) {
  const key = [coat, shirt, step, arm].join(); if (kept.has(key)) return kept.get(key);
  const c = COAT[coat], g = Array.from({ length: H }, () => Array(W).fill(null)), dot = (x, y, k) => { const i = Math.round(x) + OX, j = Math.round(y) + OY; if (i >= 0 && i < W && j >= 0 && j < H) g[j][i] = k; };
  const line = (x, y, a, b, t, k) => { const n = Math.ceil(Math.hypot(a - x, b - y) * 2) || 1; for (let i = 0; i <= n; i++) for (let u = 0; u < t; u++) for (let v = 0; v < t; v++) dot(x + (a - x) * i / n + u - (t - 1) / 2, y + (b - y) * i / n + v - (t - 1) / 2, k); };
  const oval = (x, y, rx, ry, k) => { for (let j = -ry; j <= ry; j += .5) for (let i = -rx; i <= rx; i += .5) if ((i / rx) ** 2 + (j / ry) ** 2 <= 1) dot(x + i, y + j, k); };
  const p = step < 0 ? 0 : step / 6, bob = step < 0 ? 0 : Math.round(Math.sin(p * 2 * Math.PI) * 1.4), by = -17 + bob, still = step < 0;
  const leg = (x, y, off, front, k, foot) => { // hip, knee and hoof
    const a = (p + off) * 2 * Math.PI, fx = still ? x + (front ? 0 : -1) : x + Math.cos(a) * 9 + (front ? 2 : -2), up = still ? 0 : Math.max(0, Math.sin(a)) * 6, fy = -1 - up, kx = (x + fx) / 2 + (front ? 1 : -1) * (still ? 0 : 1 + up * .5), ky = (y + fy) / 2 + (up > 2 ? -1 : 0);
    line(x, y, kx, ky, 3, k); line(kx, ky, fx, fy, 2, k); if (foot) line(fx + (kx - fx) * .3, fy + (ky - fy) * .3, fx, fy, 2, foot); line(fx, fy + 1, fx + 1, fy + 1, 1, foot === 'o' ? '#d8cdb8' : '#0f0c10');
  };
  const far = c.mane; leg(-9, by + 3, .12, false, far); leg(9, by + 3, .6, true, far);
  const t = still ? 0 : Math.sin(p * 2 * Math.PI) * 2; if (still) { line(-13, by - 2, -15, by + 3, 2, c.mane); line(-15, by + 3, -15, by + 11, 3, c.mane); } else { line(-13, by - 3, -18, by - 4 + t * .4, 2, c.mane); line(-18, by - 4 + t * .4, -21, by + 3 + t, 3, c.mane); }
  oval(-7, by, 7, 6, c.body); oval(1, by + 1, 9, 5, c.body); oval(8, by, 6, 6, c.body); line(-11, by - 5, -2, by - 5, 1, c.lit); line(3, by - 4, 9, by - 5, 1, c.lit); oval(-8, by - 1, 3, 2.5, c.lit); oval(-7, by, 3, 2.5, c.body);
  const hx = still ? 17 : 20, hy = still ? by - 15 : by - 11; line(9, by - 2, hx - 2, hy + 1, 6, c.body); line(10, by - 5, hx - 3, hy - 2, 1, c.lit); line(7, by - 6, hx - 4, hy - 3, 2, c.mane); if (!still) for (let i = 0; i < 4; i++) line(9 + i * 2.6, by - 7 - i * 1.6, 6 + i * 2.6, by - 7.5 - i * 1.6 + (step + i) % 2, 1, c.mane);
  line(hx - 1, hy, hx + 7, hy + 6, 4, c.body); line(hx + 6, hy + 6, hx + 7, hy + 6, 3, c.nose); line(hx - 2, hy - 4, hx - 2, hy - 2, 1, c.mane); line(hx, hy - 4, hx, hy - 2, 1, c.body); dot(hx + 1, hy, 'o'); dot(hx + 2, hy, 'k'); line(hx + 3, hy + 1, hx + 2, hy + 5, 1, '#a9793f'); line(hx + 5, hy + 3, hx + 3, hy + 6, 1, '#a9793f'); line(hx - 1, hy - 1, hx, hy + 4, 1, '#a9793f');
  leg(-8, by + 4, 0, false, c.body, c.sock); leg(8, by + 4, .47, true, c.body, c.wrap);
  if (arm >= 0) {
    const s = by - 6; oval(-1, s + 1, 5, 1.5, 'u'); oval(-1, s + 4, 4, 2, 'o'); line(0, s + 1, 3, s + 7, 3, 'o'); line(3, s + 7, 1, s + 13, 2, 'u'); line(1, s + 14, 3, s + 14, 1, 'k');
    line(-1, s, 1, s - 8, 5, shirt); line(-1, s - 3, 1, s - 3, 1, 'o'); oval(3, s - 13, 2.5, 2.5, 'c'); oval(2, s - 15, 3.5, 2.5, c.hat || 'n'); line(2, s - 14, 7, s - 14, 1, c.hat || 'n'); dot(4, s - 12, 'k'); line(2, s - 6, 8, s - 3, 2, shirt); line(8, s - 3, hx - 2, hy + 4, 1, '#a9793f');
    const a = [1.75, 2.5, 3.6, 4.55, 5.5, 6.6][arm], ax = [4, -1, -2, 2, 7, 7][arm], ay = s + [-4, -7, 0, 5, 3, -4][arm]; line(1, s - 6, ax, ay, 2, shirt); dot(ax, ay, 'c'); const ex = ax + Math.cos(a) * 17, ey = ay - Math.sin(a) * 17; line(ax, ay, ex, ey, 1, '#e8c98a'); line(ex - Math.sin(a) * 2, ey - Math.cos(a) * 2, ex + Math.sin(a) * 2, ey + Math.cos(a) * 2, 2, '#f4ead0');
  }
  const runs = []; g.forEach((r, j) => { for (let i = 0; i < W;) { const k = r[i]; let n = i + 1; while (n < W && r[n] === k) n++; if (k) runs.push([i - OX, j - OY, n - i, k]); i = n; } }); kept.set(key, runs); return runs;
}
export function drawHorse(R, runs, x, y, left) { for (const [i, j, n, c] of runs) R(left ? x - i - n + 1 : x + i, y + j, n, 1, c); }
