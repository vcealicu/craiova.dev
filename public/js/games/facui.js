import { L } from '../site.js';
import { toOltean } from '../oltean.js';
import { width } from '../font.js';
// Type the verb the way it's said here. The answers come from the same converter as the Git hook.
// The page makes a button for this. m.big says whether it's on.
export const switches = { big: [['Big text', 'Litere mari'], ['Normal text', 'Litere normale']] };
export const size = (tall) => (tall ? [136, 170] : [208, 136]);
const VERBS = 'reparat făcut șters adăugat mutat scris citit testat rulat rupt spart închis deschis găsit pierdut salvat trimis primit luat dat pus scos copiat lipit tăiat urcat coborât oprit pornit repornit uitat învățat băut mâncat dormit venit plecat zis întrebat terminat început schimbat ales tras'.split(' ');
const WITH = { reparat: 'BUG-UL', 'făcut': 'DEPLOY', 'șters': 'CACHE-UL', 'adăugat': 'TESTE', mutat: 'CONFIG-UL', scris: 'DOCUMENTAȚIA', rupt: 'BUILD-UL', spart: 'MONOLITUL', 'închis': 'ISSUE-UL', deschis: 'UN PR', pierdut: 'PAROLA', salvat: 'BAZA DE DATE', dat: 'ROLLBACK', scos: 'UN FEATURE', 'băut': 'CAFEA LA HARVEST', 'mâncat': 'PRAZ', uitat: 'SĂ DAU COMMIT', dormit: 'DOUĂ ORE', plecat: 'DIN VIM', tras: 'CABLUL', terminat: 'SPRINTUL', copiat: 'DE PE NET', 'învățat': 'GO', oprit: 'SERVERUL' };
const flat = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
export function make(m) {
  let falling, next, lives, lesson, bag, bar, input, done;
  const floor = () => m.h - Math.ceil((m.demo ? 14 * m.s : bar?.offsetHeight || 50) / m.s) - 4;
  const deal = () => { if (!bag.length) bag = [...VERBS].sort(() => Math.random() - .5); return bag.pop(); };
  const read = () => {
    const v = flat(input.value), hit = falling.filter((f) => flat(f.answer) === v).sort((a, b) => b.y - a.y)[0];
    if (hit) { falling.splice(falling.indexOf(hit), 1); done.push([hit.answer, hit.x, hit.y, 40]); m.add(); m.beep([620, 830]); input.value = ''; }
  };
  // white on black, twice the size, only the verb, and nothing behind it
  function large() {
    const f = floor(), box = (s, x, y, back, ink) => { const w = width(s, 2) + 10, X = Math.max(1, Math.min(m.w - w - 1, x - 4)), Y = Math.round(y) - 8; m.rect(X, Y, w, 21, ink); m.rect(X + 1, Y + 1, w - 2, 19, back); m.text(s, X + 5, Y + 6, ink, 2); };
    m.rect(0, 0, m.w, m.h, 'n'); m.rect(0, f, m.w, 2, 'y'); for (const t of falling) box(t.verb, t.x, t.y, '#000000', t.y > f * .66 ? 'w' : '#ffffff'); for (const [s, x, y] of done) box(s, x, y, 'l', '#000000');
    for (let i = 0; i < 3; i++) m.rect(3 + i * 10, 3, 8, 8, i < lives ? 'y' : 'i');
    if (lesson) { const y = m.h * .36 | 0, fits = (s) => [3, 2].find((k) => width(s, k) < m.w - 8) || 2; m.rect(0, y - 18, m.w, 52, '#ffffff'); m.rect(0, y - 17, m.w, 50, '#000000'); m.centre(lesson.q, y - 11, '#ffffff', 2); m.centre(lesson.a, y + 9, 'y', fits(lesson.a)); }
  }
  return {
    typing: true,
    start() {
      falling = []; next = 0; lives = 3; lesson = null; bag = []; done = [];
      if (m.demo) return;
      bar = document.createElement('div'); bar.className = 'typing'; input = document.createElement('input');
      Object.assign(input, { type: 'text', autocomplete: 'off', spellcheck: false }); input.setAttribute('autocapitalize', 'off'); input.setAttribute('autocorrect', 'off'); input.setAttribute('aria-label', L('Type the verb', 'Scrie verbul')); input.placeholder = L('am reparat becomes reparai', 'am reparat devine reparai');
      input.addEventListener('input', read); input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && input.value) { input.value = ''; m.beep(160); } }); bar.append(input); m.stage.append(bar); input.focus({ preventScroll: true });
    },
    stop() { bar?.remove(); },
    auto() { const f = falling[0]; if (f && f.y > floor() * .55 - f.answer.length) { const n = Math.min(f.answer.length, (this.typed = (this.typed || 0) + .16) | 0); this.line = f.answer.slice(0, n); if (n >= f.answer.length) { falling.shift(); done.push([f.answer, f.x, f.y, 40]); m.add(); this.typed = 0; this.line = ''; } } },
    step() {
      done = done.filter((d) => --d[3] > 0); if (lesson && --lesson.t <= 0) lesson = null; if (m.ended) return;
      const pace = .16 + m.score * .0042;
      if (--next <= 0) {
        const p = deal(), who = m.score < 12 ? ['am', ''] : [['am', ''], ['am', ''], ['ai', ''], ['a', ''], ['ați', ''], ['au', '']][Math.random() * 6 | 0];
        const verb = `${who[0]} ${p}`, tail = who[0] === 'am' && WITH[p] && width(verb + ' ' + WITH[p]) < m.w - 14 ? ' ' + WITH[p] : '', wide = width(verb + tail);
        falling.push({ verb, tail, answer: toOltean(verb), x: 5 + Math.random() * (m.w - wide - 10) | 0, y: -8, w: wide }); next = Math.max(70, 200 - m.score * 3);
      }
      for (const f of falling) f.y += pace;
      const gone = falling.find((f) => f.y > floor() - 8);
      if (gone) { falling.splice(falling.indexOf(gone), 1); lives--; lesson = { q: gone.verb, a: gone.answer, t: 170 }; m.beep([200, 150]); if (!lives) m.over(L(`The last one was "${gone.answer}".`, `Ultimul era „${gone.answer}”.`)); }
    },
    draw() {
      if (m.big) return large();
      const f = floor(); m.rect(0, 0, m.w, m.h, 'm'); for (let x = 1; x < m.w; x += 3) m.rect(x, 0, 1, m.h, '#c4405a');
      // what's been typed so far is the cloth at the bottom
      for (let i = 0; i < Math.min(18, m.score); i++) for (let x = 0; x < m.w; x += 2) m.rect(x + (i % 2), f - 1 - i, 1, 1, 'yonlw'[((x >> 2) + i) % 5]);
      m.rect(0, f, m.w, 2, 'y'); if (m.demo) { m.rect(0, f + 2, m.w, 30, 'o'); m.text(this.line || '', 5, f + 7, 'n'); if ((m.t >> 4) % 2) m.rect(6 + (this.line || '').length * 4, f + 6, 2, 7, 'n'); }
      for (const t of falling) { m.rect(t.x - 3, t.y - 4, t.w + 6, 13, 'k'); m.text(t.verb, t.x, t.y, t.y > f * .66 ? 'p' : 'w'); m.text(t.tail, t.x + width(t.verb) + 1, t.y, 'a'); }
      for (const [s, x, y, n] of done) { m.rect(x - 3, y - 4, width(s) + 6, 13, 'l'); m.text(s, x, y - (n < 10 ? 1 : 0), 'k'); }
      for (let i = 0; i < 3; i++) m.rect(4 + i * 7, 4, 5, 5, i < lives ? 'y' : 'n');
      if (lesson) { const k = width(lesson.a, 2) < m.w - 12 ? 2 : 1, y = m.h * .36 | 0; m.rect(0, y - 14, m.w, 34, 'k'); m.centre(lesson.q, y - 9, 'a'); m.centre(lesson.a, y + 2, 'y', k); }
    },
  };
}
