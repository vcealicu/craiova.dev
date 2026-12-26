// The cabinet every game runs in: size, clock, input, sound, the panel and the leaderboard.
// A game exports size(tall), and make(machine) with start(), step(), draw(g) and press(what).
import { L, store } from './site.js';
import { machine } from './machine.js';
import { paint } from './kilim.js';

const cab = document.querySelector('.cabinet'), id = cab.dataset.game, stage = cab.querySelector('.stage'), canvas = stage.querySelector('canvas');
const panel = stage.querySelector('.panel'), out = cab.querySelector('.score output'), board = cab.querySelector('.board'), g = canvas.getContext('2d');
const game = await import(`./games/${id}.js`);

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
cab.querySelector('.titlebar').insertBefore(sound, cab.querySelector('.score'));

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
  const [w, h] = game.size(cab.querySelector('.play').clientWidth < 620);
  m = machine(g, [w, h], { stage, beep, onScore: (n) => { out.textContent = n; }, onOver: () => { beep([220, 165, 110], .13); setTimeout(finish, 700); } });
  canvas.width = w; canvas.height = h; stretch();
}

const touch = matchMedia('(pointer: coarse)').matches;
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
  play = game.make(m); running = true; if (play.typing) stretch(); play.start(); last = performance.now(); acc = 0; if (!play.typing) canvas.focus({ preventScroll: true });
  beep([330, 440, 660]); requestAnimationFrame(tick);
}
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
function again(label) { const b = el('button', { type: 'button', className: 'btn', textContent: label }); b.addEventListener('click', begin); return b; }

// what the server says no with, for the Romanian page
const WHY = L({}, { "that score can't be right": 'Scorul ăsta nu poate fi adevărat.', 'pick another three letters': 'Alege alte trei litere.', 'the name is three letters or digits': 'Numele are trei litere sau cifre.', "that's a lot of scores, try again in an hour": 'Prea multe scoruri într-o oră, mai încearcă mai târziu.' });
async function finish() {
  running = false; result = true; stage.classList.remove('live'); play.stop?.(); stretch(); const score = m.score;
  const best = store.get('best:' + id, 0); if (score > best) store.set('best:' + id, score);
  panel.replaceChildren(el('p', { className: 'big', textContent: `${score} ${cab.dataset.unit}` }), el('p', { textContent: m.why }));
  if (score > best && best) panel.append(el('p', { textContent: L(`Your best so far was ${best}.`, `Recordul tău era ${best}.`) }));
  panel.hidden = false;
  if (score > 0 && online) {
    const input = el('input', { maxLength: 3, value: store.get('name', ''), autocomplete: 'off', spellcheck: false, required: true, pattern: '[A-Za-z0-9]{3}' });
    const send = el('button', { className: 'btn', textContent: L('Save score', 'Salvează scorul') }), note = el('p');
    const form = el('form', { className: 'initials' }, el('label', {}, L('Three letters', 'Trei litere'), input), send);
    note.setAttribute('role', 'status');
    form.addEventListener('submit', async (e) => {
      e.preventDefault(); send.disabled = true; const name = input.value.toUpperCase();
      try {
        const r = await fetch('/api/scores', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ game: id, name, score }) }), j = await r.json();
        if (!r.ok) throw new Error(j.error);
        store.set('name', name); show(j.top, j.rank); note.textContent = j.rank ? L(`Saved. You're number ${j.rank}.`, `Salvat. Ești pe locul ${j.rank}.`) : L("Not enough for the table this time.", 'De data asta n-ajunge pentru clasament.'); form.remove();
      } catch (err) { note.textContent = L("It wasn't saved. ", 'Nu s-a salvat. ') + (WHY[err.message] || err.message); send.disabled = false; }
    });
    panel.append(form, note);
  }
  const b = again(L('Play again', 'Încă o dată')), row = el('div', { className: 'after' }, b);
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
  if (!running || m.ended) return; running = false; paused = true; stage.classList.remove('live'); m.keys.clear(); from = null;
  const go = el('button', { type: 'button', className: 'btn', textContent: L('Carry on', 'Mai departe') });
  go.addEventListener('click', () => { paused = false; panel.hidden = true; stage.classList.add('live'); running = true; last = performance.now(); acc = 0; (stage.querySelector('.typing input') || canvas).focus({ preventScroll: true }); requestAnimationFrame(tick); });
  panel.replaceChildren(el('p', { className: 'big', textContent: L('Paused', 'Pauză') }), go); panel.hidden = false; if (!document.hidden) go.focus({ preventScroll: true });
}

let online = false;
function show(top, mine) {
  const ol = board.querySelector('ol'); ol.replaceChildren(...top.map((s, i) => el('li', { className: i + 1 === mine ? 'you' : '' }, el('span', { textContent: s.name }), el('span', { textContent: s.score }))));
  board.querySelector('.note').textContent = top.length ? '' : L('Nobody yet. First place is free.', 'Încă nimeni. Locul întâi e liber.');
}
fetch('/api/scores?game=' + id).then((r) => (r.ok ? r.json() : Promise.reject())).then((j) => { online = true; show(j[id]); }).catch(() => {
  const best = store.get('best:' + id, 0); board.querySelector('.note').textContent = L(`The leaderboard isn't answering, so it's just you. Your best is ${best}.`, `Clasamentul nu răspunde, așa că ești singur. Recordul tău e ${best}.`);
});

const NAMES = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', a: 'left', d: 'right', w: 'up', s: 'down', ' ': 'fire', Enter: 'fire' };
addEventListener('keydown', (e) => { if (e.key === 'Escape' && running) { pause(); return; } if (!running || play.typing || e.ctrlKey || e.metaKey || /^(INPUT|BUTTON)$/.test(e.target.tagName) || e.target.closest('dialog')) return; const k = NAMES[e.key]; if (!k) return; e.preventDefault(); if (!e.repeat) { m.keys.add(k); play.press?.(k); } });
addEventListener('keyup', (e) => m.keys.delete(NAMES[e.key]));
addEventListener('blur', () => m.keys.clear());
stage.addEventListener('pointerdown', (e) => {
  if (!running || e.target.closest('input')) return;
  if (play.tap) { const r = canvas.getBoundingClientRect(); play.tap((e.clientX - r.left) / m.s, (e.clientY - r.top) / m.s); return; }
  const r = canvas.getBoundingClientRect(); from = { x: e.clientX, y: e.clientY, used: false }; m.mx = (e.clientX - r.left) / m.s; if (play.lean) { m.keys.clear(); m.keys.add(e.clientX - r.left < r.width / 2 ? 'left' : 'right'); }
});
addEventListener('pointermove', (e) => { if (running && play.drag && (from || e.pointerType === 'mouse')) m.mx = (e.clientX - canvas.getBoundingClientRect().left) / m.s; if (running && from && play.lean) { const r = canvas.getBoundingClientRect(); m.keys.clear(); m.keys.add(e.clientX - r.left < r.width / 2 ? 'left' : 'right'); } if (!from || play.drag || from.used || !running) return; const dx = e.clientX - from.x, dy = e.clientY - from.y; if (Math.max(Math.abs(dx), Math.abs(dy)) > 22 && !play.lean) { play.press?.(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up'); from = { x: e.clientX, y: e.clientY, used: false, moved: true }; } });
addEventListener('pointerup', () => { if (from && running && !from.moved && !play.lean) play.press?.('fire'); from = null; if (play?.lean) m.keys.clear(); });
addEventListener('pointercancel', () => { from = null; if (play?.lean) m.keys.clear(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); last = performance.now(); });
// the keyboard came up over the box you type in, so shrink the stage to what's left and bring it into view
visualViewport?.addEventListener('resize', () => { if (running && play.typing) { stretch(); stage.scrollIntoView({ block: 'start', behavior: 'instant' }); } });
// Typing your initials opens the phone's keyboard, and that's a resize. It mustn't touch the game
// that just ended, and neither should an address bar sliding away.
addEventListener('resize', () => { if (running || result || paused) { if (innerWidth !== wide && !paused) stretch(); return; } if (innerWidth === wide && touch) return; fit(); idle(); });

function idle() { m.demo = true; play = game.make(m); play.start(); for (let i = 0; i < 30; i++) { m.t++; play.step(); } play.draw(g); m.score = 0; out.textContent = 0; m.ended = false; m.demo = false; }
fit(); const quiet = muted; muted = true; idle(); muted = quiet;
panel.querySelector('.start').addEventListener('click', begin);
