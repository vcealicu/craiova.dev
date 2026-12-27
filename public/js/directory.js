// The directory's search. It forgives typos and missing diacritics, knows that a cofetărie has
// cakes, reads both languages, and lights up the carpet as you type.
import './posters.js';
import { L } from './site.js';
import { glyph, paint } from './kilim.js';

const form = document.querySelector('.seek'), input = form.querySelector('input'), count = form.querySelector('.count'), motifs = form.querySelector('.motifs'), chips = form.querySelector('.sorts'), found = document.querySelector('.found'), all = document.querySelector('.all');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(pointer: coarse)').matches;
const flat = (s) => [...s].map((c) => c.normalize('NFD')[0].toLowerCase()).join(''); // one letter for one letter, so places in the text still match
const words = (s) => flat(s).match(/[\p{L}\p{N}]+/gu) || [], prose = (s) => words(s.replace(/(?<!\p{L})ai(?!\p{L})/gu, ' ')); // "ai" is a verb in Romanian, AI isn't
// words that mean about the same thing to somebody looking for a place
const ALIKE = ['cafea coffee cafenea espresso latte', 'prajitura prajituri dulciuri dulce tort torturi cofetarie desert dessert cake cakes sweets tiramisu brownie bakery patiserie', 'laptop wifi priza socket birou birouri desk desks coworking', 'robot roboti robotica robotics ftc', 'job jobs joburi angajare angajeaza firma firme companie companii company companies', 'scoala school liceu highschool facultate universitate university student studenti elev elevi invat invata learn curs cursuri course courses practica internship', 'ai ml inteligenta artificiala agent agenti intelligence', 'masini auto automotive car cars', 'joc jocuri game games gaming', 'tren trenuri train trains locomotiva locomotive', 'eveniment evenimente event events meetup intalnire intalniri hackathon conferinta conference', 'server servere cloud gpu calcul compute datacenter', 'proiect proiecte project projects facut made startup'].map((s) => s.split(' '));
const SKIP = new Set('unde pot sa cu la in de din pe un o si as vreau caut ceva care the where can i a an to for in of with and find some bun buna bune good best cel cea mai stau stai lucrez lucra gasesc merg mananc eat sit work place loc locuri places'.split(' '));
const kin = (a, b) => { let n = 0; while (n < a.length && a[n] === b[n]) n++; return a === b || Math.abs(a.length - b.length) < 4 && n >= 4 && n >= Math.min(a.length, b.length) - (Math.min(a.length, b.length) > 6 ? 2 : 1); };
// how many slips apart two words are, two letters swapped being one
function slips(a, b, most) {
  if (Math.abs(a.length - b.length) > most) return 9; let old = [], prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const row = [i]; for (let j = 1; j <= b.length; j++) { row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], old[j - 2] + 1); } old = prev; prev = row; }
  return prev[b.length];
}

let items = [], kind = '', on = -1, shown = null;
function index(el, box, more = '') {
  const name = el.querySelector('h3').textContent, where = el.querySelector('.where')?.textContent || '', tile = document.createElement('a'), c = document.createElement('canvas');
  tile.href = '#' + el.id; tile.title = name; tile.tabIndex = -1; paint(c, glyph(el.querySelector('.glyph').dataset.seed), 4); tile.append(c); motifs.append(tile);
  const it = { el, box, tile, name, kind: box.closest('.kind').dataset.kind, n: words(name), w: words(where), k: words(box.closest('.kind').querySelector('h2').textContent), t: prose(el.querySelector('div').textContent + ' ' + more) };
  tile.addEventListener('mouseenter', () => { if (!input.value) count.textContent = name; }); tile.addEventListener('mouseleave', () => { if (!input.value) count.textContent = ''; }); items.push(it);
}
for (const box of document.querySelectorAll('.kind .listing')) for (const el of box.children) index(el, box);
// a carpet has no short rows, so the last one is finished with patterns that stay dark
function fill() { for (const f of motifs.querySelectorAll('.spare')) f.remove(); for (let i = items.length; i % 14; i++) { const s = document.createElement('span'), c = document.createElement('canvas'); s.className = 'spare off'; paint(c, glyph('spare' + i), 4); s.append(c); motifs.append(s); } }
fill();

function score(it, q, loose) {
  let total = 0, hits = 0;
  for (const w of q) {
    let s = 0; const has = (list, start, inside) => { for (const x of list) { if (x === w) s = Math.max(s, start + 1); else if (x.startsWith(w)) s = Math.max(s, start); else if (w.length > 3 && x.includes(w)) s = Math.max(s, inside); else if (kin(x, w)) s = Math.max(s, start - .5); } };
    has(it.n, 10, 7); has(it.w, 6, 3); has(it.k, 5, 3); has(it.t, 4, 2);
    if (s < 3) for (const g of ALIKE) if (g.some((x) => x === w || w.length > 3 && kin(x, w))) for (const x of g) { if ([...it.n, ...it.k].some((y) => y === x || kin(x, y))) s = Math.max(s, 3); else if (it.t.some((y) => y === x || kin(x, y))) s = Math.max(s, 1.6); }
    if (!s && loose && w.length > 3) { const most = w.length > 6 ? 2 : 1; for (const x of it.n) if (slips(w, x, most) <= most || x.length > w.length && slips(w, x.slice(0, w.length), 1) <= 1) s = Math.max(s, 5); for (const x of it.t) if (x.length > 4 && slips(w, x, most) <= most) s = Math.max(s, 2); }
    if (s) { total += s; hits++; }
  }
  return total * (hits / q.length) ** 2;
}
// the best first, and nothing that's far behind the best. Typos only count when nothing else fits.
function rank(q) {
  for (const loose of [false, true]) {
    const all = items.filter((it) => !kind || it.kind === kind).map((it) => [it, q.length ? score(it, q, loose) : 1]).filter(([, s]) => s).sort((a, b) => b[1] - a[1]);
    if (all.length) return all.filter(([, s]) => s >= all[0][1] * .3).map(([it]) => it);
  }
  return [];
}
function mark(q) { // colours the matching letters without touching the page
  if (!CSS.highlights) return; const rs = [];
  if (q.length) for (const { el } of shown || []) { const walk = document.createTreeWalker(el.querySelector('div'), NodeFilter.SHOW_TEXT); for (let n; (n = walk.nextNode());) { const t = flat(n.data); for (const w of q) for (let i = t.indexOf(w); i >= 0; i = t.indexOf(w, i + 1)) { if (i && /[\p{L}\p{N}]/u.test(t[i - 1]) && w.length < 4) continue; const r = new Range(); r.setStart(n, i); r.setEnd(n, i + w.length); rs.push(r); } } }
  CSS.highlights.set('hit', new Highlight(...rs));
}
function choose(i) { shown?.forEach((it, j) => it.el.classList.toggle('on', j === i)); on = i; if (i >= 0) shown[i].el.scrollIntoView({ block: 'nearest' }); }
function look() {
  const typed = words(input.value), q = typed.filter((w) => !SKIP.has(w)), use = q.length ? q : typed, busy = use.length || kind, was = new Map();
  if (!calm) for (const { el } of shown || []) was.set(el, el.getBoundingClientRect().top);
  shown = busy ? rank(use) : null;
  const lit = new Set(shown || items); for (const it of items) { it.tile.classList.toggle('off', !lit.has(it)); it.el.classList.remove('on'); }
  found.replaceChildren(...(shown || []).map((it) => it.el)); if (!shown) for (const it of items) it.box.append(it.el); // back where they came from, in order
  else for (const it of items) if (!lit.has(it)) it.box.append(it.el);
  found.hidden = !busy; all.hidden = !!busy; on = -1; if (use.length && shown.length) choose(0); mark(use);
  if (!calm && shown) for (const { el } of shown.slice(0, 12)) { const a = was.get(el), b = el.getBoundingClientRect().top; if (a === undefined) el.animate([{ opacity: 0 }, { opacity: 1 }], 140); else if (a !== b) el.animate([{ transform: `translateY(${a - b}px)` }, { transform: 'none' }], { duration: 180, easing: 'ease-out' }); }
  count.replaceChildren(); if (busy) {
    if (shown.length) count.textContent = shown.length === 1 ? L('One.', 'Unul.') + (use.length && !touch ? L(' Enter opens it.', ' Enter îl deschide.') : '') : L(`${shown.length} of ${items.length}.`, `${shown.length} din ${items.length}.`) + (use.length && !touch ? L(' Enter opens the first.', ' Enter îl deschide pe primul.') : '');
    else { const a = document.createElement('a'); a.href = L('', '/ro') + '/contribute#add=' + encodeURIComponent(input.value.trim().slice(0, 80)); a.textContent = L('Add it', 'Adaugă-l tu'); count.append(L(`I didn't find "${input.value.trim()}". `, `Nu găsii „${input.value.trim()}”. `), a); }
  }
  history.replaceState(null, '', location.pathname + (input.value.trim() ? '?q=' + encodeURIComponent(input.value.trim()) : '') + (busy ? '' : location.hash));
}
form.hidden = false; form.addEventListener('submit', (e) => { e.preventDefault(); const it = shown?.[Math.max(0, on)]; if (it && input.value.trim()) { if (touch) input.blur(); else location.href = it.el.querySelector('h3 a').href; } });
input.addEventListener('input', look);
input.addEventListener('keydown', (e) => { if (e.key === 'Escape' && input.value) { e.preventDefault(); input.value = ''; look(); } if (shown?.length && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); choose((on + (e.key === 'ArrowDown' ? 1 : -1) + shown.length) % shown.length); } });
addEventListener('keydown', (e) => { if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.target.closest('input, textarea, select, dialog')) { e.preventDefault(); input.focus(); input.select(); form.scrollIntoView({ block: 'nearest' }); } });
chips.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; kind = kind === b.dataset.kind ? '' : b.dataset.kind; for (const o of chips.children) o.setAttribute('aria-pressed', String(o.dataset.kind === kind)); look(); });
motifs.addEventListener('click', (e) => { const a = e.target.closest('a'); if (!a) return; if (input.value || kind) { input.value = ''; kind = ''; for (const o of chips.children) o.setAttribute('aria-pressed', 'false'); look(); } }); // then the link goes there

const asked = new URLSearchParams(location.search).get('q'); if (asked) { input.value = asked; look(); }
// the other language, so "cakes" works on the Romanian page. And what people added since the last release
Promise.all([fetch('/directory.json').then((r) => r.json()).catch(() => ({ entries: [] })), fetch('/api/added').then((r) => (r.ok ? r.json() : { entries: [] })).catch(() => ({ entries: [] }))]).then(([dir, more]) => {
  const both = new Map(dir.entries.map((e) => [e.id, e])); for (const it of items) { const e = both.get(it.el.id); if (e) it.t.push(...prose(L(e.ro, e.en) + ' ' + (dir.kinds.find((k) => k.id === e.kind)?.[L('ro', 'en')] || ''))); }
  const el = (tag, cls, text) => Object.assign(document.createElement(tag), { className: cls, textContent: text || '' });
  for (const e of more.entries) {
    const box = document.querySelector(`.kind[data-kind="${CSS.escape(e.kind)}"] .listing`); if (!box || !/^https?:/.test(e.url)) continue;
    const li = document.createElement('li'), c = el('canvas', 'glyph'), d = document.createElement('div'), h = document.createElement('h3'), a = el('a', '', e.name), side = el('p', 'checked', e.checked); li.id = e.id; c.dataset.seed = e.id; paint(c, glyph(e.id), 8);
    a.href = e.url; a.rel = 'nofollow ugc noopener'; h.append(a); d.append(h); if (e.where) d.append(el('p', 'where', e.where)); d.append(el('p', '', L(e.en || e.ro, e.ro || e.en))); if (e.by) d.append(el('p', 'by', L('Added by ', 'Adăugat de ') + e.by)); li.append(c, d, side); box.append(li); index(li, box, `${e.en} ${e.ro}`);
  }
  fill(); if (input.value || kind) look(); else if (more.entries.length && location.hash.startsWith('#new-')) document.getElementById(location.hash.slice(1))?.scrollIntoView();
});
