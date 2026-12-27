import { L, store } from './site.js';
const form = document.querySelector('.sendform'), answer = form.querySelector('.answer'), url = form.elements.url, slug = form.elements.slug, note = form.elements.note;
let about = ''; // the entry a correction is for
const type = () => form.elements.type.value, choose = (t) => { form.elements.type.value = t; pick(); };
function pick() { const t = type(); for (const e of form.querySelectorAll('[data-for]')) { e.hidden = !e.dataset.for.split(' ').includes(t); for (const i of e.tagName === 'FIELDSET' ? [e] : e.querySelectorAll('input, select')) i.disabled = e.hidden; } links(); }
const links = () => url.setCustomValidity(['entry', 'made'].includes(type()) && !url.value.trim() && !(type() === 'entry' && form.elements.where.value.trim().length > 4) ? (type() === 'made' ? L('Where can people see it? Any link works.', 'Unde se poate vedea? Merge orice link.') : L('A link or an address, so people can find it.', 'Un link sau o adresă, ca să-l găsească lumea.')) : '');
form.addEventListener('input', links); form.addEventListener('change', (e) => { if (e.target.name === 'type') pick(); }); pick();
slug.addEventListener('input', () => { slug.value = slug.value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-/, ''); }); slug.addEventListener('change', () => { slug.value = slug.value.replace(/-$/, ''); });
form.elements.by.value = store.get('by', '');

// other pages come here with something already filled in
async function arrive() {
  const h = decodeURIComponent(location.hash.slice(1));
  if (h === 'made') choose('made');
  if (h.startsWith('add=')) { choose('entry'); form.elements.name.value = h.slice(4); form.scrollIntoView(); form.elements.where.focus({ preventScroll: true }); }
  if (h.startsWith('fix=')) {
    about = h.slice(4); choose('note'); form.scrollIntoView(); note.focus({ preventScroll: true });
    try { const d = await (await fetch('/directory.json')).json(), e = d.entries.find((x) => x.id === about); if (e) form.querySelector('.regards').textContent = L(`What's wrong with ${e.name}?`, `Ce e greșit la ${e.name}?`); } catch { /* it's only a label */ }
  }
}
addEventListener('hashchange', arrive); arrive();

const p = (s, ...more) => { const x = document.createElement('p'); x.append(s, ...more); answer.append(x); return x; };
form.addEventListener('submit', async (e) => {
  e.preventDefault(); const f = new FormData(form), v = (k) => (f.get(k) || '').trim(), t = type(), b = form.querySelector('[type=submit]'), by = v('by');
  const body = t === 'entry' || t === 'made' ? { type: 'entry', by, name: v('name'), kind: t === 'made' ? 'made' : v('kind'), url: v('url'), where: v('where'), [L('en', 'ro')]: v('about').replace(/\s*\n\s*/g, ' ') }
    : t === 'note' ? { type: t, by, about, body: v('note').replace(/\r/g, '') }
      : { type: t, by, slug: v('slug').replace(/-$/, ''), description: v('description'), body: v('body').replace(/\r/g, ''), ...(t === 'cookbook' ? { title: v('title') } : {}) };
  b.disabled = true; answer.replaceChildren();
  try {
    const r = await fetch('/api/submit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }), j = await r.json();
    if (r.ok) {
      p(L("Thank you! It's in the queue, and you can see what becomes of it right below.", 'Mersi! E la coadă, iar mai jos vezi ce se alege de ea.')); store.set('by', by);
      const what = body.name || body.title || body.slug || body.body.slice(0, 60); store.set('sent', [{ id: j.id, what }, ...store.get('sent', []).filter((x) => x.id !== j.id)].slice(0, 12));
      const keep = type(); form.reset(); about = ''; form.elements.by.value = by; choose(keep); mine();
    } else {
      p(j.fix ? L('A few things to fix first.', 'Mai sunt câteva lucruri de reparat.') : r.status === 429 ? L("That's twenty from your address today. Come back tomorrow, or open a pull request.", 'Sunt deja douăzeci azi de la adresa ta. Revino mâine sau deschide un pull request.') : j.error); if (j.fix) { const ul = document.createElement('ul'); for (const x of j.fix) ul.append(Object.assign(document.createElement('li'), { textContent: x })); answer.append(ul); }
    }
  } catch { p(L("It didn't send. The server might be restarting, so leave this open and try again in a minute.", 'Nu s-a trimis. Poate repornește serverul, deci lasă pagina deschisă și mai încearcă într-un minut.')); }
  b.disabled = false; answer.scrollIntoView({ block: 'nearest' });
});

// what this browser has sent, and what happened to it
async function mine() {
  const box = document.querySelector('.sent'), list = store.get('sent', []); if (!list.length) return;
  const rows = await Promise.all(list.map(async (s) => { try { const r = await fetch('/api/submit/' + s.id); return r.ok ? { ...await r.json(), ...s } : null; } catch { return null; } }));
  box.querySelector('ul').replaceChildren(...rows.filter(Boolean).map((s) => {
    const li = document.createElement('li'), b = document.createElement('b'), here = s.type === 'entry' && s.status === 'accepted'; b.textContent = s.what; li.className = s.status;
    li.append(b, ' ', s.status === 'pending' ? L('is waiting for somebody to read it.', 'așteaptă s-o citească cineva.') : s.status === 'declined' ? L("didn't go in.", 'nu intră.') : s.type === 'note' ? L('was read. Thank you!', 'fu citită. Mersi!') : here ? L('is in ', 'e în ') : L('is accepted and goes in with the next release.', 'fu acceptat și intră la următoarea versiune.'));
    if (here) li.append(Object.assign(document.createElement('a'), { href: L('', '/ro') + '/directory?q=' + encodeURIComponent(s.what), textContent: L('the directory', 'director') }), '.'); if (s.note) li.append(' ' + s.note); return li;
  })); box.hidden = !box.querySelector('li');
}
mine(); document.addEventListener('visibilitychange', () => { if (!document.hidden) mine(); });
