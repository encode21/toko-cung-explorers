// One continuous sagittal part, with a matched row of roots on either side.
// The 2D plane is an unwrapped scalp in degrees. Each column is a line of
// growth running from the part to a split in the fringe or nape.
import { roots, rad, dome, ease, mix } from "./form.mjs";
const { sin, cos, PI, hypot, atan2, abs, round } = Math;
export const counts = [3, 4, 4, 4, 3, 4, 3, 5, 4, 4, 4, 4, 4, 4, 5, 4, 5, 4, 4, 3, 3];
export const lengthSteps = [
  8, 10, 10, 11, 17, 17, 13, 14, 13, 13, 13, 14, 14, 12, 12, 11, 11, 11, 11, 9, 9,
];
const start = counts.map((n, i) => counts.slice(0, i).reduce((a, b) => a + b, 0));
const middle = start[6],
  back = start[16] - middle;
export const placement = [
  [-96, 92],
  [-77, 90],
  [-55, 81],
  [-39, 74],
  [-25, 68],
  [-16.2, 66],
  [0, 70],
  [9, 69],
  [27, 74],
  [41, 80],
  [53, 84],
  [66, 84],
  [83, 84],
  [105, 92],
  [128, 103],
  [151, 109],
  [172, 114],
  [194, 112],
  [215, 106],
  [235, 97],
  [250, 95],
  [264, 92],
];
const radial = (a, r) => [sin(a * rad) * r, cos(a * rad) * r];
function cubic(a, b, c, d, t) {
  const s = 1 - t;
  return s * s * s * a + 3 * s * s * t * b + 3 * s * t * t * c + t * t * t * d;
}
// Master line of the part. Anchor widths vary fore to aft. Each side
// reuses the same vertex index at a given station; the two ridges then
// sweep away from that line on independent paths.
const part = [
  [0, 0, 54.8],
  [3, 0.32, 50.5],
  [7, -0.41, 44.1],
  [11, 0.6, 36.5],
  [15, 1.8, 27.7],
  [19, 2.6, 17.8],
  [22, 2.18, 10.5],
  [26, 1.67, 4],
  [30, 0.05, -3.4],
  [34, -1.7, -10.3],
  [37, -2.2, -16],
  [41, -2.35, -23.8],
];
export function origin(k, u) {
  const idx = (start[k] + counts[k] * u - middle + 82) % 82;
  const j = Math.min(idx, 82 - idx);
  const h = part.findIndex(([n]) => n >= j);
  if (!h) return part[0].slice(1);
  const [l, x, y] = part[h - 1],
    [q, a, b] = part[h];
  return [mix(x, a, (j - l) / (q - l)), mix(y, b, (j - l) / (q - l))];
}
// Tangent and sweep in degrees on the flattened chart. Each row is the
// boundary of one lock at the seam, through the crown and into its tip.
const curves = [
  [-36, -1, -29, 4],
  [-35, -5, -24, 8],
  [-30, -4, -17, 6],
  [-22, -4, -14, 4],
  [-15, -3.1, -9, 4],
  [-9, -1.8, -5, 1],
  [0, 0, 0, 0],
  [6, -1.3, 4, 1],
  [18, -3, 11, 5],
  [27, -5, 17, 11],
  [35, -6, 22, 13],
  [38, -4, 24, 11],
  [37, 1, 24, 8],
  [38, -4, 23, 5],
  [32, -8, 21, 0],
  [23, -14, 16, -3],
  [0, -22, 0, -6],
  [-19, -20, -12, -5],
  [-33, -15, -19, -2],
  [-39, -7, -26, 3],
  [-41, -1, -29, 7],
  [-36, -1, -29, 4],
];
export function chart(k, u, t, revised = false) {
  const points = revised ? placement : roots;
  const a = mix(points[k][0], points[k + 1][0], u),
    r = mix(points[k][1], points[k + 1][1], u);
  if (t === 1) return [a, r];
  const [x, y] = radial(a, r),
    [x0, y0] = origin(k, u);
  const [tx, ty, bx, by] = curves[k].map((v, i) => mix(v, curves[k + 1][i], u));
  const sx = cubic(x0, x0 + tx, x * 0.65 + bx * 0.6, x, t);
  const sy = cubic(y0, y0 + ty, mix(y0, y, 0.6) + by, y, t);
  return [atan2(sx, sy) / rad, hypot(sx, sy)];
}
export function stations(k, u) {
  const [x, y] = origin(k, u),
    [a, r] = chart(k, u, 1, true),
    [ex, ey] = radial(a, r);
  return Math.max(4, round(2 + hypot(ex - x, ey - y) / 8.4));
}
export function step(k, u, t) {
  // Offset sections so secondary edges never form a horizontal ring.
  const s = (start[k] + counts[k] * u) % 82;
  return t + sin(PI * t) * (0.027 * sin(s * 1.57) + 0.016 * cos(s * 1.071));
}

export function basePoint(k, u, t) {
  const [a, l] = chart(k, u, t, true);
  return [a, l, ...dome(a, l).toArray()];
}

export const ends = [
  124, 130, 129, 124, 121, 123, 99, 110, 126, 124, 118, 128, 135, 149, 150, 154, 156, 150, 145, 143,
  140,
];
