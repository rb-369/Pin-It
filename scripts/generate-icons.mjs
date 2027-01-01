import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = resolve(root, 'public/icons');
mkdirSync(outDir, { recursive: true });

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const name = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([name, data])), 0);
  return Buffer.concat([len, name, data, crc]);
}

function createPinPng(size) {
  const raw = Buffer.alloc(size * (1 + size * 4));
  const rCorner = size * 0.24;

  // Background color: #18181b (warm dark charcoal)
  const bg = [24, 24, 27, 255];
  // Amber accent: #f59e0b
  const amber = [245, 158, 11, 255];
  const amberLight = [251, 191, 36, 255];

  function inRoundedRect(x, y) {
    const dx = Math.max(rCorner - x, 0, x - (size - 1 - rCorner));
    const dy = Math.max(rCorner - y, 0, y - (size - 1 - rCorner));
    return dx * dx + dy * dy <= rCorner * rCorner;
  }

  function inPinShape(nx, ny) {
    // Normalized coordinates in [-1, 1]
    // Top pin head circle
    const headCy = -0.2;
    const headR = 0.34;
    const dHead = Math.hypot(nx, ny - headCy);
    if (dHead <= headR) {
      // Inner hole for classic map/reading pin silhouette
      if (dHead <= 0.13) return 0;
      return dHead < headR - 0.04 ? 2 : 1;
    }
    // Tapered bottom pointer triangle from y=-0.02 to y=0.62
    if (ny >= -0.04 && ny <= 0.62) {
      const t = (ny - -0.04) / (0.62 - -0.04);
      const halfW = 0.31 * (1 - t);
      if (Math.abs(nx) <= halfW) return 1;
    }
    return 0;
  }

  for (let y = 0; y < size; y++) {
    const rowStart = y * (1 + size * 4);
    raw[rowStart] = 0; // filter: None
    for (let x = 0; x < size; x++) {
      const idx = rowStart + 1 + x * 4;
      if (!inRoundedRect(x, y)) {
        raw[idx] = 0;
        raw[idx + 1] = 0;
        raw[idx + 2] = 0;
        raw[idx + 3] = 0;
        continue;
      }
      const nx = ((x + 0.5) / size) * 2 - 1;
      const ny = ((y + 0.5) / size) * 2 - 1;
      const p = inPinShape(nx, ny);
      const color = p === 2 ? amberLight : p === 1 ? amber : bg;
      raw[idx] = color[0];
      raw[idx + 1] = color[1];
      raw[idx + 2] = color[2];
      raw[idx + 3] = color[3];
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const idat = deflateSync(raw);
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
}

for (const size of [16, 48, 128]) {
  writeFileSync(resolve(outDir, `icon${size}.png`), createPinPng(size));
}
console.log('Generated icons: 16, 48, 128');
