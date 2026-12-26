// #craiova. The server sends a line of JSON for everything that happens. See server/chat.go.
import { L, store } from './site.js';

const box = document.querySelector('[data-chat]');
if (box) {
  const $ = (q) => box.querySelector(q), log = $('.log'), nicks = $('.nicks'), topic = $('.topic'), enter = $('.enter'), line = $('.line'), said = $('.said'), down = document.querySelector('.chatdown');
  const INK = ['#8c1530', '#24317f', '#1f5a44', '#6b3a2e', '#5b2a6e', '#2d62a8', '#8a5a00', '#8d3b78'];
  const ink = (n) => { let h = 0; for (const c of n.toLowerCase()) h = (h * 31 + c.charCodeAt(0)) >>> 0; return INK[h % INK.length]; };
  let token = null, me = '', last = 0, stop = null, tries = 0, seen = false;
  const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
  const words = (text) => { // links are shown as they are, so what you see is where you go
    const f = document.createDocumentFragment(); let at = 0;
    for (const m of text.matchAll(/https?:\/\/[^\s<>"']+[^\s<>"'.,;:!?)\]]/g)) { f.append(text.slice(at, m.index)); const a = el('a', '', m[0]); a.href = m[0]; a.rel = 'nofollow ugc noopener noreferrer'; a.target = '_blank'; f.append(a); at = m.index + m[0].length; }
    f.append(text.slice(at)); return f;
  };
  const clock = (t) => new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Bucharest', hour: '2-digit', minute: '2-digit' }).format(t);
  const put = (row) => { const near = log.scrollHeight - log.scrollTop - log.clientHeight < 60; log.append(row); while (log.children.length > 400) log.firstChild.remove(); if (near) log.scrollTop = log.scrollHeight; };
  const star = (e, cls, ...kids) => { const p = el('p', cls, el('time', '', `[${clock(e.t)}] `), '* ', ...kids); if (e.k === 'me') p.dataset.n = e.n; put(p); };
  const nick = (n) => { const b = el('b', '', n); b.style.color = ink(n); return b; };
  const show = (e) => {
    if (e.k === 'names') {
      topic.textContent = e.x; box.querySelector('.count').textContent = ' ' + e.names.length;
      nicks.replaceChildren(...e.names.map((u) => { const li = el('li', u.op ? 'op' : '', (u.op ? '@' : '') + u.n); if (u.asl) li.title = u.asl; return li; })); return;
    }
    if (e.k === 'ping' || (e.id && e.id <= last)) return; last = e.id || last;
    if (e.k === 'msg') { const p = el('p', me && e.n !== me && e.x.toLowerCase().includes(me.toLowerCase()) ? 'ping' : '', el('time', '', `[${clock(e.t)}] `), '<', nick(e.n), '> ', words(e.x)); p.dataset.n = e.n; put(p); }
    if (e.k === 'me') star(e, 'act', nick(e.n), ' ', words(L(e.x, e.x.replace(/^slaps (\S+) around a bit with a large leek$/, 'îi trage una lui $1 cu un praz mare').replace(/^is /, 'e '))));
    if (e.k === 'join') star(e, 'in', nick(e.n), L(' has joined #craiova', ' intră pe #craiova'));
    if (e.k === 'part') star(e, 'out', nick(e.n), L(' has quit', ' ieși'), ` (${e.x})`);
    if (e.k === 'nick') { if (e.n === me) { me = e.x; store.set('nick', me); box.querySelector('.me').textContent = me; } star(e, 'in', nick(e.n), L(' is now known as ', ' e acum '), nick(e.x)); }
    if (e.k === 'topic') star(e, 'in', nick(e.n), L(' changes topic to ', ' schimbă topicul în '), `'${e.x}'`);
    if (e.k === 'ban') for (const p of [...log.children]) if (p.dataset.n === e.n) p.remove();
    if (e.k === 'kick' || e.k === 'ban') { star(e, 'out', nick(e.n), L(' was kicked by ', ' fu dat afară de '), e.x); if (e.n === me) left(L('You were kicked.', 'Fuși dat afară.')); }
    if (e.k === 'clear') { log.replaceChildren(); star(e, 'in', L('The screen was wiped by ', 'Ecranul fu șters de '), nick(e.n)); }
  };
  function left(why) { token = null; me = ''; line.hidden = true; enter.hidden = false; said.textContent = why || ''; }

  async function listen() {
    stop?.abort(); const mine = stop = new AbortController();
    try {
      const r = await fetch('/api/chat/stream', { headers: token ? { 'X-Chat-Token': token } : {}, signal: mine.signal, cache: 'no-store' });
      if (r.status === 403 && token) { const was = me; left(); if (tries < 3 && was) { tries++; return join(was, store.get('asl', '')); } }
      if (!r.ok) throw new Error(r.status);
      box.hidden = false; down.hidden = true; if (!seen) { seen = true; if (location.pathname.endsWith('/chat')) enter.nick.focus({ preventScroll: true }); }
      const read = r.body.pipeThrough(new TextDecoderStream()).getReader(); let rest = '';
      for (;;) { const { value, done } = await read.read(); if (done) break; rest += value; const rows = rest.split('\n'); rest = rows.pop(); for (const x of rows) if (x) show(JSON.parse(x)); tries = 0; }
    } catch (e) { if (mine.signal.aborted) return; if (!seen) { down.hidden = false; tries++; } }
    if (mine.signal.aborted) return;
    setTimeout(() => { if (stop === mine) listen(); }, Math.min(30000, 1000 * 2 ** tries) + Math.random() * 800); if (seen) tries = Math.min(5, tries + 1);
  }
  async function post(path, body) {
    const r = await fetch('/api/chat/' + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { 'X-Chat-Token': token } : {}) }, body: JSON.stringify(body) }), j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(j.error || L('The chat isn\'t answering.', 'Chatul nu răspunde.')), { status: r.status }); return j;
  }
  async function join(n, asl) {
    try {
      const j = await post('join', { nick: n, asl }); token = j.token; me = j.nick; store.set('nick', me); store.set('asl', asl); said.textContent = '';
      box.querySelector('.me').textContent = me; enter.hidden = true; line.hidden = false; tries = 0; listen(); line.querySelector('input').focus({ preventScroll: true });
    } catch (e) { said.textContent = e.message; }
  }
  enter.nick.value = store.get('nick', '') || 'praz' + (100 + Math.random() * 900 | 0); enter.asl.value = store.get('asl', '');
  enter.addEventListener('submit', (e) => { e.preventDefault(); join(enter.nick.value.trim(), enter.asl.value.trim()); });
  const old = []; let at = 0;
  line.addEventListener('submit', async (e) => {
    e.preventDefault(); const i = line.querySelector('input'), text = i.value.trim(); if (!text) return; i.value = ''; old.push(text); at = old.length; said.textContent = '';
    try { const j = await post('say', { text }); if (j.notice) said.textContent = j.notice; if (/^\/(quit|part)/.test(text)) { left(L('You left.', 'Ieșiși.')); listen(); } } catch (err) { said.textContent = err.message; if (err.status === 403) left(err.message); else i.value ||= text; }
  });
  line.querySelector('input').addEventListener('keydown', (e) => {
    const i = e.target; if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); at = Math.max(0, Math.min(old.length, at + (e.key === 'ArrowUp' ? -1 : 1))); i.value = old[at] || ''; }
    if (e.key === 'Tab' && i.value) { const w = i.value.split(' ').pop().toLowerCase(), hit = w && [...nicks.children].map((l) => l.textContent.replace(/^@/, '')).find((n) => n.toLowerCase().startsWith(w)); if (hit) { e.preventDefault(); i.value = i.value.slice(0, i.value.length - w.length) + hit + (i.value.includes(' ') ? ' ' : ': '); } }
  });
  nicks.addEventListener('dblclick', (e) => { const n = e.target.closest('li')?.textContent.replace(/^@/, ''); if (n && token) { const i = line.querySelector('input'); i.value = `/slap ${n}`; i.focus(); } });
  new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { o.disconnect(); listen(); } }, { rootMargin: '300px' }).observe(box.parentElement);
}
