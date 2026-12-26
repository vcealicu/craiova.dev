import { Cloth } from './kilim.js';
// The logo. A C from a carpet border, holding a medallion. 17 stitches a side.
const C = [
  '.....yyyyyyy.....',
  '...yyyyyyyyyyy...',
  '..yyyyyyyyyyyyy..',
  '.yyyyy.....yyyyy.',
  '.yyyy.......yyyy.',
  'yyyy....r....yyy.',
  'yyy....rrr.......',
  'yyy...rrwrr......',
  'yyy..rrwmwrr.....',
  'yyy...rrwrr......',
  'yyy....rrr.......',
  'yyyy....r....yyy.',
  '.yyyy.......yyyy.',
  '.yyyyy.....yyyyy.',
  '..yyyyyyyyyyyyy..',
  '...yyyyyyyyyyy...',
  '.....yyyyyyy.....',
];
export function mark(pad = 3, ground = 'n') {
  const c = new Cloth(17 + pad * 2, 17 + pad * 2, ground);
  c.motif(C, pad, pad);
  return c;
}
