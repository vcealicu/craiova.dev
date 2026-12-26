// The cabinet every game runs in: size, clock, input, sound, the panel and the leaderboard.
// A game exports size(tall), and make(machine) with start(), step(), draw(g) and press(what).
import { L, store } from './site.js';
import { machine } from './machine.js';

const cab = document.querySelector('.cabinet'), id = cab.dataset.game, stage = cab.querySelector('.stage'), canvas = stage.querySelector('canvas');
const panel = stage.querySelector('.panel'), out = cab.querySelector('.score output'), board = cab.querySelector('.board'), g = canvas.getContext('2d');
const game = await import(`./games/${id}.js`);

let m;
let audio, muted = store.get('muted', false);
function beep(notes, len = .07, type = 'square') {
  if (muted) return;
  try {
    audio ||= new AudioContext();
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

function fit() {
  const room = cab.querySelector('.play').clientWidth, side = innerWidth >= 1000 ? 272 : 0, tall = room < 620;
  const [w, h] = game.size(tall), px = devicePixelRatio || 1;
  // whole device pixels to a stitch, or the weave turns to moiré
  const s = Math.max(1, Math.floor(Math.min((room - side) / w, Math.max(300, innerHeight - (tall ? 170 : 190)) / h) * px)) / px;
  m = machine(g, [w, h], { s, stage, beep, onScore: (n) => { out.textContent = n; }, onOver: () => { beep([220, 165, 110], .13); setTimeout(finish, 700); } });
  canvas.width = w; canvas.height = h; stage.style.width = w * s + 'px'; stage.style.height = h * s + 'px'; stage.style.setProperty('--s', s + 'px');
}

let play, running = false, acc = 0, last = 0;
function tick(now) {
  if (!running) return;
  acc += Math.min(120, now - last); last = now; let drew = false;
  while (acc >= 1000 / 60) { acc -= 1000 / 60; drew = true; m.t++; play.step(); }
  if (drew) play.draw(g);
  requestAnimationFrame(tick);
}
function begin() {
  panel.hidden = true; m.ended = false; m.t = 0; m.score = 0; out.textContent = 0; m.keys.clear(); m.mx = null;
  play = game.make(m); play.start(); running = true; last = performance.now(); acc = 0; if (!play.typing) canvas.focus({ preventScroll: true });
  beep([330, 440, 660]); requestAnimationFrame(tick);
}
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
function again(label) { const b = el('button', { type: 'button', className: 'btn', textContent: label }); b.addEventListener('click', begin); return b; }

async function finish() {
  running = false; play.stop?.();
  const best = store.get('best:' + id, 0); if (m.score > best) store.set('best:' + id, m.score);
  panel.replaceChildren(el('p', { className: 'big', textContent: `${m.score} ${cab.dataset.unit}` }), el('p', { textContent: m.why }));
  if (m.score > best && best) panel.append(el('p', { textContent: L(`Your best so far was ${best}.`, `Recordul tău era ${best}.`) }));
  panel.hidden = false;
  if (m.score > 0 && online) {
    const input = el('input', { maxLength: 3, value: store.get('name', ''), autocomplete: 'off', spellcheck: false, required: true, pattern: '[A-Za-z0-9]{3}' });
    const send = el('button', { className: 'btn', textContent: L('Save score', 'Salvează scorul') }), note = el('p');
    const form = el('form', { className: 'initials' }, el('label', {}, L('Three letters', 'Trei litere'), input), send);
    note.setAttribute('role', 'status');
    form.addEventListener('submit', async (e) => {
      e.preventDefault(); send.disabled = true; const name = input.value.toUpperCase(), score = m.score;
      try {
        const r = await fetch('/api/scores', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ game: id, name, score }) }), j = await r.json();
        if (!r.ok) throw new Error(j.error);
        store.set('name', name); show(j.top, j.rank); note.textContent = j.rank ? L(`Saved. You're number ${j.rank}.`, `Salvat. Ești pe locul ${j.rank}.`) : L("Not enough for the table this time.", 'De data asta n-ajunge pentru clasament.'); form.remove();
      } catch (err) { note.textContent = L("It wasn't saved: ", 'Nu s-a salvat: ') + err.message; send.disabled = false; }
    });
    panel.append(form, note);
  }
  const b = again(L('Play again', 'Încă o dată')); panel.append(b); (panel.querySelector('input') || b).focus({ preventScroll: true });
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
addEventListener('keydown', (e) => { if (!running || play.typing || e.ctrlKey || e.metaKey || /^(INPUT|BUTTON)$/.test(e.target.tagName) || e.target.closest('dialog')) return; const k = NAMES[e.key]; if (!k) return; e.preventDefault(); if (!e.repeat) { m.keys.add(k); play.press?.(k); } });
addEventListener('keyup', (e) => m.keys.delete(NAMES[e.key]));
addEventListener('blur', () => m.keys.clear());
let from = null;
stage.addEventListener('pointerdown', (e) => {
  if (!running || e.target.closest('input')) return;
  const r = canvas.getBoundingClientRect(); from = { x: e.clientX, y: e.clientY, used: false }; m.mx = (e.clientX - r.left) / m.s; if (play.lean) { m.keys.clear(); m.keys.add(e.clientX - r.left < r.width / 2 ? 'left' : 'right'); }
});
addEventListener('pointermove', (e) => { if (running && play.drag && (from || e.pointerType === 'mouse')) m.mx = (e.clientX - canvas.getBoundingClientRect().left) / m.s; if (!from || play.drag || from.used || !running) return; const dx = e.clientX - from.x, dy = e.clientY - from.y; if (Math.max(Math.abs(dx), Math.abs(dy)) > 22 && !play.lean) { play.press?.(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up'); from = { x: e.clientX, y: e.clientY, used: false, moved: true }; } });
addEventListener('pointerup', () => { if (from && running && !from.moved && !play.lean) play.press?.('fire'); from = null; if (play?.lean) m.keys.clear(); });
document.addEventListener('visibilitychange', () => { last = performance.now(); });
addEventListener('resize', () => { if (!running) { fit(); idle(); } });

function idle() { m.demo = true; play = game.make(m); play.start(); for (let i = 0; i < 30; i++) { m.t++; play.step(); } play.draw(g); m.score = 0; out.textContent = 0; m.ended = false; m.demo = false; }
fit(); const quiet = muted; muted = true; idle(); muted = quiet;
panel.querySelector('.start').addEventListener('click', begin);
