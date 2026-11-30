// Draws the home-screen icons (a blank postcard on the dark table) as PNGs,
// using only Node's built-in zlib. Run from the app folder:
//   node scripts/make-icons.mjs
// Writes public/icons/icon-192.png and public/icons/icon-512.png.
// Square corners only, like every card in the app.
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';

const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const TABLE = hex('#1b1a1e');
const PAPER = hex('#f3ebd9');
const EDGE = hex('#c9b893');
const RULE = hex('#b8aa86');
const STAMP = hex('#8fa9b9');

function draw(size) {
  const px = new Uint8Array(size * size * 3);
  const rect = (x, y, w, h, col) => {
    const [x0, y0] = [Math.round(x * size), Math.round(y * size)];
    const [x1, y1] = [Math.round((x + w) * size), Math.round((y + h) * size)];
    for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) px.set(col, (j * size + i) * 3);
  };
  // Everything is in fractions of the icon size. The card sits inside the
  // maskable safe zone (a circle 80% wide) so it survives being cropped to a circle or rounded square.
  rect(0, 0, 1, 1, TABLE);
  const cw = 0.64, ch = cw / 1.5, cx = (1 - cw) / 2, cy = (1 - ch) / 2;
  rect(cx + 0.01, cy + 0.015, cw, ch, EDGE);          // paper edge
  rect(cx, cy, cw, ch, PAPER);                         // card
  rect(0.5 - 0.004, cy + 0.06, 0.008, ch - 0.12, RULE); // divider
  for (let k = 0; k < 3; k++) rect(cx + 0.05, cy + 0.2 + k * 0.07, 0.25, 0.008, RULE); // message lines
  for (let k = 0; k < 2; k++) rect(0.54, cy + 0.3 + k * 0.07, 0.2, 0.008, RULE);       // address lines
  rect(cx + cw - 0.13, cy + 0.04, 0.09, 0.11, STAMP);  // stamp
  return px;
}

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
function png(size, rgb) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 2; // 8-bit RGB
  const raw = Buffer.alloc(size * (size * 3 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 3 + 1)] = 0; // no filter
    Buffer.from(rgb.buffer, y * size * 3, size * 3).copy(raw, y * (size * 3 + 1) + 1);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0)),
  ]);
}

const out = new URL('../public/icons/', import.meta.url);
mkdirSync(out, { recursive: true });
for (const size of [192, 512]) {
  writeFileSync(new URL(`icon-${size}.png`, out), png(size, draw(size)));
  console.log(`wrote public/icons/icon-${size}.png`);
}
