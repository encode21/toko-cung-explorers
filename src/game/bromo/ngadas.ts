import ngadas from "./ngadas.json" with { type: "json" };
import type { OutdoorPart } from "../world/OutdoorBatch";

/** 10 m grid anchored at Ngadas village. See art/world/ngadas.py for the OSM classes. */
export function ngadasLand(x: number, z: number) {
  return ngadas.rows[Math.round((z + 1600) / 10)]?.[Math.round((x + 9800) / 10)];
}

const width = 251;
const rise = 3.45;
const bank = 0.15;
const clamp = (n: number) => Math.min(1, Math.max(0, n));
type Point = { x: number; y: number; z: number; level: number; weight: number };
const samples: Point[] = [];
const cells = new Map<number, Float32Array>();

export function prepareNgadas(
  heights: Uint16Array,
  nearRoad: (x: number, z: number, r: number) => boolean,
) {
  cells.clear();
  for (let z = -1600; z <= 400; z += 10) {
    for (let x = -9800; x <= -7300; x += 10) {
      const k = ((z + 9900) / 10) * 901 + (x + 9900) / 10;
      const y = heights[k]! / 50;
      const steep = Math.hypot(heights[k + 1]! / 50 - y, heights[k + 901]! / 50 - y) / 10;
      const edge = Math.min(x + 9800, -7400 - x, z + 1600, 400 - z);
      // Leave unworked patches around gullies and along the edges of the fields.
      const patch =
        Math.sin(x * 0.028 + z * 0.017) +
        0.77 * Math.cos(z * 0.034 - x * 0.013) +
        0.47 * Math.sin(0.055 * x - 0.038 * z);
      const weight =
        ngadasLand(x, z) === "f" && !nearRoad(x, z, 32)
          ? clamp(edge / 100) *
            clamp((0.57 - steep) / 0.17) *
            clamp((steep - 0.045) / 0.09) *
            clamp((patch + 1.45) / 1.05)
          : 0;
      // A gentle grade across the benches lets the contour bend around spurs.
      let level =
        (y +
          1.75 * Math.sin(0.016 * x + 0.009 * z) +
          1.1 * Math.sin(0.021 * z - 0.006 * x) +
          0.62 * Math.sin(y * 0.39 + 0.017 * x - 0.01 * z)) /
        rise;
      // Snap near-coincident cuts before storing world positions as float32.
      const edgeLevel = Math.floor(level) + 0.5 + (level % 1 < 0.5 ? -bank : bank);
      if (Math.abs(level - edgeLevel) < 0.0002) level = edgeLevel;
      samples[((z + 1600) / 10) * width + (x + 9800) / 10] = { x, y, z, level, weight };
    }
  }
}

// Each bench has a shallow planting surface and a short, steeper earth bank.
// Clip before bending the triangle so both sides of each cut have a shared edge.
function cutTriangle(a: Point, b: Point, c: Point, out: number[]) {
  const low = Math.min(a.level, b.level, c.level),
    high = Math.max(a.level, b.level, c.level);
  let poly = [a, b, c];
  function add(face: Point[]) {
    function emit(p: Point) {
      const t = p.level - Math.floor(p.level);
      const lift = clamp((t - 0.5 + bank) / (2 * bank)) - t;
      out.push(p.x, p.y + lift * rise * 0.91 * p.weight, p.z, p.weight, p.level);
    }
    for (let i = 2; i < face.length; i++) {
      emit(face[0]!);
      emit(face[i - 1]!);
      emit(face[i]!);
    }
  }
  for (let band = Math.floor(low); band < high; band++) {
    for (const cut of [band + 0.5 - bank, band + 0.5 + bank]) {
      if (cut <= low || cut >= high) continue;
      const lower: Point[] = [],
        upper: Point[] = [];
      let u = poly[poly.length - 1]!;
      for (const v of poly) {
        if ((u.level - cut) * (v.level - cut) < 0) {
          const t = (cut - u.level) / (v.level - u.level);
          const hit = {
            x: u.x + (v.x - u.x) * t,
            y: u.y + (v.y - u.y) * t,
            z: u.z + (v.z - u.z) * t,
            level: cut,
            weight: u.weight + (v.weight - u.weight) * t,
          };
          lower.push(hit);
          upper.push(hit);
        }
        if (v.level <= cut) lower.push(v);
        if (v.level >= cut) upper.push(v);
        u = v;
      }
      add(lower);
      poly = upper;
    }
  }
  add(poly);
}

// Triangles in x, y, z, planting weight, original contour order. The renderer,
// Rapier and point queries all use this same piecewise planar surface.
export function terraceCell(x: number, z: number) {
  if (x < -9800 || x >= -7400 || z < -1600 || z >= 400 || !samples.length) return;
  const i = ((z + 1600) / 10) * width + (x + 9800) / 10;
  const a = samples[i]!,
    b = samples[i + width]!,
    c = samples[i + width + 1]!,
    d = samples[i + 1]!;
  if (!a.weight && !b.weight && !c.weight && !d.weight) return;
  let cell = cells.get(i);
  if (!cell) {
    const out: number[] = [];
    cutTriangle(a, b, c, out);
    cutTriangle(a, c, d, out);
    cell = new Float32Array(out);
    cells.set(i, cell);
  }
  return cell;
}

export function ngadasHeight(x: number, z: number): number | undefined {
  const cell = terraceCell(Math.floor(x / 10) * 10, Math.floor(z / 10) * 10);
  if (!cell) return;
  for (let k = 0; k < cell.length; k += 15) {
    const ax = cell[k]!,
      az = cell[k + 2]!;
    const bx = cell[k + 5]! - ax,
      bz = cell[k + 7]! - az;
    const cx = cell[k + 10]! - ax,
      cz = cell[k + 12]! - az;
    const det = bz * cx - bx * cz;
    if (det <= 0) continue;
    const u = ((z - az) * cx - (x - ax) * cz) / det,
      v = ((x - ax) * bz - (z - az) * bx) / det;
    if (u >= -1e-6 && v >= -1e-6 && u + v <= 1.000001)
      return (1 - u - v) * cell[k + 1]! + u * cell[k + 6]! + v * cell[k + 11]!;
  }
  return undefined;
}

export const SHELF = 0.5 - bank;
export const GARDEN_SIZE = 120;
export function ngadasBeds(x: number, z: number) {
  const rows: OutdoorPart[] = [];
  for (let i = x; i < x + GARDEN_SIZE; i += 10)
    for (let j = z; j < z + GARDEN_SIZE; j += 10) {
      const cell = terraceCell(i, j);
      if (!cell) continue;
      for (let k = 0; k < cell.length; k += 15) {
        const level = Math.round((cell[k + 4]! + cell[k + 9]! + cell[k + 14]!) / 3);
        for (const cut of [level - 0.23, level, level + 0.23]) {
          const hits = [];
          for (let e = 0; e < 3; e++) {
            const a = k + 5 * e,
              b = k + 5 * ((e + 1) % 3);
            const u = cell[a + 4]!,
              v = cell[b + 4]!;
            if (u < cut === v < cut) continue;
            const t = (cut - u) / (v - u);
            hits.push([0, 1, 2, 3].map((d) => cell[a + d]! * (1 - t) + cell[b + d]! * t));
          }
          if (hits.length !== 2) continue;
          const a = hits[0]!,
            b = hits[1]!;
          const n = Math.round(Math.hypot(b[0]! - a[0]!, b[2]! - a[2]!) / 1.18);
          for (let r = 0; r < n; r++) {
            const t = (r + 0.5) / n;
            const mix = (d: number) => a[d]! * (1 - t) + b[d]! * t;
            const u = mix(0),
              v = mix(2);
            if (mix(3) < 0.55 || ngadasLand(u, v) !== "f") continue;
            rows.push({
              p: [u, mix(1) - 0.07, v],
              s: [2.1, 1.08, 1.95],
              ry: u + v,
              color: Math.sin(u * 0.11 + v * 0.17) < 0 ? "#5d813b" : "#779542",
            });
          }
        }
      }
    }
  return rows;
}
