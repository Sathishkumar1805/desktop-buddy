'use strict';
// Draws the tray and app icons (a comet) without any image dependency.
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

function crc(buf) {
  return zlib.crc32(buf) >>> 0;
}

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc(body), body.length + 4);
  return out;
}

function png(size, pixel) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const rgba = [0, 0, 0, 0];
      // 4x4 supersampling for smooth edges
      for (let sy = 0; sy < 4; sy++) {
        for (let sx = 0; sx < 4; sx++) {
          const c = pixel((x + (sx + 0.5) / 4) / size, (y + (sy + 0.5) / 4) / size);
          if (c) { rgba[0] += c[0]; rgba[1] += c[1]; rgba[2] += c[2]; rgba[3] += 1; }
        }
      }
      const n = rgba[3];
      const i = y * (size * 4 + 1) + 1 + x * 4;
      if (n) raw.set([rgba[0] / n, rgba[1] / n, rgba[2] / n, (n / 16) * 255], i);
    }
  }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0);
  head.writeUInt32BE(size, 4);
  head.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', head),
    chunk('IDAT', zlib.deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// Comet: round head lower right, tapering tail toward the upper left.
function comet(x, y, head, tail) {
  const hx = 0.64, hy = 0.64, r = 0.24;
  if (Math.hypot(x - hx, y - hy) <= r) return head;
  const ax = 0.08, ay = 0.08;
  const t = ((x - ax) * (hx - ax) + (y - ay) * (hy - ay)) / ((hx - ax) ** 2 + (hy - ay) ** 2);
  if (t < 0 || t > 1) return null;
  return Math.hypot(x - ax - t * (hx - ax), y - ay - t * (hy - ay)) <= r * t * 0.85 ? tail : null;
}

const root = path.join(__dirname, '..');
const black = [0, 0, 0];
const write = (file, data) => fs.writeFileSync(path.join(root, file), data);
write('assets/trayTemplate.png', png(16, (x, y) => comet(x, y, black, black)));
write('assets/trayTemplate@2x.png', png(32, (x, y) => comet(x, y, black, black)));
write('assets/tray.png', png(32, (x, y) => comet(x, y, [244, 196, 48], [255, 122, 26])));
write('build/icon.png', png(1024, (x, y) => comet(x, y, [244, 196, 48], [255, 122, 26])
  || (Math.hypot(x - 0.5, y - 0.5) <= 0.48 ? [91, 42, 157] : null)));
