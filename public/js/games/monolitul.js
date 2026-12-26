import { L } from '../site.js';
import { width } from '../font.js';
// Bricks. The wall is a system somebody wrote in 2009 and everybody's afraid of.
export const size = (tall) => (tall ? [136, 172] : [208, 136]);
const PARTS = ['AUTH', 'CRON', 'XML', 'SOAP', 'PHP', 'MAIL', 'PDF', 'SMS', 'CSV', 'LDAP', 'FTP', 'JAR', 'PERL', 'BASH', 'ERP', 'CRM', 'TEMP', 'V2', 'OLD', 'NEW'], ROW = 'myrlspwb';
export function make(m) {
  const cols = Math.floor(m.w / 17), left = Math.floor((m.w - cols * 17) / 2) + 1, floor = m.h - 12;
  let wall, balls, px, wide, lives, level, drops, dust, held;
  const build = () => { wall = []; for (let j = 0; j < Math.min(8, 4 + level); j++) for (let i = 0; i < cols; i++) wall.push({ x: left + i * 17, y: 16 + j * 9, s: PARTS[Math.random() * PARTS.length | 0], c: ROW[j % 8], hard: j === 0 ? 2 : 1 }); };
  const serve = () => { balls = [{ x: px, y: floor - 4, vx: .5 * (Math.random() < .5 ? -1 : 1), vy: -1 }]; held = 50; };
  const speed = () => 1.75 + Math.min(.6, level * .12) + Math.min(.7, m.score * .0016);
  return {
    drag: true,
    start() { px = m.w / 2; wide = 0; lives = 3; level = 0; drops = []; dust = []; build(); serve(); },
    auto() { const b = balls.reduce((a, c) => (c.y > a.y ? c : a), balls[0]); if (b) m.mx = b.x + Math.sin(m.t / 23) * 9; },
    step() {
      dust = dust.filter((d) => { d.x += d.vx; d.y += d.vy; d.vy += .08; return --d.t > 0; }); if (m.ended) return;
      const w = wide > 0 ? 44 : 28; if (wide > 0) wide--;
      const k = (m.keys.has('right') ? 1 : 0) - (m.keys.has('left') ? 1 : 0); if (k) { px += k * 2.6; m.mx = null; } else if (m.mx !== null) px += Math.max(-5, Math.min(5, m.mx - px));
      px = Math.max(w / 2, Math.min(m.w - w / 2, px));
      if (held > 0) { held--; for (const b of balls) { b.x = px; b.y = floor - 4; } return; }
      for (const b of balls) {
        const n = Math.hypot(b.vx, b.vy) || 1, v = speed();
        for (let i = 0; i < 2; i++) {
          const ox = b.x, oy = b.y; b.x += b.vx / n * v / 2; b.y += b.vy / n * v / 2;
          if (b.x < 2 || b.x > m.w - 2) { b.vx *= -1; b.x = ox; } if (b.y < 12) { b.vy = Math.abs(b.vy); b.y = 12; }
          const hit = wall.find((q) => b.x > q.x - 1 && b.x < q.x + 17 && b.y > q.y - 1 && b.y < q.y + 9);
          if (hit) {
            if (ox <= hit.x - 1 || ox >= hit.x + 17) b.vx *= -1; else b.vy *= -1; b.x = ox; b.y = oy;
            if (--hit.hard <= 0) {
              wall.splice(wall.indexOf(hit), 1); m.add(); m.beep(400 + (100 - hit.y) * 5, .05); for (let q = 0; q < 6; q++) dust.push({ x: hit.x + 8, y: hit.y + 4, vx: (Math.random() - .5) * 2, vy: -Math.random(), t: 26, c: hit.c });
              if (Math.random() < .16) drops.push({ x: hit.x + 8, y: hit.y, k: Math.random() < .5 ? 'SPLIT' : 'SCALE' });
            } else m.beep(220, .05);
          }
        }
        if (b.vy > 0 && b.y > floor - 3 && b.y < floor + 3 && Math.abs(b.x - px) < w / 2 + 2) { const f = (b.x - px) / (w / 2); b.vx = f * 1.15; b.vy = -Math.sqrt(Math.max(.25, 1.3 - b.vx * b.vx)); b.y = floor - 3; m.beep(300, .04); }
      }
      balls = balls.filter((b) => b.y < m.h + 4);
      for (const d of drops) { d.y += .6; if (d.y > floor - 5 && d.y < floor + 6 && Math.abs(d.x - px) < w / 2 + 9) { d.got = true; m.beep([500, 700, 900]); if (d.k === 'SCALE') wide = 700; else balls.push(...balls.slice(0, Math.min(3, 9 - balls.length)).map((b) => ({ ...b, vx: -b.vx + .2 }))); } }
      drops = drops.filter((d) => !d.got && d.y < m.h);
      if (!wall.length) { level++; m.add(10); m.beep([440, 550, 660, 880]); build(); serve(); drops = []; }
      if (!balls.length) { lives--; m.beep([200, 140]); wide = 0; if (!lives) m.over(L(`${wall.length} modules still standing. It'll outlive us all.`, `Mai stau în picioare ${wall.length} module. O să ne îngroape pe toți.`)); else serve(); }
    },
    draw() {
      m.rect(0, 0, m.w, m.h, 'n'); for (let y = 0; y < m.h; y += 8) for (let x = (y / 8 % 2) * 8; x < m.w; x += 16) m.rect(x, y, 8, 8, '#181f55');
      for (const q of wall) { m.rect(q.x, q.y, 16, 8, q.hard > 1 ? 'a' : q.c); m.rect(q.x, q.y + 7, 16, 1, 'k'); m.text(q.s, q.x + Math.round((16 - width(q.s)) / 2), q.y + 1, 'ywspl'.includes(q.c) || q.hard > 1 ? 'k' : 'o'); }
      for (const d of dust) m.rect(d.x, d.y, 2, 2, d.c);
      for (const d of drops) { m.rect(d.x - 11, d.y - 1, 23, 8, 'k'); m.rect(d.x - 10, d.y, 21, 6, d.k === 'SPLIT' ? 'l' : 'y'); m.text(d.k, d.x - 9, d.y + .5, 'k'); }
      const w = wide > 0 ? 44 : 28; m.rect(px - w / 2, floor, w, 4, 'u'); m.rect(px - w / 2, floor, w, 1, '#a8684a'); m.rect(px - w / 2, floor, 4, 4, 'y'); m.rect(px + w / 2 - 4, floor, 4, 4, 'y');
      for (const b of balls) { m.rect(b.x - 2, b.y - 1, 4, 3, 'o'); m.rect(b.x - 1, b.y - 2, 2, 5, 'o'); }
      m.rect(0, 0, m.w, 10, 'k'); m.text(`V${level + 1}.0`, 4, 3, 'a'); for (let i = 0; i < 3; i++) m.rect(m.w - 9 - i * 8, 3, 5, 5, i < lives ? 'y' : 'i');
    },
  };
}
