// The cabinet every game runs in: size, clock, input, sound, the panel and the leaderboard.
// A game exports size(tall), and make(machine) with start(), step(), draw(g) and press(what).
import { L, store } from './site.js';
import { machine } from './machine.js';
import { paint } from './kilim.js';

const cab = document.querySelector('.cabinet'), id = cab.dataset.game, stage = cab.querySelector('.stage'), canvas = stage.querySelector('canvas');
const panel = stage.querySelector('.panel'), out = cab.querySelector('.score output'), board = cab.querySelector('.board'), g = canvas.getContext('2d');
const game = await import(`./games/${id}.js`);

const touch = matchMedia('(pointer: coarse)').matches;
let m, wide = 0, result = false; // wide is the window the stage was fitted to
let audio, muted = store.get('muted', false);
function beep(notes, len = .07, type = 'square') {
  if (muted) return;
  try {
    audio ||= new AudioContext(); if (audio.state === 'suspended') audio.resume(); // phones stop it after a call
    [].concat(notes).forEach((f, i) => {
      const o = audio.createOscillator(), a = audio.createGain(), at = audio.currentTime + i * len;
      o.type = type; o.frequency.value = f; a.gain.setValueAtTime(.045, at); a.gain.exponentialRampToValueAtTime(.0005, at + len);
      o.connect(a).connect(audio.destination); o.start(at); o.stop(at + len);
    });
  } catch { /* no sound here */ }
}
const sound = document.createElement('button'); sound.type = 'button'; sound.className = 'sound';
const soundText = () => { sound.textContent = muted ? L('Sound is off', 'Sunetul e oprit') : L('Sound is on', 'Sunetul e pornit'); };
sound.addEventListener('click', () => { muted = !muted; store.set('muted', muted); soundText(); beep(660); }); soundText();
const tools = document.createElement('div'); tools.className = 'switches'; tools.append(sound); cab.querySelector('.titlebar').insertBefore(tools, cab.querySelector('.score'));
// a game can have switches of its own, like bigger text. They're remembered.
for (const [key, [on, off]] of Object.entries(game.switches || {})) {
  const b = document.createElement('button'); b.type = 'button'; b.className = 'sound'; const show = () => { b.textContent = L(...(m[key] ? off : on)); stage.classList.toggle(key, !!m[key]); };
  b.addEventListener('pointerdown', (e) => e.preventDefault()); // or the phone's keyboard closes in the middle of a game
  b.addEventListener('click', () => { m[key] = !m[key]; store.set(key, m[key]); show(); if (running && play.typing) stage.querySelector('.typing input')?.focus({ preventScroll: true }); if (!running) play.draw(g); });
  tools.prepend(b); queueMicrotask(show);
}

// How big a stitch can be. When there's a keyboard on the screen, only what's left above it counts.
function scale(w, h) {
  const room = cab.querySelector('.play').clientWidth, side = innerWidth >= 1000 ? 272 : 0, tall = room < 620, px = devicePixelRatio || 1, over = play?.typing && running && touch || innerHeight < 420;
  const high = over ? Math.max(170, (visualViewport?.height || innerHeight) - 12) : Math.max(300, innerHeight - (tall ? 170 : 190));
  // whole device pixels to a stitch, or the weave turns to moiré
  return Math.max(1, Math.floor(Math.min((room - side) / w, high / h) * px)) / px;
}
function stretch() { const s = scale(m.w, m.h); m.s = s; stage.style.width = m.w * s + 'px'; stage.style.height = m.h * s + 'px'; stage.style.setProperty('--s', s + 'px'); }
function fit() {
  wide = innerWidth;
  const [w, h] = game.size(cab.querySelector('.play').clientWidth < 620, touch);
  m = machine(g, [w, h], { stage, beep, onScore: (n) => { out.textContent = n; }, onOver: () => { beep([220, 165, 110], .13); setTimeout(finish, 700); } });
  for (const key of Object.keys(game.switches || {})) m[key] = store.get(key, false);
  canvas.width = w; canvas.height = h; stretch();
}

let from = null, play, running = false, acc = 0, last = 0;
function tick(now) {
  if (!running) return;
  acc += Math.min(120, now - last); last = now; let drew = false;
  while (acc >= 1000 / 60) { acc -= 1000 / 60; drew = true; m.t++; play.step(); }
  if (drew) play.draw(g);
  requestAnimationFrame(tick);
}
function begin() {
  if (innerWidth !== wide) fit(); // the phone was turned while the score was up
  result = false; panel.hidden = true; stage.classList.add('live'); m.ended = false; m.t = 0; m.score = 0; out.textContent = 0; m.keys.clear(); m.mx = null;
  play = game.make(m); running = true; if (play.typing) stretch(); play.start(); last = performance.now(); acc = 0; if (!play.typing) canvas.focus({ preventScroll: true }); if (touch && !play.typing) stage.scrollIntoView({ block: 'nearest', behavior: 'instant' }); // on a short phone the buttons would be off the screen
  beep([330, 440, 660]); requestAnimationFrame(tick);
}
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

// what the server says no with, for the Romanian page
const WHY = L({}, { "that score can't be right": 'Scorul ăsta nu poate fi adevărat.', 'pick another three letters': 'Alege alte trei litere.', 'the name is three letters or digits': 'Numele are trei litere sau cifre.', "that's a lot of scores, try again in an hour": 'Prea multe scoruri într-o oră, mai încearcă mai târziu.' });
async function finish() {
  running = false; result = true; stage.classList.remove('live'); play.stop?.(); stretch(); const score = m.score;
  const best = store.get('best:' + id, 0); if (score > best) store.set('best:' + id, score);
  panel.replaceChildren(el('p', { className: 'big', textContent: `${score} ${cab.dataset.unit}` }), el('p', { textContent: m.why }));
  if (score > best && best) panel.append(el('p', { textContent: L(`Your best so far was ${best}.`, `Recordul tău era ${best}.`) }));
  panel.hidden = false; mine = null;
  const b = el('button', { type: 'button', className: 'btn', textContent: L('Play again', 'Încă o dată') }); b.addEventListener('click', () => { ready(); begin(); });
  let ready = () => null; // saves the score if there's a name in the box and it hasn't gone yet
  if (score > 0) {
    const input = el('input', { maxLength: 3, value: store.get('name', ''), autocomplete: 'off', spellcheck: false, required: true, pattern: '[A-Za-z0-9]{3}' });
    const send = el('button', { className: 'btn', textContent: L('Save score', 'Salvează scorul') }), note = el('p');
    const form = el('form', { className: 'initials' }, el('label', {}, L('Three letters', 'Trei litere'), input), send);
    let sent = false; note.setAttribute('role', 'status');
    const named = () => /^[A-Za-z0-9]{3}$/.test(input.value) && !sent, label = () => { b.textContent = named() ? L('Save and play again', 'Salvează și încă o dată') : L('Play again', 'Încă o dată'); };
    const save = async () => {
      const row = { game: id, name: input.value.toUpperCase(), score }; sent = true; send.disabled = true; store.set('name', row.name); label();
      try {
        const j = await post(row); mine = row; show(j.top); note.textContent = j.rank ? L(`Saved. You're number ${j.rank}.`, `Salvat. Ești pe locul ${j.rank}.`) : L('Not enough for the table this time.', 'De data asta n-ajunge pentru clasament.'); form.remove();
      } catch (err) {
        if (err.kept) { note.textContent = L("The server isn't answering. The score is kept here and goes in next time you open a game.", 'Serverul nu răspunde. Scorul rămâne aici și se trimite data viitoare când deschizi un joc.'); form.remove(); return; }
        note.textContent = L("It wasn't saved. ", 'Nu s-a salvat. ') + (WHY[err.message] || err.message); sent = false; send.disabled = false; label();
      }
    };
    input.addEventListener('input', () => { input.value = input.value.normalize('NFD').replace(/[^A-Za-z0-9]/g, ''); label(); });
    form.addEventListener('submit', (e) => { e.preventDefault(); if (named()) save(); });
    ready = () => { if (named()) save(); }; setTimeout(label);
    panel.append(form, note);
  }
  const row = el('div', { className: 'after' }, b);
  if (play.keepsake && score > 0) { // some games leave you with something to take home
    const cloth = play.keepsake(), keep = el('button', { type: 'button', className: 'btn quiet', textContent: L('Keep the carpet', 'Ia scoarța acasă') });
    keep.addEventListener('click', () => paint(document.createElement('canvas'), cloth, 14).toBlob((f) => { const a = el('a', { href: URL.createObjectURL(f), download: `scoarta-${score}.png` }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }));
    row.append(keep);
  }
  panel.append(row); // whoever is still tapping or mashing Space shouldn't restart by accident, and a phone shouldn't throw its keyboard up
  panel.classList.add('settling'); setTimeout(() => { panel.classList.remove('settling'); if (result) (!touch && panel.querySelector('input') || b).focus({ preventScroll: true }); }, 450);
}
// Leaving the tab, a call or Esc stops the clock until you say so.
let paused = false;
function pause() {
  if (!running || m.ended) return; running = false; paused = true; stage.classList.remove('live'); m.keys.clear(); from = null; play.touch?.('off');
  const go = el('button', { type: 'button', className: 'btn', textContent: L('Carry on', 'Mai departe') });
  go.addEventListener('click', () => { paused = false; panel.hidden = true; stage.classList.add('live'); running = true; last = performance.now(); acc = 0; (stage.querySelector('.typing input') || canvas).focus({ preventScroll: true }); requestAnimationFrame(tick); });
  panel.replaceChildren(el('p', { className: 'big', textContent: L('Paused', 'Pauză') }), go); panel.hidden = false; if (!document.hidden) go.focus({ preventScroll: true });
}

// Sends a score, and tries again when the server is restarting. If it still can't, the score waits here.
async function post(row, tries = 3) {
  for (let i = 0; i < tries; i++) {
    if (i) await new Promise((r) => setTimeout(r, 900 * i));
    const r = await fetch('/api/scores', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(row) }).catch(() => null);
    if (r?.ok) return r.json();
    if (r && r.status < 500 && r.status !== 429) throw new Error((await r.json().catch(() => ({}))).error || r.status);
    if (r?.status === 429) break;
  }
  store.set('owed', [...store.get('owed', []), row].slice(-10)); throw Object.assign(new Error('kept'), { kept: true });
}
let mine = null; // the score you just saved, so it stays marked
function show(top) {
  const yours = mine && top.find((s) => s.name === mine.name && s.score === mine.score), ol = board.querySelector('ol'); ol.replaceChildren(...top.map((s) => el('li', { className: s === yours ? 'you' : '' }, el('span', { textContent: s.name }), el('span', { textContent: s.score }))));
  board.querySelector('.note').textContent = top.length ? '' : L('Nobody yet. First place is free.', 'Încă nimeni. Locul întâi e liber.');
}
// Somebody else might have just got a high score, so look again now and then while nobody's playing.
let loaded = false;
async function refresh() {
  try { const r = await fetch('/api/scores?game=' + id); if (!r.ok) throw 0; const j = await r.json(); show(j[id]); loaded = true; } catch {
    if (loaded) return; const best = store.get('best:' + id, 0); board.querySelector('.note').textContent = L(`The leaderboard isn't answering right now. Your best is ${best}.`, `Clasamentul nu răspunde acum. Recordul tău e ${best}.`);
  }
}
const owed = store.get('owed', []); if (owed.length) { store.set('owed', []); for (const row of owed) await post(row, 1).catch(() => {}); }
refresh(); setInterval(() => { if (!running && !document.hidden) refresh(); }, 20000);

const NAMES = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', a: 'left', d: 'right', w: 'up', s: 'down', ' ': 'fire', Enter: 'fire' }, MORE = { x: 'one', c: 'two', j: 'fire', k: 'one', l: 'two' }; // the second lot is for games with more to press
addEventListener('keydown', (e) => { if (e.key === 'Escape' && running) { pause(); return; } if (!running || play.typing || e.ctrlKey || e.metaKey || /^(INPUT|BUTTON)$/.test(e.target.tagName) || e.target.closest('dialog')) return; const k = NAMES[e.key] || play.more && MORE[e.key.toLowerCase()]; if (!k) return; e.preventDefault(); if (!e.repeat) { m.keys.add(k); play.press?.(k); } });
addEventListener('keyup', (e) => m.keys.delete(NAMES[e.key]));
addEventListener('blur', () => m.keys.clear());
function finger(kind, e) { const r = canvas.getBoundingClientRect(); play.touch(kind, e.pointerId, (e.clientX - r.left) / m.s, (e.clientY - r.top) / m.s, e.pointerType); }
stage.addEventListener('pointerdown', (e) => {
  if (!running || e.target.closest('input')) return;
  if (play.touch) { e.preventDefault(); finger('down', e); return; } // a game that follows every finger by itself
  if (play.hold) { e.preventDefault(); m.keys.add('fire'); play.press('fire'); return; } // some things only happen while you hold
  if (play.tap) { const r = canvas.getBoundingClientRect(); play.tap((e.clientX - r.left) / m.s, (e.clientY - r.top) / m.s); return; }
  const r = canvas.getBoundingClientRect(); from = { x: e.clientX, y: e.clientY, used: false }; m.mx = (e.clientX - r.left) / m.s; if (play.lean) { m.keys.clear(); m.keys.add(e.clientX - r.left < r.width / 2 ? 'left' : 'right'); }
});
addEventListener('pointermove', (e) => { if (running && play.touch) { finger('move', e); return; } if (running && play.drag && (from || e.pointerType === 'mouse')) m.mx = (e.clientX - canvas.getBoundingClientRect().left) / m.s; if (running && from && play.lean) { const r = canvas.getBoundingClientRect(); m.keys.clear(); m.keys.add(e.clientX - r.left < r.width / 2 ? 'left' : 'right'); } if (!from || play.drag || from.used || !running) return; const dx = e.clientX - from.x, dy = e.clientY - from.y; if (Math.max(Math.abs(dx), Math.abs(dy)) > 22 && !play.lean) { play.press?.(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up'); from = { x: e.clientX, y: e.clientY, used: false, moved: true }; } });
addEventListener('pointerup', (e) => { if (play?.touch) finger('up', e); if (play?.hold) m.keys.delete('fire'); if (from && running && !from.moved && !play.lean) play.press?.('fire'); from = null; if (play?.lean) m.keys.clear(); });
addEventListener('pointercancel', (e) => { from = null; if (play?.touch) finger('up', e); if (play?.lean || play?.hold) m.keys.clear(); });
stage.addEventListener('contextmenu', (e) => { if (running && (play.hold || play.touch)) e.preventDefault(); }); // a long press on a phone
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); else refresh(); last = performance.now(); });
// the keyboard came up over the box you type in, so shrink the stage to what's left and bring it into view
visualViewport?.addEventListener('resize', () => { if (running && play.typing) { stretch(); stage.scrollIntoView({ block: 'start', behavior: 'instant' }); } });
// Typing your initials opens the phone's keyboard, and that's a resize. It mustn't touch the game
// that just ended, and neither should an address bar sliding away.
addEventListener('resize', () => { if (running || result || paused) { if (innerWidth !== wide && !paused) stretch(); return; } if (innerWidth === wide && touch) return; fit(); idle(); });

function idle() { m.demo = true; play = game.make(m); play.start(); for (let i = 0; i < 30; i++) { m.t++; play.step(); } play.draw(g); m.score = 0; out.textContent = 0; m.ended = false; m.demo = false; }
fit(); const quiet = muted; muted = true; idle(); muted = quiet;
panel.querySelector('.start').addEventListener('click', begin);
