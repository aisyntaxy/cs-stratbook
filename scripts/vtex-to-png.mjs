// Convertit une texture Source 2 (.vtex_c, format BGRA8888, mips LZ4) en PNG.
// Usage : node vtex-to-png.mjs <in.vtex_c> <out.png>
import fs from "node:fs";
import zlib from "node:zlib";

const [, , inFile, outFile] = process.argv;
const b = fs.readFileSync(inFile);

// --- En-tête de ressource ---
const blockOffset = 8 + b.readUInt32LE(8);
const blockCount = b.readUInt32LE(12);
let dataOff = 0, dataSize = 0;
for (let i = 0; i < blockCount; i++) {
  const q = blockOffset + i * 12;
  if (b.toString("ascii", q, q + 4) === "DATA") {
    dataOff = q + 4 + b.readUInt32LE(q + 4);
    dataSize = b.readUInt32LE(q + 8);
  }
}
const width = b.readUInt16LE(dataOff + 20);
const height = b.readUInt16LE(dataOff + 22);
const format = b.readUInt8(dataOff + 26);
const mips = b.readUInt8(dataOff + 27);
if (format !== 28) throw new Error(`Format ${format} non géré (attendu 28 = BGRA8888)`);
if (mips !== 1) throw new Error(`${mips} mips : non géré`);

const pixelsStart = dataOff + dataSize;
const compressed = b.subarray(pixelsStart);
const expected = width * height * 4;

// --- Décompression LZ4 (format bloc) ---
function lz4Block(src, outSize) {
  const out = Buffer.alloc(outSize);
  let s = 0, o = 0;
  while (s < src.length) {
    const token = src[s++];
    let lit = token >> 4;
    if (lit === 15) { let x; do { x = src[s++]; lit += x; } while (x === 255); }
    src.copy(out, o, s, s + lit);
    s += lit; o += lit;
    if (s >= src.length) break;
    const offset = src[s] | (src[s + 1] << 8);
    s += 2;
    let len = token & 15;
    if (len === 15) { let x; do { x = src[s++]; len += x; } while (x === 255); }
    len += 4;
    for (let i = 0; i < len; i++, o++) out[o] = out[o - offset];
  }
  if (o !== outSize) throw new Error(`LZ4 : ${o} octets au lieu de ${outSize}`);
  return out;
}

const raw = compressed.length === expected ? compressed : lz4Block(compressed, expected);

// --- BGRA → RGBA + lignes PNG (filtre 0) ---
const rows = Buffer.alloc((width * 4 + 1) * height);
for (let y = 0; y < height; y++) {
  const r = y * (width * 4 + 1);
  rows[r] = 0;
  for (let x = 0; x < width; x++) {
    const si = (y * width + x) * 4, di = r + 1 + x * 4;
    rows[di] = raw[si + 2];
    rows[di + 1] = raw[si + 1];
    rows[di + 2] = raw[si];
    rows[di + 3] = raw[si + 3];
  }
}

// --- Encodage PNG ---
const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const byte of buf) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(width, 0);
ihdr.writeUInt32BE(height, 4);
ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk("IHDR", ihdr),
  chunk("IDAT", zlib.deflateSync(rows, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);
fs.writeFileSync(outFile, png);
console.log(`${width}x${height} → ${outFile} (${png.length} octets)`);
