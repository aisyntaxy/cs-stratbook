// Zones praticables d'une map, déduites de la transparence de la radar :
// sol = pixels opaques, murs / extérieur = pixels transparents.
// Sert à recentrer légèrement un tracé à main levée qui mord sur un mur.
import type { Point } from "./types";

const N = 256; // résolution de la grille (256 × 256 sur toute la map)
const MARGIN = 2.5; // distance mini souhaitée au mur, en cases (~1 % de la map)
const MAX_SHIFT = 6; // déplacement max d'un point, en cases (~2,3 % de la map) → « un tout petit peu »

export type WalkMask = { sdf: Float32Array }; // > 0 dans le sol (distance au mur), < 0 dans un mur

const cache = new Map<string, Promise<WalkMask | null>>();

export function loadWalkMask(src: string): Promise<WalkMask | null> {
  if (!cache.has(src)) cache.set(src, build(src).catch(() => null));
  return cache.get(src)!;
}

async function build(src: string): Promise<WalkMask | null> {
  const img = new Image();
  img.src = src;
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = N;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0, N, N);
  const data = ctx.getImageData(0, 0, N, N).data;
  const floor = new Uint8Array(N * N);
  let count = 0;
  for (let i = 0; i < N * N; i++) {
    floor[i] = data[i * 4 + 3] > 128 ? 1 : 0;
    count += floor[i];
  }
  // radar sans transparence (ou vide) → pas de correction possible
  if (count === 0 || count === N * N) return null;

  const inside = distance(floor, 1); // distance au mur pour les cases de sol
  const outside = distance(floor, 0); // distance au sol pour les cases de mur
  const sdf = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) sdf[i] = floor[i] ? inside[i] : -outside[i];
  return { sdf };
}

// Distance (chanfrein 3-4, deux passes) de chaque case « value » à la case de l'autre type la plus proche
function distance(mask: Uint8Array, value: number) {
  const INF = 1e9;
  const d = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) d[i] = mask[i] === value ? INF : 0;
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= N || y >= N ? INF : d[y * N + x]);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const i = y * N + x;
      if (d[i] === 0) continue;
      d[i] = Math.min(d[i], at(x - 1, y) + 1, at(x, y - 1) + 1, at(x - 1, y - 1) + 1.414, at(x + 1, y - 1) + 1.414);
    }
  for (let y = N - 1; y >= 0; y--)
    for (let x = N - 1; x >= 0; x--) {
      const i = y * N + x;
      if (d[i] === 0) continue;
      d[i] = Math.min(d[i], at(x + 1, y) + 1, at(x, y + 1) + 1, at(x + 1, y + 1) + 1.414, at(x - 1, y + 1) + 1.414);
    }
  return d;
}

// Valeur du champ de distance (interpolée) en un point de la grille
function sample(sdf: Float32Array, gx: number, gy: number) {
  const x = Math.min(N - 1.001, Math.max(0, gx));
  const y = Math.min(N - 1.001, Math.max(0, gy));
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const fx = x - x0, fy = y - y0;
  const v = (xx: number, yy: number) => sdf[yy * N + xx];
  return (
    v(x0, y0) * (1 - fx) * (1 - fy) +
    v(x0 + 1, y0) * fx * (1 - fy) +
    v(x0, y0 + 1) * (1 - fx) * fy +
    v(x0 + 1, y0 + 1) * fx * fy
  );
}

// Moyenne glissante : adoucit les petites corrections pour garder une courbe fluide
function relax(pts: Point[], radius = 2): Point[] {
  return pts.map((p, i) => {
    if (i === 0 || i === pts.length - 1) return p;
    let sx = 0, sy = 0, n = 0;
    for (let k = Math.max(0, i - radius); k <= Math.min(pts.length - 1, i + radius); k++) {
      sx += pts[k].x;
      sy += pts[k].y;
      n++;
    }
    return { x: sx / n, y: sy / n };
  });
}

// Pousse doucement vers le centre du couloir les points trop près d'un mur (ou dedans),
// sans jamais les déplacer de plus de MAX_SHIFT au total.
export function fitToFloor(pts: Point[], mask: WalkMask | null): Point[] {
  if (!mask || pts.length < 2) return pts;
  const { sdf } = mask;
  const origin = pts.map((p) => ({ x: p.x * N, y: p.y * N }));
  let cur = origin.map((p) => ({ ...p }));

  for (let iter = 0; iter < 4; iter++) {
    cur = cur.map((p, i) => {
      const d = sample(sdf, p.x, p.y);
      if (d >= MARGIN) return p;
      // direction « vers le sol » = gradient du champ de distance
      const gx = sample(sdf, p.x + 1, p.y) - sample(sdf, p.x - 1, p.y);
      const gy = sample(sdf, p.x, p.y + 1) - sample(sdf, p.x, p.y - 1);
      const len = Math.hypot(gx, gy);
      if (len < 1e-6) return p;
      const push = Math.min(MARGIN - d, 1.5); // petits pas, plusieurs itérations
      let nx = p.x + (gx / len) * push;
      let ny = p.y + (gy / len) * push;
      // on limite le déplacement total par rapport au tracé d'origine
      const o = origin[i];
      const shift = Math.hypot(nx - o.x, ny - o.y);
      if (shift > MAX_SHIFT) {
        nx = o.x + ((nx - o.x) / shift) * MAX_SHIFT;
        ny = o.y + ((ny - o.y) / shift) * MAX_SHIFT;
      }
      return { x: nx, y: ny };
    });
    cur = relax(cur);
  }
  return cur.map((p) => ({ x: Math.min(1, Math.max(0, p.x / N)), y: Math.min(1, Math.max(0, p.y / N)) }));
}
