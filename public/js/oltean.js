// "am reparat" -> "reparai". The same rules live in server/oltean.go and in the Git hook, and
// server/testdata/oltean.json keeps the three of them honest.

// the third one is the stem from the third person on: trăsei, trăseși, trase
const IRREGULAR = {
  fost: ['fu', 's'], dat: ['dăd', 'u'], stat: ['stăt', 'u'], spart: ['spăr', 's', 'spar'], tras: ['tră', 's', 'tra'], ras: ['ră', 's', 'ra'], ['rămas']: ['rămă', 's', 'răma'],
  atras: ['atră', 's', 'atra'], extras: ['extră', 's', 'extra'], retras: ['retră', 's', 'retra'], distras: ['distră', 's', 'distra'], sustras: ['sustră', 's', 'sustra'], fiert: ['fier', 's'], ['frânt']: ['frân', 's'],
};
const ENDINGS = {
  a: ['ai', 'ași', 'ă', 'arăm', 'arăți', 'ară'], i: ['ii', 'iși', 'i', 'irăm', 'irăți', 'iră'], u: ['ui', 'uși', 'u', 'urăm', 'urăți', 'ură'],
  'â': ['âi', 'âși', 'î', 'ârăm', 'ârăți', 'âră'], s: ['sei', 'seși', 'se', 'serăm', 'serăți', 'seră'],
};
const AUX = { am: 1, ai: 2, a: 3, 'ați': 5, au: 6 };
const CLITIC = { m: 'mă', te: 'te', s: 'se', ne: 'ne', v: 'vă', l: 'îl', i: 'îi', le: 'le', mi: 'îmi', 'ți': 'îți', 'și': 'își', n: 'nu' };
const BETWEEN = new Set(['mai', 'tot', 'și', 'cam', 'prea', 'doar', 'chiar', 'iar']);
const NOUNS = new Set(['pat', 'sat', 'lat', 'cat', 'scut', 'but', 'cuțit', 'permis', 'acces', 'proces', 'succes', 'vis', 'nas', 'pas', 'ceas', 'glas', 'autobus', 'plus', 'minus', 'sens', 'interes']);

// conjugate('reparat', 1) is 'reparai'. Persons go eu, tu, el, noi, voi, ei. Empty when it isn't a participle.
export function conjugate(participle, person) {
  const p = participle.normalize('NFC');
  if (NOUNS.has(p)) return '';
  let stem, set;
  if (IRREGULAR[p]) { const [a, s, b] = IRREGULAR[p]; stem = person > 2 && b ? b : a; set = s; }
  else if (p.length < 3) return '';
  else if (/[pb]t$/.test(p)) { stem = p.slice(0, -1); set = 's'; }
  else if (/[aiuâ]t$/.test(p)) { stem = p.slice(0, -2); set = p.at(-2); }
  else if (/[aeiouăâînr]s$/.test(p)) { stem = p.slice(0, -1); set = 's'; }
  else return '';
  if (!/[aeiouăâî]/.test(p)) return '';
  if (set === 'a' && person === 3 && stem.endsWith('i')) return stem + 'e'; // tăiat, tăie
  return stem + ENDINGS[set][person - 1];
}

const cap = (s) => s && s[0].toLocaleUpperCase('ro') + s.slice(1);

export function toOltean(text) {
  // words and what's between them, alternating
  const t = text.normalize('NFC').replace(/ş/g, 'ș').replace(/ţ/g, 'ț').replace(/Ş/g, 'Ș').replace(/Ţ/g, 'Ț').split(/([\p{L}\p{M}]+(?:[-’'][\p{L}\p{M}]+)*)/u);
  for (let i = 1; i < t.length; i += 2) {
    const parts = t[i].toLowerCase().split(/[-’']/), aux = parts.pop();
    if (!AUX[aux] || parts.length > 1) continue;
    let clitic = parts[0] ? CLITIC[parts[0]] : '';
    if (clitic === undefined) continue;
    let j = i + 2; const mid = [];
    while (mid.length < 2 && t[j] && BETWEEN.has(t[j].toLowerCase()) && t[j - 1] === ' ') { mid.push(t[j].toLowerCase()); j += 2; }
    if (!t[j] || t[j - 1] !== ' ') continue;
    let word = t[j], obj = '';
    if (/-o$/.test(word)) { word = word.slice(0, -2); obj = 'o'; }
    if (/[^\p{L}\p{M}]/u.test(word) || (word !== word.toLowerCase())) continue;
    const verb = conjugate(word, aux === 'am' && parts[0] === 'ne' ? 4 : AUX[aux]);
    if (!verb) continue;
    let out = [clitic, obj, ...mid, verb].filter(Boolean).join(' '), from = i;
    if (/^î/.test(clitic) && i >= 3 && /^(nu|să|că)$/i.test(t[i - 2]) && t[i - 1] === ' ') { out = t[i - 2] + '-' + out.slice(1); from = i - 2; }
    if (t[from][0] !== t[from][0].toLowerCase()) out = cap(out);
    t.splice(from, j - from + 1, out);
    i = from;
  }
  return t.join('');
}

if (typeof document !== 'undefined') {
  const box = document.querySelector('.oltean');
  if (box) {
    const input = box.querySelector('input'), out = box.querySelector('output');
    const run = () => { out.textContent = toOltean(input.value) || '…'; };
    input.addEventListener('input', run);
    box.addEventListener('click', (e) => { const b = e.target.closest('[data-olt]'); if (b) { input.value = b.dataset.olt; run(); input.focus(); } });
    run();
  }
}
