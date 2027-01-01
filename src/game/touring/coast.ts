import roads from "./roads.json" with { type: "json" };
import survey from "./regions.json" with { type: "json" };
import { outlineDistance } from "./patenggang.ts";

export const SEA_Y = 28;
/** Metres past the waterline. The islets end about 140 m out. */
export const SEA_LIMIT = 185;
const FIRST = 292,
  LAST = 1064;
const line = roads.coast as [number, number, number][];
const clamp = (t: number) => Math.max(0, Math.min(1, t));
const smooth = (t: number) => clamp(t) ** 2 * (3 - 2 * clamp(t));

export function seaDistance(i: number) {
  const rows = survey.coast.shore;
  const k = Math.min(rows.length - 1, Math.max(0, (i - FIRST) / 4));
  const a = rows[Math.floor(k)]!,
    b = rows[Math.ceil(k)]!;
  return a + (b - a) * (k % 1);
}

/** Sloping sand shared by the terrain mesh, its collider and the swimmer. */
export function beachHeight(x: number, z: number, road: number, d: number, beach: number) {
  const cut = smooth((d - 10) / (beach - 10));
  const waves = Math.sin(x * 0.045) + Math.cos(z * 0.07);
  const edge = road - 0.26;
  return edge + (SEA_Y + (beach - d) * 0.12 - edge) * cut + 0.38 * waves * cut;
}

export const islets = (survey.coast.islets as [number, number, number[][]][]).map(
  ([id, i, shape]) => {
    const [a, b] = [line[i]!, line[i + 1]!];
    const dx = b[0] - a[0],
      dz = b[2] - a[2],
      len = Math.hypot(dx, dz);
    const distance = seaDistance(i) + (id === 932744422 ? 78 : 112);
    // Unit vector from the islet to the road.
    const u = dz / len,
      v = -dx / len;
    let edge = 0;
    while (outlineDistance(u * edge, v * edge, shape) < 0) edge += 0.5;
    return { id, i, shape, distance, x: a[0] - distance * u, z: a[2] - distance * v, u, v, edge };
  },
);

/** The cliffs are too steep to climb. A sandbank leads up to the trees on the road side. */
function landing(x: number, z: number) {
  let height = -Infinity;
  for (const s of islets) {
    const p = x - s.x,
      q = z - s.z;
    if (Math.abs(p) > 70 || Math.abs(q) > 70) continue;
    const out = p * s.u + q * s.v - s.edge,
      across = Math.abs(p * s.v - q * s.u);
    if (out < -12) continue;
    height = Math.max(height, 3.97 - 0.3 * Math.max(0, out + 4) - 0.8 * Math.max(0, across - 5));
  }
  return SEA_Y + height;
}
export const seabed = (x: number, z: number, sand: number) => Math.max(sand, landing(x, z));

// The terrain colours its cells by the nearest of these same survey points.
const anchors = line
  .map(([x, y, z], i) => ({ x, y, z, i }))
  .filter(({ i }) => i % 5 === 0 && i >= FIRST - 60 && i <= LAST + 60 && i < line.length - 1);

/** Beach and open water on the seaward side of the southern coast road. */
export function seaAt(x: number, z: number) {
  if (z < 8980 || z > 9760 || x < -420 || x > 6300) return;
  let d = Infinity,
    best = anchors[0]!;
  for (const a of anchors) {
    const r = Math.hypot(a.x - x, a.z - z);
    if (r < d) {
      d = r;
      best = a;
    }
  }
  if (best.i < FIRST || best.i > LAST) return;
  const next = line[best.i + 1]!;
  if ((x - best.x) * (next[2] - best.z) - (z - best.z) * (next[0] - best.x) > 0) return;
  const beach = seaDistance(best.i);
  if (d > beach + SEA_LIMIT + 15) return;
  const floor = seabed(x, z, beachHeight(x, z, best.y, d, beach));
  return { offshore: d - beach, floor, road: best };
}

export function seaWater(x: number, z: number) {
  const sea = seaAt(x, z);
  if (!sea || sea.offshore < -6) return null;
  let depth = SEA_Y - sea.floor;
  for (const s of islets)
    if (Math.abs(x - s.x) < 90 && Math.abs(z - s.z) < 90)
      depth = Math.min(depth, (outlineDistance(x - s.x, z - s.z, s.shape) - 1.7) * 0.32);
  return depth > 0 ? { surface: SEA_Y, floor: SEA_Y - depth, depth } : null;
}
