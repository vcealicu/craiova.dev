import './posters.js';
import './room.js';
import './chat.js';
import { L } from './site.js';
import { machine } from './machine.js';

// Every monitor runs its game for real, with a bot at the keyboard. Only while it's on the screen.
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
if (!calm) {
  const live = new Set(); let going = false, last = 0;
  const loop = (now) => {
    if (!live.size || document.hidden) { going = false; return; }
    const n = Math.min(4, Math.round((now - last) / (1000 / 60))); if (n > 0) { last = now; for (const d of live) d.run(n); } requestAnimationFrame(loop);
  };
  const wake = () => { if (!going && live.size) { going = true; last = performance.now(); requestAnimationFrame(loop); } };
  const eye = new IntersectionObserver((es) => { for (const e of es) { const d = e.target.demo; if (!d) continue; e.isIntersecting ? live.add(d) : live.delete(d); } wake(); }, { rootMargin: '60px' });
  document.addEventListener('visibilitychange', wake);
  for (const c of document.querySelectorAll('[data-demo]')) import(`./games/${c.dataset.demo}.js`).then((game) => {
    const [w, h] = game.size(false), small = document.createElement('canvas'), sg = small.getContext('2d'), g = c.getContext('2d'); small.width = w; small.height = h;
    let m, p, rest = 0; const begin = () => { m = machine(sg, [w, h], { s: 2, demo: true }); p = game.make(m); p.start(); rest = 0; };
    begin();
    c.demo = { run(n) {
      for (let i = 0; i < n; i++) { m.t++; if (!m.ended) p.auto(); p.step(); } p.draw(sg);
      if (m.ended && ++rest > 80 || m.score > 90) begin(); // it's their turn to lose
      if (c.width !== w * 2) { c.width = w * 2; c.height = h * 2; } g.imageSmoothingEnabled = false; g.drawImage(small, 0, 0, w * 2, h * 2);
    } };
    eye.observe(c);
  });
}

// The leaderboards need the server. Without it the page just doesn't have them.
const box = document.querySelector('.boards'), row = box.querySelector('.boardrow');
async function boards() {
  try {
    const [scores, index] = await Promise.all([fetch('/api/scores').then((r) => (r.ok ? r.json() : Promise.reject())), fetch('/index.json').then((r) => r.json())]);
    row.replaceChildren(...index.games.map((g) => {
      const d = document.createElement('div'), h = document.createElement('h3'), ol = document.createElement('ol'); h.textContent = L(g.en, g.ro); d.append(h, ol);
      for (const s of scores[g.id] || []) { const li = document.createElement('li'); li.append(Object.assign(document.createElement('span'), { textContent: s.name }), Object.assign(document.createElement('span'), { textContent: s.score })); ol.append(li); }
      if (!ol.children.length) { ol.remove(); d.append(Object.assign(document.createElement('p'), { className: 'note', textContent: L('Nobody yet. First place is free.', 'Încă nimeni. Locul întâi e liber.') })); }
      return d;
    }));
    box.hidden = false;
  } catch { /* no server, no boards */ }
}
boards(); setInterval(() => { if (!document.hidden) boards(); }, 30000); document.addEventListener('visibilitychange', () => { if (!document.hidden) boards(); });
