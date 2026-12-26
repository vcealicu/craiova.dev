import { carpet, paint } from './kilim.js';
import { SPRITE } from './sprites.js';
// Somebody has been at this one.
const c = carpet(location.pathname, 61, 89), cx = 30, cy = 48;
for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) { const d = Math.abs(x - cx) * .9 + Math.abs(y - cy) + ((x * 7 + y * 13) % 5); if (d < 25) c.set(x, y, d > 21 ? ((x + y) % 2 ? 'a' : 'u') : 'k'); }
SPRITE.catSit.forEach((r, j) => [...r].forEach((ch, i) => { if (ch !== '.') c.set(cx - 5 + i, cy - 1 + j, ch); }));
paint(document.querySelector('.lostbox canvas'), c, 6);
