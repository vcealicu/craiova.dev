// The smallest PNG writer that works, so the art scripts need nothing installed.
import { deflateSync } from 'node:zlib';
const T = new Int32Array(256).map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
const crc = (b) => { let c = -1; for (const x of b) c = T[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
const chunk = (type, data) => {
  const b = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(b.length + 8);
  out.writeUInt32BE(data.length, 0); b.copy(out, 4); out.writeUInt32BE(crc(b), b.length + 4); return out;
};
export function png(w, h, rgba) {
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head.set([8, 6, 0, 0, 0], 8);
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) Buffer.from(rgba.buffer, rgba.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
export function clothPNG(cloth, s, colour, weave = true) {
  const w = cloth.w * s, h = cloth.h * s, d = new Uint8Array(w * h * 4), lo = Math.max(1, Math.round(s / 5));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const name = cloth.get((x / s) | 0, (y / s) | 0), i = (y * w + x) * 4;
    if (name === '-') continue;
    const c = colour(name); let v = [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16));
    if (weave && s >= 3) {
      if (y % s >= s - lo) v = v.map((q) => q * .8 + 2); else if (y % s < lo) v = v.map((q) => q * .9 + 25);
      if (x % s >= s - lo) v = v.map((q) => q * .87 + 1);
    }
    d.set([...v, 255], i);
  }
  return png(w, h, d);
}
