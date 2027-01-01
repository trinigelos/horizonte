/* Dibuja el ícono del gym (una mancuerna): node tools/gym-icon.mjs */
import { deflateSync, crc32 } from 'node:zlib';
import { writeFileSync } from 'node:fs';
const bars = [[84, 196, 36, 120], [124, 156, 52, 200], [176, 236, 160, 40], [336, 156, 52, 200], [392, 196, 36, 120]];
const chunk = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), n = Buffer.alloc(4), c = Buffer.alloc(4); n.writeUInt32BE(d.length); c.writeUInt32BE(crc32(b)); return Buffer.concat([n, b, c]); };
for (const size of [180, 512]) {
  const px = Buffer.alloc((size * 3 + 1) * size), k = 512 / size;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const X = (x + .5) * k, Y = (y + .5) * k, on = bars.some(([a, b, w, h]) => X >= a && X < a + w && Y >= b && Y < b + h); px.set(on ? [255, 255, 255] : [31, 107, 82], y * (size * 3 + 1) + 1 + x * 3); }
  const h = Buffer.alloc(13); h.writeUInt32BE(size, 0); h.writeUInt32BE(size, 4); h.set([8, 2, 0, 0, 0], 8);
  writeFileSync(new URL(`../gym/icon-${size}.png`, import.meta.url), Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', h), chunk('IDAT', deflateSync(px)), chunk('IEND', Buffer.alloc(0))]));
}
