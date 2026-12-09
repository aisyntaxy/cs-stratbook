// Outils de géométrie pour les chemins (coordonnées normalisées 0 → 1)
import type { Point } from "./types";

export function dist(a: Point, b: Point) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function pathLength(pts: Point[]) {
  let total = 0;
  for (let i = 1; i < pts.length; i++) total += dist(pts[i - 1], pts[i]);
  return total;
}

// Décale un chemin sur le côté (perpendiculairement à sa direction en chaque point).
// Sert à poser le même chemin pour plusieurs joueurs sans que les tracés se superposent.
export function offsetPath(pts: Point[], d: number): Point[] {
  if (d === 0 || pts.length < 2) return pts.map((p) => ({ ...p }));
  return pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    const len = dist(a, b) || 1;
    // normale = direction tournée de 90°
    return { x: p.x - ((b.y - a.y) / len) * d, y: p.y + ((b.x - a.x) / len) * d };
  });
}

// Retire les points quasi identiques qui se suivent (double-clic, tremblements)
export function dedupe(pts: Point[], min = 0.005) {
  return pts.filter((p, i) => i === 0 || dist(p, pts[i - 1]) > min);
}

// Simplification Ramer–Douglas–Peucker : garde la forme d'un tracé à main levée
// avec beaucoup moins de points (plus facile à stocker et à lisser)
export function simplify(pts: Point[], tolerance = 0.004): Point[] {
  if (pts.length <= 2) return pts;
  const first = pts[0];
  const last = pts[pts.length - 1];
  let maxD = 0;
  let index = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const d = distToSegment(pts[i], first, last);
    if (d > maxD) {
      maxD = d;
      index = i;
    }
  }
  if (maxD <= tolerance) return [first, last];
  const left = simplify(pts.slice(0, index + 1), tolerance);
  const right = simplify(pts.slice(index), tolerance);
  return [...left.slice(0, -1), ...right];
}

function distToSegment(p: Point, a: Point, b: Point) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return dist(p, a);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
  return dist(p, { x: a.x + t * dx, y: a.y + t * dy });
}

// Courbe lisse (Catmull-Rom centripète) passant par tous les points.
// Renvoie une liste de points serrés, utilisée pour l'affichage ET l'animation.
export function smooth(pts: Point[], samplesPerSegment = 12): Point[] {
  if (pts.length < 3) return pts;
  const out: Point[] = [pts[0]];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? pts[i + 1];
    // paramétrage centripète : évite les boucles et dépassements dans les virages serrés
    // Chaque intervalle a une taille minimale : sinon, au bout du tracé (p2 = p3),
    // une division par zéro tirait la courbe vers (0, 0) = le coin en haut à gauche.
    const step = (a: Point, b: Point) => Math.max(Math.sqrt(dist(a, b)), 1e-4);
    const t0 = 0;
    const t1 = t0 + step(p0, p1);
    const t2 = t1 + step(p1, p2);
    const t3 = t2 + step(p2, p3);
    for (let s = 1; s <= samplesPerSegment; s++) {
      const t = t1 + ((t2 - t1) * s) / samplesPerSegment;
      out.push(catmull(p0, p1, p2, p3, t0, t1, t2, t3, t));
    }
  }
  return out;
}

function lerp(a: Point, b: Point, ta: number, tb: number, t: number): Point {
  const d = tb - ta;
  if (d === 0) return a;
  const u = (tb - t) / d;
  const v = (t - ta) / d;
  return { x: a.x * u + b.x * v, y: a.y * u + b.y * v };
}

function catmull(
  p0: Point, p1: Point, p2: Point, p3: Point,
  t0: number, t1: number, t2: number, t3: number, t: number,
): Point {
  const a1 = lerp(p0, p1, t0, t1, t);
  const a2 = lerp(p1, p2, t1, t2, t);
  const a3 = lerp(p2, p3, t2, t3, t);
  const b1 = lerp(a1, a2, t0, t2, t);
  const b2 = lerp(a2, a3, t1, t3, t);
  return lerp(b1, b2, t1, t2, t);
}

// Chaîne SVG "x,y x,y …" à partir de points normalisés
export function toSvgPoints(pts: Point[], scale: number) {
  return pts.map((p) => `${p.x * scale},${p.y * scale}`).join(" ");
}
