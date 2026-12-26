// A 3 by 5 stitch alphabet for signs in the town and in the games.
const G = {
  A: '25755', B: '65656', C: '34443', D: '65556', E: '74647', F: '74644', G: '34553', H: '55755', I: '72227', J: '11152', K: '55655', L: '44447', M: '57755', N: '65555', O: '25552',
  P: '65644', Q: '25563', R: '65655', S: '34216', T: '72222', U: '55557', V: '55552', W: '55775', X: '55255', Y: '55222', Z: '71247',
  0: '75557', 1: '26227', 2: '61247', 3: '61216', 4: '55711', 5: '74616', 6: '34757', 7: '71222', 8: '75757', 9: '75716',
  '.': '00002', ',': '00024', '-': '00700', '!': '22202', '?': '61202', ':': '02020', '+': '02720', '/': '11244', '~': '03600', $: '36236', '(': '12221', ')': '42224', "'": '22000', '_': '00007', '=': '07070', '*': '05250', '%': '51245',
};
const FLAT = { 'Ă': 'A', 'Â': 'A', 'Î': 'I', 'Ș': 'S', 'Ț': 'T' };
const MARK = { 'Ă': 'top', 'Â': 'top', 'Î': 'top', 'Ș': 'low', 'Ț': 'low' };
export const width = (s, k = 1) => ([...s].length * 4 - 1) * k;
export function write(g, s, x, y, colour, k = 1) {
  g.fillStyle = colour;
  for (const ch of s.toUpperCase()) {
    const rows = G[FLAT[ch] || ch];
    if (rows) for (let j = 0; j < 5; j++) for (let i = 0; i < 3; i++) if ((+rows[j] >> (2 - i)) & 1) g.fillRect(x + i * k, y + j * k, k, k);
    if (MARK[ch] === 'top') g.fillRect(x + k, y - 2 * k, k, k);
    if (MARK[ch] === 'low') g.fillRect(x + k, y + 6 * k, k, k);
    x += 4 * k;
  }
}
