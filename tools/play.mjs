// Plays every game without a browser, with a bot, a clumsy bot, somebody mashing and nobody at all.
// It stops on a crash or a broken drawing and prints the scores, wide and tall. node tools/play.mjs [games]
const ctx = new Proxy({}, { get: (t, k) => k in t ? t[k] : () => {}, set: (t, k, v) => { t[k] = v; return true; } });
let bad = null;
ctx.fillRect = (x, y, w, h) => { if (![x, y, w, h].every(Number.isFinite)) bad ||= [x, y, w, h].join(); };
ctx.drawImage = (i, x, y) => { if (!i || !Number.isFinite(x) || !Number.isFinite(y)) bad ||= 'img ' + x + ',' + y; };
const el = () => ({ style: {}, setAttribute() {}, addEventListener() {}, append() {}, remove() {}, focus() {}, getContext: () => ctx, offsetHeight: 40, value: '' });
Object.assign(globalThis, { document: { documentElement: { lang: 'en' }, querySelector: () => null, querySelectorAll: () => [], createElement: el }, addEventListener() {}, matchMedia: () => ({ matches: false }), localStorage: { getItem: () => null, setItem() {} } });
const R = new URL('../public/js/', import.meta.url).href; const { machine } = await import(R + 'machine.js');
const K = ['left', 'right', 'up', 'down', 'fire', 'one', 'two'], med = (a) => a.sort((x, y) => x - y)[a.length >> 1];
for (const id of (process.argv[2] || 'colinde secole suveica tiramisu ortodox toni garda ana pilot polo gropi bugs cobilita perechi prazul podul tramvaiul facui harvest monolitul blocul pisica').split(' ')) {
  const game = await import(R + 'games/' + id + '.js'); const row = [id.padEnd(10)];
  for (const tall of [false, true]) for (const who of ['bot', 'clumsy', 'person', 'masher', 'nobody']) {
    if (who === 'person' && id !== 'cobilita') continue; // a third of a second late and a bit off, for games you drag
    if (id === 'facui' && who !== 'bot' && who !== 'nobody') continue;
    const S = [], T = [];
    for (let n = 0; n < 40; n++) {
      const [w, h] = game.size(tall), m = machine(ctx, [w, h], { s: 2, demo: id === 'facui' }), p = game.make(m); p.start(); let hold = 0, seen = w / 2, last = null, off = 0; const line = [];
      while (!m.ended && m.t < 60 * 240) {
        m.t++;
        if (who === 'bot') p.auto(); else if (who === 'clumsy') { if (hold) hold--; else if (Math.random() < .012) hold = 14 + Math.random() * 16 | 0; else p.auto(); }
        else if (who === 'masher' && Math.random() < .1) { const k = K[Math.random() * K.length | 0]; p.press?.(k); p.tap?.(Math.random() * w, Math.random() * h); m.mx = Math.random() * w; m.keys.clear(); if (Math.random() < .5) m.keys.add(k); }
        else if (who === 'person') { p.auto(); const aim = m.mx; m.mx = seen; if (m.t % 5 === 0) line.push(aim); if (line.length > 4) { const to = line.shift(); if (to !== last) { last = to; off = (Math.random() - .5) * 17; } } if (last !== null) seen += Math.max(-3.2, Math.min(3.2, (last + off - seen) * .22)); m.mx = seen; }
        p.step(); if (m.t % 7 === 0) p.draw(ctx);
        if (bad) { console.log(id, who, 'BAD DRAW', bad); process.exit(1); } if (!Number.isInteger(m.score)) { console.log(id, 'score', m.score); process.exit(1); }
      }
      for (let i = 0; i < 60; i++) { m.t++; p.step(); p.draw(ctx); } S.push(m.score); T.push(m.t / 60 | 0);
    }
    row.push(`${tall ? 'T' : 'W'}/${who} ${med(S)} max ${Math.max(...S)} in ${med(T)}s`);
  }
  console.log(row.join(' | '));
}
