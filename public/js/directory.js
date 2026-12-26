import './posters.js';
import { L } from './site.js';
const form = document.querySelector('.filter'), input = form.querySelector('input'), count = form.querySelector('.count');
const plain = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const items = [...document.querySelectorAll('.listing li')].map((el) => ({ el, text: plain(el.textContent) }));
form.hidden = false;
form.addEventListener('submit', (e) => e.preventDefault());
input.addEventListener('input', () => {
  const words = plain(input.value).split(/\s+/).filter(Boolean); let n = 0;
  for (const { el, text } of items) { const on = words.every((w) => text.includes(w)); el.hidden = !on; n += on; }
  for (const k of document.querySelectorAll('.kind')) k.hidden = !k.querySelector('.listing li:not([hidden])');
  count.textContent = !words.length ? '' : n ? L(`${n} of ${items.length}`, `${n} din ${items.length}`) : L('Nothing matches. If it exists, add it at the bottom of the page.', 'Nu e nimic. Dacă există, adaugă-l din josul paginii.');
});
