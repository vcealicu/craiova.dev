import { colour } from './kilim.js';

// People, animals and a tram, one letter per stitch. The letters are the threads in kilim.js.
const legs = {
  idle: ['....ii.ii...', '....ii.ii...', '....oo.oo...'],
  a: ['...iii.ii...', '..ii....ii..', '..oo....oo..'],
  b: ['.....iii....', '.....iii....', '.....ooo....'],
};
const dev = ['....uuuuu...', '...uuuuuuu..', '...yuucccc..', '...yyuckck..', '...yucccccc.', '.....cccc...', '...ffrrrr...', '..fffrrrrr..', '..fffrrrrr..', '..fffrrrccaa', '...ffrrraaaa', '....rrrrr...', '....iiiii...'];
export const SPRITE = {
  dev: { idle: [...dev, ...legs.idle], a: [...dev, ...legs.a], b: [...dev, ...legs.b] },
  bunica: ['...rrrrr...', '..rryryrr..', '..rcccccr..', '..rckckcr..', '..rrcccrr..', '...rrrrr...', '..nnnnnnn..', '.nnnooonnn.', '.nnnooonnn.', '.cnnooonnc.', '..yyyyyyy..', '..mmommom..', '.mmmommomm.', '.mmmommomm.', '.yyyyyyyyy.', '...kk.kk...'],
  student: ['...kkkkk...', '..kkkkkkk..', '..kcccccc..', '..koocoo...', '..kcccccc..', '....ccc....', '..lllllll..', '.lllollllll', '.ll.lll.cc.', '.cc.lllaaa.', '....lllaaa.', '...bbbbb...', '...bb.bb...', '...bb.bb...', '...bb.bb...', '...oo.oo...'],
  worker: ['...yyyyy...', '..yyyyyyy..', '..ccccccc..', '..ckccckc..', '..cccccc...', '...ukkkc...', '..bbybybb..', '.bbbybybbb.', '.bbbbbbbbb.', '.cc.bbb.cc.', '....bbb....', '...bbbbb...', '...bb.bb...', '...bb.bb...', '...bb.bb...', '...kk.kk...'],
  robert: ['...uuuuu...', '..uuuuuuu..', '..ucccccu..', '..ckccckc..', '..uccccuu..', '...uuuuu...', '..ooooooo..', '.ooonnnooo.', '.ooonnnoooy', '.cc.nnn.cwo', '....nnn..oo', '...nnnnn...', '...nn.nn...', '...ii.ii...', '...ii.ii...', '...kk.kk...'],
  alin: ['...ooooo...', '..ooooooo..', '..ooooooo..', '...ooooo...', '..ucccccu..', '..ukcccku..', '..ccccccc..', '...ccrcc...', '..ooooooo..', '.oommmmmoo.', '.oommmmmoo.', '.cc.mmm.cc.', '....mmm....', '...nn.nn...', '...nn.nn...', '...kk.kk...'],
  toni: ['...bbbbb...', '..bbbbbbbb.', '..ccccccc..', '..ckccckc..', '..ccccccc..', '...ccrcc...', '..yyyyyyy..', '.yyyyoyyyy.', '.cyyyoyyyc.', '.cyyyyyyyc.', '...yyyyy...', '...iiiii...', '...ii.ii...', '...ii.ii...', '...ii.ii...', '...oo.oo...'],
  paul: ['...ttttt...', '..tccwcct..', '..ccccccc..', '..ckccckc..', '..ccccccc..', '...ccrcc...', '..ggggggg..', '.ggogggogg.', '.ggogggogg.', '.cg.fff.gc.', '....ggg....', '...bbbbb...', '...bb.bb...', '...bb.bb...', '...bb.bb...', '...oo.oo...'],
  liliana: ['..uuuuuuu..', '.uuuuuuuuu.', '.uuuccccuu.', '.uuckcckuu.', '.uuccccccu.', '.uu.crrc.u.', '.uooooooou.', '.ooosssooo.', '.ooosssooo.', '.co.sos.oc.', '...ooooo...', '...ooooo...', '...ss.ss...', '...ss.ss...', '...ss.ss...', '...oo.oo...'],
  costin: ['...kkkkk...', '..kkkkkkk..', '..kcccccc..', '..ckccckc..', '..ccccccc..', '...ccrcc...', '..ooooooo..', '.ooogggooo.', '.ooogggooo.', '.co.gog.oc.', '...ooooo...', '...ooooo...', '...gg.gg...', '...gg.gg...', '...gg.gg...', '...oo.oo...'],
  ana: ['...uuuuu...', '..uuuuuuu..', '.uuuccccc..', '.uuckccck..', 'uu.cccccc..', 'uu..crrc...', '..mmoommm..', '.mmmoymmmm.', '.mmmoymmmm.', '.cc.ooy.cc.', '...mmmmm...', '...nnnnn...', '...nn.nn...', '...nn.nn...', '...nn.nn...', '...rr.rr...'],
  // a dinosaur late for home, with a scarf, a hat and a bag with a leek in it. legs are drawn below him
  dino: ['.............rrrrr......', '...........oorrrrrr.....', '...........oorrrrrrr....', '............ooooooooo...', '............ggggggggg...', '............ggokggggggg.', '............ggkkgggggkg.', '............gggggggggggg', '............ggggkkkkkkk.', '...........yyyyyyylll...', '..........yyyyyyyy......', 'g......l..yyoyyoy.......', 'gg....llgggggggg........', 'ggg..llgggggglll........', '.gggggggggggglllcc......', '..ggggggggggglll........', '...ggggggggglll.........', '....gggggggglll.........'],
  get dinoStand() { return [...this.dino, '.....ggg..fff...........', '.....ggg..fff...........', '.....gg...ff............', '.....gg...ff............', '.....gg...ff............', '.....ggg..fff...........']; },
  dinoDuck: ['.................rrrr.....', '...............oorrrrr....', '................ooooooooo.', '......l...l...l.ggokggggg.', 'gg...lll.lll.lllggkkggggkg', '.gggggggggggggyygggggggggg', '..gggggggggggyyygggkkkkkk.', '...ggggggglllyoyllllll....', '....gggglllllyy...........'],
  caroler: ['....kkk....', '...kkkkk...', '..kkkkkkk..', '..ccccccc..', '..ckccckc..', '..cccmccc..', '...ccmcc...', '..ooouooo..', '.oouooouoo.', '.oouooouoo.', '.co.rrr.oc.', '...ooooo...', '...oo.oo...', '...oo.oo...', '...kk.kk...'],
  carolerGirl: ['...rrrrr...', '..rrrorrr..', '..rcccccr..', '..rkccckr..', '..rccmccr..', '...rcmcr...', '..ooooooo..', '.oomooomoo.', '.oomooomoo.', '.cooooooc..', '..nnnnnnn..', '..mymymym..', '..nnnnnnn..', '...oo.oo...', '...kk.kk...'],
  bear: ['..uu......uu..', '..uuuuuuuuuu..', '..uukuuuukuu..', '..uuuuooouuu..', '...uuuokouuu..', '..ruuuommouur.', '.rrruuuuuurrr.', '.uuuuuuuuuuuu.', 'uuuuuuuuuuuuuu', 'uu.uuuoouuu.uu', 'uu.uuuoouuu.uu', '...uuuuuuuu...', '...uuuuuuuu...', '...uuu..uuu...', '...uuu..uuu...', '...rrr..rrr...'],
  ionut: ['..kkkkkkk..', '..kyykyyk..', '...kkkkkk..', '..ckccckc..', '..ccccccc..', '...ccrcc...', '..ooonooo..', '.oyononoyo.', '.ooononooo.', '.co.ono.oc.', '....nnn....', '...nnnnn...', '...nn.nn...', '...nn.nn...', '...nn.nn...', '...kk.kk...'],
  gamer: ['..kkkkkkk..', '.kkkkkkkkk.', '.kkcccccck.', '.kckccckck.', '..ccccccc..', '....ccc....', '..kkkkkkk..', '.kkkmmmkkk.', '.kkkmmmkkk.', '.kk.kkk.kk.', '.cc.kkk.cc.', '...bbbbb...', '...bb.bb...', '...bb.bb...', '...bb.bb...', '...oo.oo...'],
  cat: ['w...w......w', 'wwwww......w', 'wkwkw......w', 'wwpww.....ww', '.wwwwwwwwww.', '..wyywyyww..', '..wwwwwwww..', '..w.w..w.w..', '..w.w..w.w..'],
  catSit: ['w...w.....', 'wwwww.....', 'wkwkw.....', 'wwpww.....', '.wwww....w', '.wyyww...w', '.wwwyww.ww', '.wwwwwwww.', '.ww.wwww..'],
  leek: ['l..g..l', '.l.g.l.', 'lg.g.gl', '.lgggl.', '..lgl..', '..lgl..', '...l...', '...o...', '...o...', '...o...', '..ooo..', '..o.o..'],
  pigeon: ['.aa...', 'aaka..', '.aaaaa', '..aaa.', '..r.r.'],
  swan: ['..ooo.......', '.yoko.......', '...oo.......', '...oo...oo..', '..ooooooooo.', '..oooooooo..', '...oooooo...'],
};
const cache = new Map();
export function sprite(rows, flip = false) {
  const key = (flip ? '<' : '>') + rows.join('');
  let c = cache.get(key);
  if (!c) {
    c = document.createElement('canvas'); c.width = rows[0].length; c.height = rows.length;
    const g = c.getContext('2d');
    rows.forEach((r, y) => [...r].forEach((ch, x) => { if (ch !== '.') { g.fillStyle = colour(ch); g.fillRect(flip ? r.length - 1 - x : x, y, 1, 1); } }));
    cache.set(key, c);
  }
  return c;
}
export function tram(g, x, y, t = 0, lit = false) {
  const R = (a, b, w, h, c) => { g.fillStyle = colour(c); g.fillRect(x + a, y + b, w, h); };
  R(2, 0, 90, 20, 'm'); R(0, 3, 94, 15, 'm'); R(0, 11, 94, 3, 'o'); R(4, -2, 86, 2, 'a');
  for (let i = 0; i < 7; i++) { if (i === 1 || i === 5) { R(5 + i * 12, 3, 9, 16, 'k'); R(6 + i * 12, 4, 3, 13, lit ? 'w' : 's'); R(10 + i * 12, 4, 3, 13, lit ? 'w' : 's'); } else { R(5 + i * 12, 3, 10, 7, 'k'); R(6 + i * 12, 4, 8, 5, lit ? 'y' : 's'); } }
  R(90, 4, 3, 7, lit ? 'w' : 's'); R(92, 14, 2, 2, 'y'); R(0, 14, 2, 2, 'r');
  R(4, 18, 86, 2, 'k'); for (const w of [12, 20, 68, 76]) { R(w, 20, 5, 3, 'k'); R(w + 1 + ((t >> 2) % 3), 21, 1, 1, 'a'); }
  R(40, -4, 14, 2, 'k'); R(42, -8, 1, 4, 'k'); R(51, -8, 1, 4, 'k'); R(41, -9, 12, 1, 'k');
}
