// Extrait un fichier d'une archive VPK v2 (Source 2) et affiche l'en-tête vtex_c.
// Usage : node vpk-extract.mjs <dossier csgo> <chemin dans le vpk> <fichier de sortie>
import fs from "node:fs";
import path from "node:path";

const [, , gameDir, wanted, outFile] = process.argv;
const dirPath = path.join(gameDir, "pak01_dir.vpk");
const buf = fs.readFileSync(dirPath);

if (buf.readUInt32LE(0) !== 0x55aa1234) throw new Error("Pas un VPK");
const version = buf.readUInt32LE(4);
const treeSize = buf.readUInt32LE(8);
const headerSize = version === 2 ? 28 : 12;
let p = headerSize;

function cstr() {
  const end = buf.indexOf(0, p);
  const s = buf.toString("utf8", p, end);
  p = end + 1;
  return s;
}

let found = null;
const candidates = [];
outer: for (;;) {
  const ext = cstr();
  if (!ext) break;
  for (;;) {
    const dir = cstr();
    if (!dir) break;
    for (;;) {
      const name = cstr();
      if (!name) break;
      const crc = buf.readUInt32LE(p);
      const preload = buf.readUInt16LE(p + 4);
      const archive = buf.readUInt16LE(p + 6);
      const offset = buf.readUInt32LE(p + 8);
      const length = buf.readUInt32LE(p + 12);
      p += 18;
      const preloadData = buf.subarray(p, p + preload);
      p += preload;
      const full = `${dir.trim() === "" ? "" : dir + "/"}${name}.${ext}`;
      if (full.includes("overheadmaps/de_dust2")) candidates.push(full);
      if (full === wanted) {
        found = { crc, preloadData, archive, offset, length };
        break outer;
      }
    }
  }
}

if (!found) {
  console.log("Introuvable. Candidats :", candidates);
  process.exit(1);
}

let data;
if (found.archive === 0x7fff) {
  const start = headerSize + treeSize + found.offset;
  data = buf.subarray(start, start + found.length);
} else {
  const arch = path.join(gameDir, `pak01_${String(found.archive).padStart(3, "0")}.vpk`);
  const fd = fs.openSync(arch, "r");
  data = Buffer.alloc(found.length);
  fs.readSync(fd, data, 0, found.length, found.offset);
  fs.closeSync(fd);
}
const file = Buffer.concat([found.preloadData, data]);
fs.writeFileSync(outFile, file);
console.log(`Extrait ${wanted} → ${outFile} (${file.length} octets)`);
