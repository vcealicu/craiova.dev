import { carpet, paint } from './kilim.js';
import { L, store } from './site.js';

const form = document.querySelector('.loombox');
if (form) {
  const input = form.querySelector('input'), canvas = form.querySelector('[data-loom=canvas]'), note = form.querySelector('[data-loom=note]');
  const gold = store.get('leeks', []).length >= 7, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let run = 0;
  const weave = () => {
    const cloth = carpet(input.value || ' ', 61, 89, gold), whole = paint(document.createElement('canvas'), cloth, 6), me = ++run;
    const g = canvas.getContext('2d'); if (canvas.width !== whole.width) { canvas.width = whole.width; canvas.height = whole.height; }
    canvas.setAttribute('aria-label', L('A carpet woven from: ', 'Scoarță țesută din: ') + input.value);
    if (calm) { g.drawImage(whole, 0, 0); return; }
    let row = cloth.h; const step = () => { // a few rows a frame, from the bottom, over the old one
      if (me !== run) return;
      const from = Math.max(0, row - 4); g.drawImage(whole, 0, from * 6, whole.width, (row - from) * 6, 0, from * 6, whole.width, (row - from) * 6);
      if (from > 0) { g.fillStyle = '#f0b32e'; g.fillRect(0, from * 6 - 3, whole.width, 3); }
      row = from; if (row > 0) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  form.addEventListener('submit', (e) => e.preventDefault());
  input.addEventListener('input', weave);
  const WORDS = 'praz oltean mamaliga cobilita dude gutuie ciresar tramvai zapada hora ie lunca salcam cocos pupaza razboi suveica'.split(' ');
  form.addEventListener('click', (e) => {
    const what = e.target.dataset?.loom;
    if (what === 'random') { input.value = WORDS[Math.random() * WORDS.length | 0] + ' ' + WORDS[Math.random() * WORDS.length | 0]; weave(); }
    if (what === 'save') {
      paint(document.createElement('canvas'), carpet(input.value || ' ', 61, 89, gold), 16).toBlob((b) => {
        const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'scoarta-' + (input.value.normalize('NFD').replace(/[^\w]+/g, '-').toLowerCase() || 'craiova') + '.png'; a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000); note.textContent = L('Saved, 976 by 1424 pixels.', 'Salvată, 976 pe 1424 de pixeli.');
      });
    }
  });
  if (gold) note.textContent = L('Gold thread is on.', 'Firul de aur e pus.');
  // only start when it's on the screen, so there's something to see
  new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { o.disconnect(); weave(); } }, { threshold: .2 }).observe(canvas);
  canvas.width = 366; canvas.height = 534;
}
