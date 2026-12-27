// The chat. One stream brings a line of JSON for everything that happens in every channel you're in.
// See server/chat.go and server/rooms.go.
import { L, store } from './site.js';
import { can, forget, keyFor, load, make, prove, save } from './nick.js';

const box = document.querySelector('[data-chat]');
if (box) {
  const $ = (q) => box.querySelector(q), logs = $('.logs'), nicks = $('.nicks'), chans = $('.chans'), topic = $('.topic'), enter = $('.enter'), line = $('.line'), typed = $('.line input'), said = $('.said'), sheet = $('.sheet'), menu = $('.menu'), down = document.querySelector('.chatdown');
  const page = location.pathname.endsWith('/chat'), touch = matchMedia('(pointer: coarse)').matches, title = document.title, small = matchMedia('(max-width: 760px)');
  const INK = ['#8c1530', '#24317f', '#1f5a44', '#6b3a2e', '#5b2a6e', '#2d62a8', '#8a5a00', '#8d3b78'];
  const ink = (n) => { let h = 0; for (const c of n.toLowerCase()) h = (h * 31 + c.charCodeAt(0)) >>> 0; return INK[h % INK.length]; };
  // the token lives as long as the browser tab, so a reload doesn't throw you out
  const tab = { get: () => { try { return sessionStorage.getItem('craiova:chat'); } catch { return null; } }, set: (v) => { try { v ? sessionStorage.setItem('craiova:chat', v) : sessionStorage.removeItem('craiova:chat'); } catch { /* private window */ } } };
  let token = tab.get(), me = '', stop = null, tries = 0, seen = false, reg = false, busy = false, cur = '', want = '', look = '', ignored = new Set(store.get('ignored', []));
  const rooms = new Map(); // name to { log, names, topic, last, unread, hot, ready, inv, priv, own }

  const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
  const btn = (text, go, cls = '') => { const b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', go); return b; };
  const tell = (s) => { said.textContent = s || ''; };
  const clock = (t) => new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Bucharest', hour: '2-digit', minute: '2-digit' }).format(t);
  const dayOf = new Intl.DateTimeFormat(L('en-GB', 'ro-RO'), { timeZone: 'Europe/Bucharest', weekday: 'long', day: 'numeric', month: 'long' });
  const link = (name, code) => `${location.origin}${location.pathname.startsWith('/ro/') ? '/ro' : ''}/chat#/${name}${code ? '/' + code : ''}`;
  const words = (text) => { // links are shown as they are, so what you see is where you go. #channels can be pressed
    const f = document.createDocumentFragment(); let at = 0;
    for (const m of text.matchAll(/https?:\/\/[^\s<>"']+[^\s<>"'.,;:!?)\]]|(?<![\w#/])#[a-z0-9][a-z0-9_-]{1,23}(?![\w-])/g)) {
      f.append(text.slice(at, m.index)); const a = el('a', '', m[0]), here = m[0].match(/^https?:\/\/[^/]+(?:\/ro)?\/chat(#\/[\w/-]+)$/);
      if (m[0][0] === '#') a.href = '#/' + m[0].slice(1); else if (here && new URL(m[0]).host === location.host) a.href = here[1]; else { a.href = m[0]; a.rel = 'nofollow ugc noopener noreferrer'; a.target = '_blank'; }
      f.append(a); at = m.index + m[0].length;
    }
    f.append(text.slice(at)); return f;
  };
  const nick = (n) => { const b = el('b', 'n', n); b.style.color = ink(n); return b; };

  // ---- channels
  function room(name) {
    let r = rooms.get(name); if (r) return r;
    r = { name, log: el('div', 'log'), names: [], topic: '', last: 0, unread: 0, hot: false, ready: false, stick: true, day: '' }; r.log.hidden = true; r.log.dataset.empty = L('Nobody has said anything yet. Go first.', 'N-a zis nimeni nimic încă. Începe tu.'); r.log.tabIndex = 0; r.log.setAttribute('role', 'log'); r.log.setAttribute('aria-label', L('Messages in #', 'Mesajele de pe #') + name);
    logs.append(r.log); rooms.set(name, r); return r;
  }
  function close(name) { const r = rooms.get(name); if (!r) return; r.log.remove(); rooms.delete(name); if (cur === name) go([...rooms.keys()][0] || ''); tabs(); remember(); if (token && !rooms.size) open('list'); }
  function go(name) {
    cur = name; const r = rooms.get(name); for (const o of rooms.values()) o.log.hidden = o !== r;
    if (r) { r.unread = 0; r.hot = false; if (r.stick) r.log.scrollTop = r.log.scrollHeight; if (token) store.set('room', name); } shut(); box.classList.remove('who'); tabs(); head();
  }
  function tabs() {
    chans.replaceChildren(...[...rooms.values()].map((r) => { const b = btn('#' + r.name, () => { go(r.name); if (!touch) typed.focus(); }, (r.unread ? 'new' : '') + (r.hot ? ' hot' : '')); if (r.name === cur) b.setAttribute('aria-current', 'true'); if (r.priv) b.append(el('i', '', L(' invite', ' invitație'))); if (r.unread) b.append(el('em', '', String(r.unread))); return b; }), btn('+', () => open('list'), 'add'));
    chans.lastChild.setAttribute('aria-label', L('More channels', 'Mai multe canale')); chans.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const n = [...rooms.values()].reduce((a, r) => a + r.unread, 0); if (page) document.title = n ? `(${n}) ${title}` : title;
  }
  function head() {
    const r = rooms.get(cur), mine = r?.names.find((u) => u.n === me); reg = !!mine?.reg;
    $('.where').textContent = r ? `#${r.name}` : L('no channel', 'niciun canal'); topic.replaceChildren(words(r?.topic || '')); menu.querySelector('[data-do=who]').textContent = `${r?.names.length || 0} ${L('here', 'aici')}`;
    menu.querySelector('[data-do=me]').textContent = me ? (reg ? '+' : '') + me : L('No nick', 'Fără nick'); $('.me').textContent = me; menu.querySelector('[data-do=me]').hidden = !token;
    nicks.replaceChildren(...(r?.names || []).map((u) => { const li = el('li', u.op ? 'op' : ''), b = btn((u.op ? '@' : u.reg ? '+' : '') + u.n, () => open('user', u.n)); b.title = [u.reg && L('registered', 'înregistrat'), u.asl].filter(Boolean).join(', '); li.append(b); return li; }));
  }
  const runs = () => !!rooms.get(cur)?.names.find((u) => u.n === me)?.op;
  function remember() { if (token) store.set('rooms', [...rooms.values()].map((r) => r.name + (r.inv ? '/' + r.inv : ''))); }

  // ---- what happens
  const ROWS = 1200, low = (r) => r.log.scrollHeight - r.log.scrollTop - r.log.clientHeight < 80; // the server keeps 1,000 messages, and this has comings and goings too
  function put(r, row, counts, hot) {
    const near = r.ready && low(r); r.log.append(row); while (r.log.children.length > ROWS) r.log.firstChild.remove(); if (!r.ready) return; // what was said before comes all at once, and measuring after each line is slow
    if (near) r.log.scrollTop = r.log.scrollHeight;
    if (counts && r.ready && (r.name !== cur || document.hidden)) { r.unread++; r.hot ||= hot; tabs(); }
  }
  const star = (r, e, cls, ...kids) => { const p = el('p', cls, el('time', '', `[${clock(e.t || Date.now())}] `), '* ', ...kids); if (e.k === 'me') p.dataset.n = e.n; put(r, p, e.k === 'me'); };
  function show(e) {
    if (e.k === 'ping') return;
    if (e.k === 'hi') {
      if (token && e.n) { me = e.n; enter.hidden = true; line.hidden = false; } const now = e.in || [];
      for (const n of [...rooms.keys()]) if (!now.includes(n)) { rooms.get(n).log.remove(); rooms.delete(n); } for (const n of now) { const r = room(n); r.stick = !r.last || n !== cur || low(r); r.ready = false; r.log.setAttribute('aria-busy', 'true'); }
      const next = [want, cur, token && store.get('room', ''), now[0]].find((n) => n && now.includes(n)) || ''; if (next === want) want = ''; go(next); return;
    }
    if (e.k === 'bye') { tab.set(null); left(L('You were put out by ', 'Fuși dat afară de ') + e.x); return; }
    if (e.k === 'note') { tell(e.x); const r = rooms.get(cur); if (r) star(r, e, 'out', L('Report: ', 'Raport: '), e.x); return; }
    if (e.k === 'out') { close(e.c); if (e.x) tell(e.x === 'closed' ? L(`#${e.c} was closed.`, `#${e.c} s-a închis.`) : L(`You were put out of #${e.c} by ${e.x}`, `Fuși dat afară de pe #${e.c} de ${e.x}`)); return; }
    const r = room(e.c);
    if (e.k === 'names') { Object.assign(r, { names: e.names, topic: e.x || '', inv: e.inv, priv: e.priv, own: e.own }); if (!r.ready) { r.ready = true; r.log.removeAttribute('aria-busy'); if (r.stick) r.log.scrollTop = r.log.scrollHeight; r.stick = true; } if (want === e.c) { want = ''; go(e.c); } else if (!cur) go(e.c); tabs(); if (cur === e.c) head(); remember(); return; }
    if (e.id && e.id <= r.last) return; r.last = e.id || r.last;
    const day = dayOf.format(e.t); if (e.t && day !== r.day) { r.day = day; put(r, el('p', 'day', day)); }
    const quiet = ignored.has(e.n?.toLowerCase());
    if (e.k === 'msg' && !quiet) { const hot = !!me && e.n !== me && e.x.toLowerCase().includes(me.toLowerCase()), p = el('p', hot ? 'ping' : '', el('time', '', `[${clock(e.t)}] `), '<', nick(e.n), '> ', words(e.x)); p.dataset.n = e.n; put(r, p, e.n !== me, hot); }
    if (e.k === 'me' && !quiet) star(r, e, 'act', nick(e.n), ' ', words(L(e.x, e.x.replace(/^slaps (\S+) around a bit with a large leek$/, 'îi trage una lui $1 cu un praz mare').replace(/^is /, 'e '))));
    if (e.k === 'join') star(r, e, 'in', nick(e.n), L(' has joined #', ' intră pe #') + e.c);
    if (e.k === 'part') star(r, e, 'out', nick(e.n), L(' has left #', ' ieși de pe #') + e.c);
    if (e.k === 'quit') star(r, e, 'out', nick(e.n), L(' has quit', ' plecă'), ` (${e.x})`);
    if (e.k === 'nick') { if (e.n === me) { me = e.x; store.set('nick', me); } star(r, e, 'in', nick(e.n), L(' is now known as ', ' e acum '), nick(e.x)); }
    if (e.k === 'reg') star(r, e, 'in', nick(e.n), L(' is registered, and nobody else can use it', ' e înregistrat și nu-l mai ia nimeni'));
    if (e.k === 'drop') star(r, e, 'in', nick(e.n), L(' is free for anyone again', ' e iar liber, îl ia cine vrea'));
    if (e.k === 'topic') star(r, e, 'in', nick(e.n), L(' changes topic to ', ' schimbă topicul în '), `'${e.x || ''}'`);
    if (e.k === 'ban') wipe(r, e.n);
    if (e.k === 'kick' || e.k === 'ban') star(r, e, 'out', nick(e.n), L(' was kicked by ', ' fu dat afară de '), e.x);
    if (e.k === 'clear') { r.log.replaceChildren(el('p', 'day', r.day)); star(r, e, 'in', L('The screen was wiped by ', 'Ecranul fu șters de '), nick(e.n)); }
  }
  const wipe = (r, n) => { for (const p of [...r.log.children]) if (p.dataset.n === n) p.remove(); };

  // ---- the panels that open over the messages
  let shown = '';
  function shut() { sheet.hidden = true; shown = ''; for (const b of menu.children) b.removeAttribute('aria-expanded'); }
  function open(what, who) {
    if (shown === what + (who || '')) { shut(); return; } shut(); box.classList.remove('who');
    if (!token && what !== 'list') { tell(L('Pick a nick and join first.', 'Alege un nick și intră întâi.')); if (!touch) enter.nick.focus(); return; }
    const bye = btn('×', () => { shut(); if (!touch) typed.focus(); }, 'x'); bye.setAttribute('aria-label', L('Close', 'Închide')); shown = what + (who || '');
    sheet.replaceChildren(bye, ...SHEET[what](who)); sheet.hidden = false; sheet.scrollTop = 0; menu.querySelector(`[data-do=${what}]`)?.setAttribute('aria-expanded', 'true'); if (!touch) (sheet.querySelector('input:not([readonly])') || sheet.querySelectorAll('button')[1] || bye).focus({ preventScroll: true });
  }
  const field = (label, name, extra = {}) => { const i = Object.assign(el('input'), { name, autocomplete: 'off', spellcheck: false, ...extra }), l = el('label', 'f', label, i); return l; };
  const SHEET = {
    list() {
      const ul = el('ul', 'rooms', el('li', '', L('Looking…', 'Mă uit…')));
      fetch('/api/chat/channels').then((r) => r.json()).then(({ channels }) => ul.replaceChildren(...channels.map((c) => {
        const inside = token && rooms.has(c.n), b = btn('#' + c.n, () => visit(c.n)); return el('li', '', b, el('span', '', `${c.u} ${c.u === 1 ? L('person', 'om') : L('people', 'oameni')}${inside ? L(', you too', ', și tu') : ''}`), el('p', '', c.x));
      }))).catch(() => ul.replaceChildren(el('li', '', L("The list isn't answering.", 'Lista nu răspunde.'))));
      return [el('h3', '', L('Channels', 'Canale')), ul, el('p', 'row', btn(L('Make your own', 'Fă-ți canalul tău'), () => open('make')))];
    },
    make() {
      const f = el('form', 'stack', field(L('Name', 'Nume'), 'name', { maxLength: 24, required: true, placeholder: 'fotbal' }), field(L("What it's about", 'Despre ce e'), 'topic', { maxLength: 160, placeholder: L('Tuesdays at 7', 'Marțea la 7') }));
      const pick = (v, on, a, b) => { const i = Object.assign(el('input'), { type: 'radio', name: 'kind', value: v, checked: on }); return el('label', 'kind', i, el('b', '', a), ' ', b); };
      f.append(pick('public', true, L('Open.', 'Deschis.'), L("It's in the list and anyone can walk in.", 'E în listă și intră oricine.')), pick('private', false, L('By invite.', 'Cu invitație.'), L("It isn't in the list. Whoever has the link gets in.", 'Nu e în listă. Intră cine are linkul.')));
      if (!reg) f.append(el('p', 'small', L(`This also registers ${me}, so the channel stays yours. Your browser keeps the key, there's no password.`, `Odată cu canalul se înregistrează și ${me}, ca să rămână al tău. Cheia o ține browserul, fără parolă.`)));
      const b = el('button', '', L('Make it', 'Fă-l')); f.append(el('p', 'row', b));
      const name = f.querySelector('[name=name]');
      name.addEventListener('input', () => { name.value = name.value.normalize('NFD').replace(/[\u0300-\u036f#]/g, '').toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9_-]/g, ''); });
      f.addEventListener('submit', async (e) => {
        e.preventDefault(); b.disabled = true; tell('');
        try { if (!reg && !(await register())) return; want = name.value; const j = await post('channels', { name: name.value, topic: f.querySelector('[name=topic]').value.trim(), private: f.querySelector('[name=kind]:checked').value === 'private' }); if (rooms.has(j.name)) go(j.name); setTimeout(() => { if (cur === j.name) open('invite'); }, 250); } catch (err) { want = ''; tell(err.message); } finally { b.disabled = false; }
      });
      return [el('h3', '', L('A new channel', 'Canal nou')), f];
    },
    invite() {
      const r = rooms.get(cur); if (!r) return [el('p', '', L('Go into a channel first.', 'Intră întâi pe un canal.'))];
      const url = link(r.name, r.inv), i = Object.assign(el('input'), { value: url, readOnly: true }); i.setAttribute('aria-label', L('Invite link', 'Link de invitație')); i.addEventListener('focus', () => i.select());
      const copy = btn(L('Copy the link', 'Copiază linkul'), async () => { try { await navigator.clipboard.writeText(url); copy.textContent = L('Copied', 'Copiat'); } catch { i.focus(); i.select(); } }), row = el('p', 'row', copy);
      if (navigator.share) row.append(btn(L('Share', 'Trimite'), () => navigator.share({ title: '#' + r.name, text: L(`Come to #${r.name} on craiova.dev`, `Hai pe #${r.name}, pe craiova.dev`), url }).catch(() => {})));
      const out = [el('h3', '', '#' + r.name), i, row, el('p', 'small', r.priv ? L("Whoever has this link gets in, so send it to people you know. It isn't a secret room. The server keeps its last 1,000 messages, and the site's operators can come in too.", 'Intră oricine are linkul, deci trimite-l cui cunoști. Nu e o cameră secretă. Serverul păstrează ultimele 1.000 de mesaje și pot intra și operatorii site-ului.') : L('This channel is open. The link goes straight to it.', 'Canalul e deschis. Linkul duce direct aici.'))];
      if (runs()) {
        const t = field(L('Topic', 'Topic'), 'topic', { maxLength: 160, value: r.topic }), f = el('form', 'stack', t, el('p', 'row', el('button', '', L('Change it', 'Schimbă-l')))); f.addEventListener('submit', (e) => { e.preventDefault(); speak('/topic ' + t.querySelector('input').value.trim()); shut(); }); out.push(f);
        if (r.own) {
          const again = (cmd) => async () => { await speak(cmd); setTimeout(() => { shut(); open('invite'); }, 300); }, row2 = el('p', 'row', btn(r.priv ? L('Open it to everyone', 'Deschide-l tuturor') : L('Make it invite only', 'Fă-l doar cu invitație'), again(r.priv ? '/public' : '/private')));
          if (r.priv) row2.append(btn(L('New link', 'Link nou'), again('/invite new'))); let sure = false; const end = btn(L('Close the channel', 'Închide canalul'), () => { if (!sure) { sure = true; end.textContent = L('Close it for good?', 'Îl închizi de tot?'); return; } speak('/close ' + r.name); shut(); }, 'bad'); row2.append(end); out.push(row2);
          if (r.priv) out.push(el('p', 'small', L('After a new link the old one stops working. The people who are in stay in.', 'După un link nou, cel vechi nu mai merge. Cine e înăuntru rămâne.')));
        }
      }
      out.push(el('p', 'row', btn(L('Leave ', 'Ieși de pe ') + '#' + r.name, () => { speak('/part'); shut(); }))); return out;
    },
    me() {
      const u = rooms.get(cur)?.names.find((q) => q.n === me), has = !!keyFor(me), out = [el('h3', '', me)];
      const f = el('form', 'stack', field('Nick', 'nick', { maxLength: 16, value: me, required: true }), field(L("A/S/L: what you're good at, what you can't resist, favourite place", 'A/S/L: atuu, slăbiciune, loc preferat'), 'asl', { maxLength: 40, value: u?.asl || '', placeholder: L('Go / coffee / Parcul Romanescu', 'Go / cafea / Parcul Romanescu') }), el('p', 'row', el('button', '', L('Save', 'Salvează'))));
      f.addEventListener('submit', async (e) => { e.preventDefault(); const n = f.querySelector('[name=nick]').value.trim(), a = f.querySelector('[name=asl]').value.trim(); if (n !== me) await speak('/nick ' + n); if (a && a !== u?.asl) { store.set('asl', a); await speak('/asl ' + a); } if (!said.textContent) shut(); }); out.push(f);
      if (can) {
        const row = el('p', 'row'); if (!reg) row.append(btn('/register', register)); if (reg && has) row.append(btn(L('Save the key file', 'Salvează cheia'), () => save(me)));
        out.push(el('p', 'small', !reg ? L('Anyone can take this nick after you leave. Register it and it only opens with your key. No password, no email.', 'Când ieși, nick-ul îl poate lua oricine. Înregistrează-l și merge doar cu cheia ta. Fără parolă, fără email.') : has ? L('This nick is yours. Save the key file, because nobody can get it back for you.', 'Nick-ul e al tău. Salvează fișierul cu cheia, că nu ți-o mai poate da nimeni înapoi.') : L('This nick is registered.', 'Nick-ul e înregistrat.')), row);
      }
      if (ignored.size) out.push(el('p', 'row', L('Ignored: ', 'Ignorați: '), ...[...ignored].map((n) => btn(n + ' ×', () => { ignore(n, false); shut(); open('me'); }))));
      out.push(el('p', 'row', btn(L('Leave the chat', 'Ieși din chat'), () => speak('/quit')))); return out;
    },
    user(n) {
      const u = rooms.get(cur)?.names.find((q) => q.n === n), out = [el('h3', '', n)]; if (u?.asl) out.push(el('p', '', u.asl)); if (n === me) return SHEET.me();
      const row = el('p', 'row', btn(L('Mention', 'Strigă-l'), () => { shut(); typed.value += (typed.value ? ' ' : '') + n + (typed.value ? ' ' : ': '); typed.focus(); }), btn('/slap', () => { shut(); speak('/slap ' + n); })), off = ignored.has(n.toLowerCase());
      if (n !== 'PrazServ') row.append(btn(off ? L('Stop ignoring', 'Nu-l mai ignora') : L('Ignore', 'Ignoră'), () => { ignore(n, !off); shut(); }));
      if (runs() && n !== 'PrazServ') row.append(btn('/kick', () => { shut(); speak('/kick ' + n); }, 'bad'), btn('/ban', () => { shut(); speak('/ban ' + n); }, 'bad')); out.push(row);
      if (n !== 'PrazServ') {
        const f = el('form', 'stack', field(L('Report them. What happened?', 'Raportează. Ce s-a întâmplat?'), 'why', { maxLength: 300, required: true }), el('p', 'small', L(`The operators get this and the last 20 lines of #${cur}. Nobody here is told.`, `Operatorii primesc asta și ultimele 20 de rânduri de pe #${cur}. Aici nu află nimeni.`)), el('p', 'row', el('button', 'bad', L('Send the report', 'Trimite raportul'))));
        f.addEventListener('submit', async (e) => { e.preventDefault(); try { await post('report', { channel: cur, nick: n, why: f.querySelector('input').value.trim() }); ignore(n, true); shut(); tell(L(`Sent. You also won't see ${n} from now on.`, `Trimis. De acum nici nu-l mai vezi pe ${n}.`)); } catch (err) { tell(err.message); } }); out.push(f);
      }
      return out;
    },
  };
  function ignore(n, on) { on ? ignored.add(n.toLowerCase()) : ignored.delete(n.toLowerCase()); store.set('ignored', [...ignored]); if (on) for (const r of rooms.values()) wipe(r, n); }
  const DO = { list: () => open('list'), make: () => open('make'), invite: () => open('invite'), me: () => open('me'), who: () => { shut(); box.classList.toggle('who'); } };
  menu.addEventListener('click', (e) => DO[e.target.closest('button')?.dataset.do]?.());
  logs.addEventListener('click', (e) => { const n = e.target.closest('b.n')?.textContent; if (n && token) open('user', n); });

  // ---- full screen. On a phone it's what's left above the keyboard
  const max = $('.max');
  function full(on) { box.classList.toggle('full', on); document.documentElement.classList.toggle('chatfull', on); max.textContent = on ? '×' : '□'; max.setAttribute('aria-label', on ? L('Leave full screen', 'Ieși din ecran complet') : L('Full screen', 'Ecran complet')); fitted(); }
  function fitted() {
    const v = visualViewport, r = rooms.get(cur), near = r && r.log.scrollHeight - r.log.scrollTop - r.log.clientHeight < 120; box.style.setProperty('--vh', `${v?.height || innerHeight}px`); box.style.setProperty('--vt', `${v?.offsetTop || 0}px`);
    document.documentElement.style.setProperty('--top', `${document.querySelector('.top')?.offsetHeight || 60}px`); if (near) r.log.scrollTop = r.log.scrollHeight;
  }
  max.addEventListener('click', () => full(!box.classList.contains('full'))); visualViewport?.addEventListener('resize', fitted); visualViewport?.addEventListener('scroll', fitted); addEventListener('resize', fitted); fitted();
  addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (!sheet.hidden) shut(); else if (box.classList.contains('full')) full(false); } if (e.altKey && /^[1-9]$/.test(e.key)) { const n = [...rooms.keys()][e.key - 1]; if (n) { e.preventDefault(); go(n); } } });
  document.addEventListener('visibilitychange', () => { const r = rooms.get(cur); if (!document.hidden && r?.unread) { r.unread = 0; r.hot = false; tabs(); } });

  // ---- coming and going
  function left(why) { token = null; tab.set(null); me = ''; reg = false; line.hidden = true; enter.hidden = false; shut(); full(false); tell(why); head(); }
  async function register() {
    if (busy || !token) return false; busy = true; const n = me, had = keyFor(n); tell('');
    try {
      if (reg) return true;
      const k = had || await make(n);
      if (!k) { tell(L("This browser won't keep a key, maybe because the window is private. Nothing was registered.", 'Browserul ăsta nu păstrează cheia, poate că fereastra e privată. N-am înregistrat nimic.')); return false; }
      await post('register', { key: k.pub, ...await prove('register', n, k) }); reg = true; if (shown === 'me') setTimeout(() => { shut(); open('me'); }, 250);
      tell(L('Done, nobody else can use it now.', 'Gata, de acum nu-l mai ia nimeni.')); return true;
    } catch (e) {
      if (!had && e.status >= 400 && e.status < 500) forget(n); // a clear no. After anything else the key might be registered, so it stays
      tell(e.message); return false;
    } finally { busy = false; }
  }
  // the signature for a nick, if there's a key for it here
  const proof = async (n) => { const k = keyFor(n); return k ? prove('join', n, k) : {}; };

  async function listen() {
    stop?.abort(); const mine = stop = new AbortController();
    try {
      const r = await fetch('/api/chat/stream' + (!token && look ? '?c=' + look : ''), { headers: { 'X-Chat-Have': [...rooms.values()].filter((r) => r.last).map((r) => r.name + ':' + r.last).join(), ...(token ? { 'X-Chat-Token': token, 'X-Lang': L('en', 'ro') } : {}) }, signal: mine.signal, cache: 'no-store' });
      if (r.status === 403 && token) { const was = me || store.get('nick', ''); left(); if (tries < 3 && was) { tries++; return join(was, store.get('asl', '')); } }
      if (!r.ok) throw new Error(r.status);
      box.hidden = false; down.hidden = true; if (!seen) { seen = true; fitted(); if (page && !token && !touch) enter.nick.focus({ preventScroll: true }); if (token && small.matches && page) full(true); }
      const read = r.body.pipeThrough(new TextDecoderStream()).getReader(); let rest = '';
      for (;;) { const { value, done } = await read.read(); if (done) break; rest += value; const rows = rest.split('\n'); rest = rows.pop(); for (const x of rows) if (x) show(JSON.parse(x)); tries = 0; }
    } catch (e) { if (mine.signal.aborted) return; if (!seen) { down.hidden = false; tries++; } }
    if (mine.signal.aborted) return;
    setTimeout(() => { if (stop === mine) listen(); }, Math.min(30000, 1000 * 2 ** tries) + Math.random() * 800); if (seen) tries = Math.min(5, tries + 1);
  }
  async function post(path, body) {
    const r = await fetch('/api/chat/' + path, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Lang': L('en', 'ro'), ...(token ? { 'X-Chat-Token': token } : {}) }, body: JSON.stringify(body) }), j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(j.error || L("The chat isn't answering.", 'Chatul nu răspunde.')), { status: r.status }); return j;
  }
  let invited = ''; // name or name/code, from a link
  async function join(n, asl) {
    try {
      const had = store.get('rooms', []), name = invited.split('/')[0], ask = [...had.filter((r) => r.split('/')[0] !== name || !invited), ...(invited ? [invited] : [])];
      const j = await post('join', { nick: n, asl, rooms: ask.length ? ask : ['craiova'], ...await proof(n) }); token = j.token; tab.set(token); me = j.nick; store.set('nick', me); if (asl) store.set('asl', asl);
      if (invited) want = name; tell(j.refused?.length ? L("Couldn't get into ", 'N-ai putut intra pe ') + j.refused.map((r) => '#' + r).join(', ') + L('. The link may be old.', '. Poate că linkul e vechi.') : ''); invited = ''; $('.enter button').textContent = L('Join', 'Intră');
      enter.hidden = true; line.hidden = false; tries = 0; listen(); if (small.matches) full(true); if (!touch) typed.focus({ preventScroll: true });
    } catch (e) {
      tell(e.status !== 401 ? e.message : keyFor(n) ? L('That nick is registered with another key.', 'Nick-ul ăsta e înregistrat cu altă cheie.')
        : L("That nick is registered. If it's yours, load its key file. If not, pick another.", 'Nick-ul ăsta e înregistrat. Dacă e al tău, încarcă fișierul cu cheia. Dacă nu, alege altul.'));
    }
  }
  // a channel somebody pressed, here or in a link
  async function visit(name, code = '') {
    shut(); if (rooms.has(name) && (token || look === name)) { go(name); return; }
    if (token) { want = name; await speak('/join ' + name + (code ? '/' + code : '')); if (!rooms.has(name)) setTimeout(() => { if (!rooms.has(name)) want = ''; }, 1500); return; }
    invited = name + (code ? '/' + code : ''); look = code ? '' : name; $('.enter button').textContent = '/join #' + name; if (seen) listen();
    if (code) tell(L(`You're invited to #${name}. Pick a nick and join.`, `Ești invitat pe #${name}. Alege un nick și intră.`));
  }
  // the invite is after the #, so it never gets to a server or a log
  function fromLink() { const m = location.hash.match(/^#\/([a-z0-9][a-z0-9_-]{1,23})(?:\/([\w-]{6,40}))?$/); if (!m) return; history.replaceState(null, '', location.pathname + location.search); visit(m[1], m[2]); }
  addEventListener('hashchange', fromLink);

  const file = $('.keyfile input'); if (!can) file.parentElement.hidden = true;
  file.addEventListener('change', async () => {
    const f = file.files[0]; if (!f) return; const n = await load(f); file.value = '';
    if (n) { enter.nick.value = n; tell(L(`The key for ${n} is in this browser now. You can join.`, `Cheia pentru ${n} e acum în browserul ăsta. Poți intra.`)); } else tell(L("That isn't a key file from here.", 'Ăsta nu e un fișier cu cheie de aici.'));
  });
  enter.nick.value = store.get('nick', '') || 'praz' + (100 + Math.random() * 900 | 0); enter.asl.value = store.get('asl', '');
  enter.addEventListener('submit', (e) => { e.preventDefault(); join(enter.nick.value.trim(), enter.asl.value.trim()); });
  async function speak(text) {
    tell(''); if (/^\/register\b/i.test(text)) return register(); if (/^\/(create|new)\b/i.test(text)) return open('make');
    const who = text.match(/^\/(ignore|report)\s+(\S+)/i); if (who) return who[1].toLowerCase() === 'report' ? open('user', who[2]) : ignore(who[2], !ignored.has(who[2].toLowerCase()));
    const to = text.match(/^\/nick\s+(\S+)$/i)?.[1], into = text.match(/^\/join\s+#?([\w-]+)/i)?.[1]; if (into) { want = into.toLowerCase(); if (rooms.has(want)) { go(want); want = ''; return; } }
    try { const j = await post('say', { text, channel: cur, ...(to ? await proof(to) : {}) }); if (/^\/quit\b/i.test(text)) { left(L('You left.', 'Ieșiși.')); listen(); return true; } if (j.notice) tell(j.notice); return !j.notice; } catch (err) { tell(err.message); if (err.status === 403) left(err.message); return false; }
  }
  const old = []; let at = 0;
  line.addEventListener('submit', async (e) => { e.preventDefault(); const text = typed.value.trim(); if (!text) return; typed.value = ''; old.push(text); at = old.length; if (await speak(text) === false && text[0] !== '/' && token) typed.value ||= text; });
  typed.addEventListener('keydown', (e) => {
    const i = typed; if (!e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); at = Math.max(0, Math.min(old.length, at + (e.key === 'ArrowUp' ? -1 : 1))); i.value = old[at] || ''; }
    if (e.key === 'Tab' && i.value) { const w = i.value.split(' ').pop().toLowerCase(), hit = w && (rooms.get(cur)?.names || []).map((u) => u.n).find((n) => n.toLowerCase().startsWith(w)); if (hit) { e.preventDefault(); i.value = i.value.slice(0, i.value.length - w.length) + hit + (i.value.includes(' ') ? ' ' : ': '); } }
  });
  head(); fromLink();
  new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { o.disconnect(); listen(); } }, { rootMargin: '300px' }).observe(box.parentElement);
}
