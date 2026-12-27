import { Town, PLACES, FOLK, WORLD, LEEKS } from './town.js';
import { L, store } from './site.js';
import './loom.js';
import './oltean.js';
import './posters.js';

const box = document.querySelector('.town'), canvas = box.querySelector('canvas'), signs = box.querySelector('.signs');
const hint = box.querySelector('.hint'), leeks = box.querySelector('.leeks');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const ro = document.documentElement.lang === 'ro';
const town = new Town(canvas, { still: calm });
store.get('leeks', []).forEach((i) => town.found.add(i));
if (town.found.size === LEEKS.length) leeksText();
box.classList.add(town.clock.part === 'day' ? 'light' : 'dark');

let s = 4;
function fit() {
  const w = box.clientWidth; s = w >= 1700 ? 5 : w >= 900 ? 4 : 3;
  const rows = Math.round(Math.max(w < 620 ? 176 : 150, Math.min(190, (innerHeight * .8) / s)));
  box.style.setProperty('--s', s + 'px'); box.style.setProperty('--rows', rows);
  town.size(Math.ceil(w / s), rows); canvas.style.width = town.w * s + 'px';
  town.draw(); place();
}

// Signs and speech are HTML on top of the cloth, so they're readable and the signs are links.
const label = (html, cls) => { const d = document.createElement('div'); d.className = 'sign ' + cls; d.append(html); signs.append(d); return d; };
const game = (href) => (/^\/(games|loom|directory|skills|cookbooks)/.test(href) && ro ? '/ro' + href : href);
const plates = PLACES.map((p) => {
  const a = document.createElement('a'); a.href = game(p.href); a.textContent = ro ? p.ro : p.en;
  const small = document.createElement('small'); small.textContent = ro ? p.ro2 : p.en2; a.append(small);
  a.addEventListener('focus', () => { town.x = p.at; town.follow(true); wake(); });
  return { p, el: label(a, 'place') };
});
const say = document.createElement('p'), bubble = label(say, 'say'); bubble.hidden = true; say.lang = 'ro';
function place() {
  const door = town.door(); box.classList.toggle('away', Math.abs(town.x - 868) > 45); // the introduction steps aside when you walk off
  for (const { p, el } of plates) {
    el.style.transform = `translate3d(${Math.round((p.x - town.cam) * s)}px, ${Math.round((town.G - p.top - 4) * s)}px, 0)`;
    el.classList.toggle('here', p === door);
  }
  const f = town.person(); bubble.hidden = !f || town.woven < 1;
  if (f) {
    const words = ro ? f.ro : f.tell || f.ro === f.en ? f.en : `${f.ro} (${f.en})`;
    if (say.textContent !== words) say.textContent = words;
    bubble.style.transform = `translate3d(${Math.round((f.x - town.cam) * s)}px, ${Math.round((town.G - 7) * s)}px, 0)`;
  }
}
function leeksText() {
  const n = town.found.size, all = n === LEEKS.length;
  leeks.hidden = false; hint.classList.add('show');
  leeks.textContent = all ? L('Seven leeks. The loom has gold thread for you.', 'Șapte praji. Ai fir de aur la război.') : L(`${n} of ${LEEKS.length} leeks`, `${n} din ${LEEKS.length} praji`);
}

const held = new Set(); let seen = true, running = false, acc = 0, last = 0;
function frame(now) {
  if (!seen || document.hidden) { running = false; return; }
  acc += Math.min(100, now - last); last = now;
  let drew = false;
  while (acc >= 1000 / 60) {
    acc -= 1000 / 60; drew = true;
    const got = town.update((held.has('r') ? 1 : 0) - (held.has('l') ? 1 : 0));
    if (got !== null) { store.set('leeks', [...town.found]); leeksText(); }
  }
  if (drew) { town.draw(); place(); }
  if (calm && !held.size && town.target === null && !town.vx && !town.rush) { running = false; return; } // nothing moves unless asked
  requestAnimationFrame(frame);
}
function wake() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); } }

const typing = (e) => /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(e.target.tagName) || e.target.closest('dialog');
addEventListener('keydown', (e) => {
  if (!seen || typing(e) || e.ctrlKey || e.metaKey || e.altKey) return;
  // Space is for dashing while the town is on screen. Further down the page it scrolls like it always does.
  if (e.key === ' ') { if (box.getBoundingClientRect().bottom > box.offsetHeight / 2) { e.preventDefault(); if (!e.repeat && town.dash()) wake(); } return; }
  const k = { ArrowLeft: 'l', ArrowRight: 'r', a: 'l', d: 'r' }[e.key];
  if (k) { held.add(k); wake(); e.preventDefault(); } else if ((e.key === 'Enter' || e.key === 'e') && e.target.tagName !== 'A') { const p = town.door(); if (p) location.href = game(p.href); }
});
addEventListener('keyup', (e) => { const k = { ArrowLeft: 'l', ArrowRight: 'r', a: 'l', d: 'r' }[e.key]; if (k) held.delete(k); });
addEventListener('blur', () => held.clear());
canvas.addEventListener('click', (e) => { const r = canvas.getBoundingClientRect(); town.target = Math.max(22, Math.min(WORLD - 24, town.cam + (e.clientX - r.left) / s)); wake(); });
let swipe = null;
canvas.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') swipe = e.clientX; });
new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake(); }).observe(box);
document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
let timer; addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(fit, 80); });
fit(); wake();
globalThis.craiova = town; // for the shell, and for anyone poking around
