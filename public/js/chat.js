// #craiova. The server sends a line of JSON for everything that happens. See server/chat.go.
import { L, store } from './site.js';
import { can, forget, keyFor, load, make, prove, save } from './nick.js';

const box = document.querySelector('[data-chat]');
if (box) {
  const $ = (q) => box.querySelector(q), log = $('.log'), nicks = $('.nicks'), topic = $('.topic'), enter = $('.enter'), line = $('.line'), said = $('.said'), down = document.querySelector('.chatdown'), bar = $('.yours'), file = $('.keyfile input');
  const INK = ['#8c1530', '#24317f', '#1f5a44', '#6b3a2e', '#5b2a6e', '#2d62a8', '#8a5a00', '#8d3b78'];
  const ink = (n) => { let h = 0; for (const c of n.toLowerCase()) h = (h * 31 + c.charCodeAt(0)) >>> 0; return INK[h % INK.length]; };
  let token = null, me = '', last = 0, stop = null, tries = 0, seen = false, reg = false, busy = false;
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
      nicks.replaceChildren(...e.names.map((u) => { const li = el('li', u.op ? 'op' : '', (u.op ? '@' : u.reg ? '+' : '') + u.n); li.title = [u.reg && L('registered', 'înregistrat'), u.asl].filter(Boolean).join(', '); return li; }));
      reg = !!e.names.find((u) => u.n === me)?.reg; mine(); return;
    }
    if (e.k === 'ping' || (e.id && e.id <= last)) return; last = e.id || last;
    if (e.k === 'msg') { const p = el('p', me && e.n !== me && e.x.toLowerCase().includes(me.toLowerCase()) ? 'ping' : '', el('time', '', `[${clock(e.t)}] `), '<', nick(e.n), '> ', words(e.x)); p.dataset.n = e.n; put(p); }
    if (e.k === 'me') star(e, 'act', nick(e.n), ' ', words(L(e.x, e.x.replace(/^slaps (\S+) around a bit with a large leek$/, 'îi trage una lui $1 cu un praz mare').replace(/^is /, 'e '))));
    if (e.k === 'join') star(e, 'in', nick(e.n), L(' has joined #craiova', ' intră pe #craiova'));
    if (e.k === 'part') star(e, 'out', nick(e.n), L(' has quit', ' ieși'), ` (${e.x})`);
    if (e.k === 'nick') { if (e.n === me) { me = e.x; store.set('nick', me); box.querySelector('.me').textContent = me; } star(e, 'in', nick(e.n), L(' is now known as ', ' e acum '), nick(e.x)); }
    if (e.k === 'reg') star(e, 'in', nick(e.n), L(' is registered, and nobody else can use it', ' e înregistrat și nu-l mai ia nimeni'));
    if (e.k === 'drop') star(e, 'in', nick(e.n), L(' is free for anyone again', ' e iar liber, îl ia cine vrea'));
    if (e.k === 'topic') star(e, 'in', nick(e.n), L(' changes topic to ', ' schimbă topicul în '), `'${e.x}'`);
    if (e.k === 'ban') for (const p of [...log.children]) if (p.dataset.n === e.n) p.remove();
    if (e.k === 'kick' || e.k === 'ban') { star(e, 'out', nick(e.n), L(' was kicked by ', ' fu dat afară de '), e.x); if (e.n === me) left(L('You were kicked.', 'Fuși dat afară.')); }
    if (e.k === 'clear') { log.replaceChildren(); star(e, 'in', L('The screen was wiped by ', 'Ecranul fu șters de '), nick(e.n)); }
  };
  // what the page says about your nick, under the line you type in
  function mine() {
    bar.hidden = !token || !can; if (bar.hidden) return;
    const has = !!keyFor(me), [say, keepIt, saveIt] = bar.children;
    keepIt.hidden = reg; saveIt.hidden = !reg || !has;
    say.textContent = !reg ? L('Anyone can take this nick after you leave.', 'Când ieși, nick-ul ăsta îl poate lua oricine.')
      : has ? L('This nick is yours. Save the key file, because nobody can get it back for you.', 'Nick-ul e al tău. Salvează fișierul cu cheia, că nu ți-o mai poate da nimeni înapoi.')
        : L('This nick is registered.', 'Nick-ul e înregistrat.');
  }
  async function register() {
    if (busy || !token) return; busy = true; const n = me, had = keyFor(n); said.textContent = '';
    try {
      if (reg) { said.textContent = L('This nick is registered already.', 'Nick-ul e deja înregistrat.'); return; }
      const k = had || await make(n);
      if (!k) { said.textContent = L('This browser won\'t keep a key, maybe because the window is private. Nothing was registered.', 'Browserul ăsta nu păstrează cheia, poate că fereastra e privată. N-am înregistrat nimic.'); return; }
      await post('register', { key: k.pub, ...await prove('register', n, k) });
      said.textContent = L('Done, nobody else can use it now.', 'Gata, de acum nu-l mai ia nimeni.');
    } catch (e) {
      if (!had && e.status >= 400 && e.status < 500) forget(n); // a clear no. After anything else the key might be registered, so it stays
      said.textContent = e.message;
    } finally { busy = false; }
  }
  // the signature for a nick, if there's a key for it here
  const proof = async (n) => { const k = keyFor(n); return k ? prove('join', n, k) : {}; };
  function left(why) { token = null; me = ''; reg = false; bar.hidden = true; line.hidden = true; enter.hidden = false; said.textContent = why || ''; }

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
      const j = await post('join', { nick: n, asl, ...await proof(n) }); token = j.token; me = j.nick; store.set('nick', me); store.set('asl', asl); said.textContent = '';
      box.querySelector('.me').textContent = me; enter.hidden = true; line.hidden = false; tries = 0; listen(); line.querySelector('input').focus({ preventScroll: true });
    } catch (e) {
      said.textContent = e.status !== 401 ? e.message : keyFor(n) ? L('That nick is registered with another key.', 'Nick-ul ăsta e înregistrat cu altă cheie.')
        : L('That nick is registered. If it\'s yours, load its key file. If not, pick another.', 'Nick-ul ăsta e înregistrat. Dacă e al tău, încarcă fișierul cu cheia. Dacă nu, alege altul.');
    }
  }
  bar.children[1].addEventListener('click', register); bar.children[2].addEventListener('click', () => save(me));
  if (!can) file.parentElement.hidden = true;
  file.addEventListener('change', async () => {
    const f = file.files[0]; if (!f) return; const n = await load(f); file.value = '';
    if (n) { enter.nick.value = n; said.textContent = L(`The key for ${n} is in this browser now. You can join.`, `Cheia pentru ${n} e acum în browserul ăsta. Poți intra.`); } else said.textContent = L('That isn\'t a key file from here.', 'Ăsta nu e un fișier cu cheie de aici.');
  });
  enter.nick.value = store.get('nick', '') || 'praz' + (100 + Math.random() * 900 | 0); enter.asl.value = store.get('asl', '');
  enter.addEventListener('submit', (e) => { e.preventDefault(); join(enter.nick.value.trim(), enter.asl.value.trim()); });
  const old = []; let at = 0;
  line.addEventListener('submit', async (e) => {
    e.preventDefault(); const i = line.querySelector('input'), text = i.value.trim(); if (!text) return; i.value = ''; old.push(text); at = old.length; said.textContent = '';
    if (/^\/register\b/i.test(text)) { register(); return; }
    const to = text.match(/^\/nick\s+(\S+)$/i)?.[1];
    try { const j = await post('say', { text, ...(to ? await proof(to) : {}) }); if (j.notice) said.textContent = j.notice; if (/^\/(quit|part)/.test(text)) { left(L('You left.', 'Ieșiși.')); listen(); } } catch (err) { said.textContent = err.message; if (err.status === 403) left(err.message); else i.value ||= text; }
  });
  line.querySelector('input').addEventListener('keydown', (e) => {
    const i = e.target; if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); at = Math.max(0, Math.min(old.length, at + (e.key === 'ArrowUp' ? -1 : 1))); i.value = old[at] || ''; }
    if (e.key === 'Tab' && i.value) { const w = i.value.split(' ').pop().toLowerCase(), hit = w && [...nicks.children].map((l) => l.textContent.replace(/^[@+]/, '')).find((n) => n.toLowerCase().startsWith(w)); if (hit) { e.preventDefault(); i.value = i.value.slice(0, i.value.length - w.length) + hit + (i.value.includes(' ') ? ' ' : ': '); } }
  });
  nicks.addEventListener('dblclick', (e) => { const n = e.target.closest('li')?.textContent.replace(/^[@+]/, ''); if (n && token) { const i = line.querySelector('input'); i.value = `/slap ${n}`; i.focus(); } });
  new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { o.disconnect(); listen(); } }, { rootMargin: '300px' }).observe(box.parentElement);
}
