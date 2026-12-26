// A shell with about as much in it as you'd expect. Open it with ~.
import { L } from './site.js';
import { toOltean } from './oltean.js';
import { craiovaClock } from './town.js';

let dialog, out, input, index, cwd = '/'; const past = []; let back = 0;
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const say = (html = '') => { out.insertAdjacentHTML('beforeend', html + '\n'); out.scrollTop = out.scrollHeight; };
const prefix = document.documentElement.lang === 'ro' ? '/ro' : '';
const go = (url) => { say(`<u>${L('going to', 'mergem la')} ${esc(url)}</u>`); setTimeout(() => { location.href = url; }, 250); };
const load = async () => (index ||= await fetch('/index.json').then((r) => r.json()));

const COMMANDS = {
  help: [L('this list', 'lista asta'), () => { for (const [k, [d]] of Object.entries(COMMANDS)) if (d) say(`  <b>${k.padEnd(10)}</b>${esc(d)}`); }],
  ls: [L('what is here', 'ce e pe aici'), async (a) => {
    const i = await load(), where = (a[0] || cwd).replace(/\//g, '');
    if (!where) return say('<i>skills/  cookbooks/  games/  directory  loom  oltean</i>');
    if (where === 'games') return say(i.games.map((g) => `<i>${g.id.padEnd(12)}</i>${esc(L(g.en, g.ro))}`).join('\n'));
    if (!i[where]) return say(`ls: ${esc(where)}: ${L('no such place', 'nu există')}`);
    say(i[where].map((d) => `<i>${d.slug.padEnd(24)}</i>${d.title === d.slug ? '' : esc(d.title)}`).join('\n'));
  }],
  cd: [L('go somewhere', 'mergi undeva'), (a) => { const p = (a[0] || '/').replace(/\/$/, ''); if (!p || p === '..' || p === '~') { cwd = '/'; return; } const q = p.replace(/^\//, ''); if (/^(skills|cookbooks|games)$/.test(q)) cwd = '/' + q; else if (/^(directory|loom|oltean)$/.test(q)) go(`${prefix}/${q}`); else say(`cd: ${esc(p)}: ${L('no such place', 'nu există')}`); }],
  cat: [L('read a skill or a cookbook', 'citește un skill sau o rețetă'), async (a) => {
    const n = (a[0] || '').split('/').pop().replace(/\.md$/, ''), i = await load();
    if (!a[0]) return say(L('meow', 'miau')); const kind = ['skills', 'cookbooks'].find((k) => i[k].some((d) => d.slug === n)); if (!kind) return say(`cat: ${esc(a[0])}: ${L('no such file. The cat checked.', 'nu există. Se uitară și pisicile.')}`);
    say(esc(await fetch(`/${kind}/${n}.md`).then((r) => r.text())));
  }],
  open: [L('open a page or a game', 'deschide o pagină sau un joc'), async (a) => { const i = await load(), n = (a[0] || '').split('/').pop(); if (i.games.some((g) => g.id === n)) return go(`${prefix}/games/${n}`); for (const k of ['skills', 'cookbooks']) if (i[k].some((d) => d.slug === n)) return go(`/${k}/${n}`); if (/^(skills|cookbooks|games|directory|loom|oltean)$/.test(n)) return go(`${prefix}/${n}`); say(L('open what?', 'ce să deschid?')); }],
  oltean: [L('say it properly', 'zi-o cum trebuie'), (a) => say(a.length ? `<b>${esc(toOltean(a.join(' ')))}</b>` : 'oltean am reparat bug-ul')],
  coffee: [L('the best place to code', 'cel mai bun loc în care să scrii cod'), () => say(`<b>Harvest Coffee</b>, Str. Câmpia Islaz 29\n${L('Robert makes the best coffee in Craiova.', 'Robert face cea mai bună cafea din Craiova.')}\n<u>${L('usually 9 to 17 on weekdays, from 10 on Saturdays', 'de obicei 9 - 17 în timpul săptămânii, de la 10 sâmbăta')}</u>`)],
  date: [L('the time in Craiova', 'ora din Craiova'), () => { const c = craiovaClock(), f = (h) => `${Math.floor(h)}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`; say(`${f(c.hour + 1e-6)} ${L('in Craiova. The sun is up from', 'la Craiova. Soarele e sus de la')} ${f(c.rise)} ${L('to', 'la')} ${f(c.set)}.`); }],
  git: [L('the log', 'log-ul'), (a) => { if (a[0] !== 'log') return say(L("only git log. The rest is in the real repository.", 'doar git log. Restul e în repo-ul adevărat.')); say([['f4cu1a1', 'reparai podul, iar se clătina'], ['d3l1d1e', 'scosei node_modules din piață, făcea umbră la praz'], ['0b0sea1', 'băui o cafea la Harvest și găsii bug-ul'], ['c0b0r41', 'coborâi latența, urcă iar'], ['1ncepu1', 'începui']].map(([h, t]) => `<b>${h}</b> ${t}`).join('\n')); }],
  whoami: [L('good question', 'bună întrebare'), () => say(L('somebody reading a carpet', 'cineva care citește o scoarță'))],
  clear: [L('wipe the screen', 'șterge ecranul'), () => { out.textContent = ''; }],
  exit: [L('close this', 'închide'), () => dialog.close()],
  sudo: ['', () => say(L("Not here. There's a whole cookbook about that.", 'Nu aici. E o rețetă întreagă despre asta.') + ' <b>cat go-service-no-sudo</b>')],
  rm: ['', () => say(L("It's wool. You'd need scissors.", 'E lână. Îți trebuie foarfecă.'))],
  vim: ['', () => say(L('You are now in vim. Just kidding, you can leave.', 'Acum ești în vim. Glumesc, poți ieși.'))],
  praz: ['', () => say('<i>  \\ | /\n   \\|/\n    |</i>\n    |\n    |\n   /|\\')],
  curl: ['', (a) => (a.join(' ').includes('craiova') ? fetch('/term.txt').then((r) => r.text()).then((t) => say(esc(t.replace(/\x1b\[[\d;]*m/g, '').replace(/^[ ▀]+$/gm, '').trim()))) : say(L('curl craiova.dev, and it works in a real terminal too', 'curl craiova.dev, și merge și într-un terminal adevărat')))],
};
COMMANDS.dir = ['', COMMANDS.ls[1]]; COMMANDS.cafea = ['', COMMANDS.coffee[1]]; COMMANDS.play = ['', COMMANDS.open[1]]; COMMANDS[':q'] = ['', COMMANDS.exit[1]];

async function run(line) {
  say(`<b>${esc(cwd)} $</b> ${esc(line)}`); const [c, ...a] = line.trim().split(/\s+/); if (!c) return;
  past.push(line); back = past.length;
  const cmd = Object.hasOwn(COMMANDS, c.toLowerCase()) && COMMANDS[c.toLowerCase()];
  if (!cmd) return say(`${esc(c)}: ${L('not found. Try', 'nu există. Încearcă')} <b>help</b>`);
  try { await cmd[1](a); } catch { say(L("That didn't load. Check the connection and try again.", 'Nu se încărcă. Verifică rețeaua și mai încearcă.')); }
}
export function openShell() {
  if (!dialog) {
    dialog = document.createElement('dialog'); dialog.className = 'shell'; dialog.setAttribute('aria-label', 'Shell');
    dialog.innerHTML = '<pre class="out" role="log" tabindex="0"></pre><form><span aria-hidden="true">$</span><input type="text" autocomplete="off" autocapitalize="off" spellcheck="false"></form>';
    out = dialog.querySelector('.out'); input = dialog.querySelector('input'); input.setAttribute('aria-label', L('Command', 'Comandă'));
    dialog.querySelector('form').addEventListener('submit', (e) => { e.preventDefault(); const v = input.value; input.value = ''; run(v); });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); back = Math.max(0, Math.min(past.length, back + (e.key === 'ArrowUp' ? -1 : 1))); input.value = past[back] || ''; }
      if (e.key === 'Tab') { const w = input.value.split(' ').pop(), all = [...Object.keys(COMMANDS), ...(index ? ['skills', 'cookbooks'].flatMap((k) => index[k].map((d) => d.slug)).concat(index.games.map((g) => g.id)) : [])], hit = w && all.find((x) => x.startsWith(w)); if (hit) { e.preventDefault(); input.value = input.value.slice(0, -w.length) + hit; } }
    });
    dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
    document.body.append(dialog); say(`craiova.dev shell. ${L('Type', 'Scrie')} <b>help</b>.`); load().catch(() => {});
  }
  dialog.showModal(); input.focus();
}
