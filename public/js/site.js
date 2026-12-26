// On every page: the small carpets, copy buttons and the shell.
import { glyph, paint } from './kilim.js';

const ro = document.documentElement.lang === 'ro';
export const L = (en, r) => (ro ? r : en);
export const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('craiova:' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('craiova:' + k, JSON.stringify(v)); } catch { /* private window */ } },
};

for (const c of document.querySelectorAll('canvas.glyph')) paint(c, glyph(c.dataset.seed), 8);

for (const box of document.querySelectorAll('.code')) {
  const b = document.createElement('button'); b.type = 'button'; b.className = 'copy'; b.textContent = L('Copy', 'Copiază');
  b.dataset.copy = box.querySelector('code').textContent; box.append(b);
}
addEventListener('click', async (e) => {
  const b = e.target.closest?.('[data-copy]'); if (!b) return;
  const was = b.dataset.was ||= b.textContent;
  try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = L('Copied', 'Copiat'); b.classList.add('done'); } catch { b.textContent = L("Couldn't copy", 'Nu se copie'); }
  setTimeout(() => { b.textContent = was; b.classList.remove('done'); }, 1600);
});

const open = document.querySelector('.shell-open');
if (open && 'showModal' in HTMLDialogElement.prototype) {
  open.hidden = false;
  const start = () => import('./shell.js').then((m) => m.openShell());
  open.addEventListener('click', start);
  addEventListener('keydown', (e) => {
    if ((e.key === '`' || e.key === '~') && !e.ctrlKey && !e.metaKey && !/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) { e.preventDefault(); start(); }
  });
}
