import { L } from './site.js';
const form = document.querySelector('.sendform'), answer = form.querySelector('.answer');
const pick = () => { const t = form.type.value; for (const e of form.querySelectorAll('[data-for]')) e.hidden = !e.dataset.for.split(' ').includes(t); };
form.addEventListener('change', (e) => { if (e.target.name === 'type') pick(); }); pick();
// the showcase button comes here to send a project
const made = () => { if (location.hash === '#made') { form.type.value = 'entry'; pick(); form.kind.value = 'made'; } };
addEventListener('hashchange', made); made();
form.addEventListener('submit', async (e) => {
  e.preventDefault(); const f = new FormData(form), v = (k) => (f.get(k) || '').trim(), t = v('type'), b = form.querySelector('[type=submit]');
  const body = t === 'entry' ? { type: t, by: v('by'), name: v('name'), kind: v('kind'), url: v('url'), where: v('where'), [L('en', 'ro')]: v('about').replace(/\s*\n\s*/g, ' '), source: v('source') || v('url') }
    : { type: t, by: v('by'), slug: v('slug'), description: v('description'), body: v('body').replace(/\r/g, ''), ...(t === 'cookbook' ? { title: v('title') } : {}) };
  b.disabled = true; answer.replaceChildren();
  const p = (s) => { const x = document.createElement('p'); x.textContent = s; answer.append(x); };
  try {
    const r = await fetch('/api/submit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }), j = await r.json();
    if (r.ok) { p(L('Sent. A person will read it. To see what happened to it, keep this address.', 'Trimis. O să-l citească un om. Ca să vezi ce s-a întâmplat cu el, păstrează adresa asta.')); const a = document.createElement('a'); a.href = `/api/submit/${j.id}`; a.textContent = j.status; answer.append(a); form.reset(); pick(); } else {
      p(j.fix ? L('A few things to fix first.', 'Mai sunt câteva lucruri de reparat.') : j.error); if (j.fix) { const ul = document.createElement('ul'); for (const x of j.fix) ul.append(Object.assign(document.createElement('li'), { textContent: x })); answer.append(ul); }
    }
  } catch { p(L("It didn't send. The API might be down, so keep your text and try again in a minute.", 'Nu s-a trimis. Poate nu merge API-ul, deci păstrează textul și mai încearcă într-un minut.')); }
  b.disabled = false;
});
