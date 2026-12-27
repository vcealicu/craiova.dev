// Reading what people sent, from a phone or anywhere. The key comes from `craiovad review link` and
// stays in this browser.
import { L, store } from './site.js';
const desk = document.querySelector('.desk'), $ = (q) => desk.querySelector(q), say = (s) => { $('.answer').textContent = s || ''; }, title = document.title;
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
const btn = (text, go, cls = 'btn') => { const b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', async () => { b.disabled = true; await go(b); b.disabled = false; }); return b; };
const link = (u) => { const a = el('a', '', u); if (/^https?:/.test(u)) { a.href = u; a.target = '_blank'; a.rel = 'noopener noreferrer'; } return a; };
if (/^#[0-9a-f]{32}$/.test(location.hash)) { store.set('op', location.hash.slice(1)); history.replaceState(null, '', location.pathname); } // out of the address bar
let kinds = [];

async function api(method, path, body) {
  const r = await fetch('/api/review' + path, { method, headers: { 'X-Op-Key': store.get('op', ''), 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) }), j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error([j.error || r.status, ...(j.fix || [])].join('. ')), { status: r.status }); return j;
}
function lock(why) { store.set('op', ''); $('.inside').hidden = true; $('.unlock').hidden = false; say(why); }
const when = (t) => new Intl.DateTimeFormat(L('en-GB', 'ro-RO'), { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(t));
const act = (id, body) => async () => { try { await api('POST', '/' + id, typeof body === 'function' ? body() : body); say(''); await read(); } catch (e) { say(e.message); $('.answer').scrollIntoView({ block: 'center' }); } };
const KIND = { entry: L('Entry', 'Intrare'), note: L('Idea or correction', 'Idee sau corectură'), skill: 'Skill', cookbook: L('Cookbook', 'Rețetă') };

function card(s) {
  const c = el('article', 'slip'), no = el('input'), f = {}; no.placeholder = L('Why not, if it needs a reason', 'De ce nu, dacă trebuie zis'); no.setAttribute('aria-label', no.placeholder); no.maxLength = 300;
  c.append(el('p', 'meta', `${KIND[s.type]}, ${when(s.at)}${s.by && s.type !== 'entry' ? L(', by ', ', de la ') + s.by : ''}`), el('h2', '', s.name || s.title || s.slug || (s.about ? L('About ', 'Despre ') + s.about : L('A note', 'Un mesaj'))));
  if (s.type === 'entry') {
    const row = (name, label, v, tag = 'input') => { const i = el(tag); i.value = v || ''; f[name] = i; if (tag === 'textarea') i.rows = 3; return el('label', '', label, i); }, k = el('select'); for (const q of kinds) k.append(new Option(L(q.en, q.ro), q.id, false, q.id === s.kind)); f.kind = k;
    c.append(el('p', '', link(s.url)), el('div', 'facts', row('name', L('Name', 'Nume'), s.name), el('label', '', L('Kind', 'Ce fel'), k), row('url', 'Link', s.url), row('where', L('Address', 'Adresa'), s.where), row('ro', L('In Romanian', 'În română'), s.ro, 'textarea'), row('en', L('In English', 'În engleză'), s.en, 'textarea'), row('by', L('From', 'De la'), s.by)));
  } else { if (s.description) c.append(el('p', '', s.description)); c.append(el('pre', '', s.body)); }
  c.append(el('p', 'row', btn(s.type === 'note' ? L('Read it', 'Am citit') : s.type === 'entry' ? L('Put it on the site', 'Pune-l pe site') : L('Accept', 'Acceptă'), act(s.id, () => ({ do: 'accept', note: no.value, ...(s.type === 'entry' ? { edit: Object.fromEntries(Object.entries(f).map(([n, i]) => [n, i.value])) } : {}) }))), btn(L('No', 'Nu'), act(s.id, () => ({ do: 'decline', note: no.value })), 'btn quiet'), no)); return c;
}
async function read() {
  if (!store.get('op', '')) { lock(''); return; }
  let d; try { d = await api('GET', ''); if (!kinds.length) kinds = (await (await fetch('/directory.json')).json()).kinds; } catch (e) { if (e.status === 403) lock(e.message); else say(e.message || L("The server isn't answering.", 'Serverul nu răspunde.')); return; }
  $('.unlock').hidden = true; $('.inside').hidden = false; const n = d.waiting.length + d.reports.length; document.title = n ? `(${n}) ${title}` : title;
  $('.waiting').replaceChildren(...(d.waiting.length ? d.waiting.map(card) : [el('p', '', L('Nothing is waiting.', 'Nu așteaptă nimic.'))]));
  $('.reports').hidden = !d.reports.length; $('.reports div').replaceChildren(...d.reports.map((r) => el('article', 'slip', el('p', 'meta', `#${r.channel}, ${when(r.at)}`), el('h2', '', L(`${r.by} about ${r.about}`, `${r.by} despre ${r.about}`)), el('p', '', r.why), el('pre', '', (r.lines || []).join('\n')))), btn(L("I've read these, delete them", 'Le-am citit, șterge-le'), async () => { try { await api('DELETE', '/reports', { n: d.reports.length }); await read(); } catch (e) { say(e.message); } }));
  $('.live').hidden = !d.accepted.length; $('.live div').replaceChildren(...d.accepted.map((s) => el('p', 'row', el('b', '', s.name || s.title || s.slug), KIND[s.type], btn(L('Take it back', 'Scoate-l'), act(s.id, { do: 'decline' }), 'btn quiet'))));
}
$('.unlock').addEventListener('submit', (e) => { e.preventDefault(); store.set('op', $('.unlock input').value.trim()); $('.unlock input').value = ''; say(''); read(); });
$('.lock').addEventListener('click', () => lock(''));
document.addEventListener('visibilitychange', () => { if (!document.hidden && !$('.waiting').contains(document.activeElement)) read(); }); read();
