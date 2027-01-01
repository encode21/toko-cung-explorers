import type { BenchSpot } from "./street-props";
import type { OutdoorPart } from "./OutdoorBatch.tsx";
import { GBK, GBK_ARENAS, GBK_FIELDS, GBK_WALKS } from "./gbk-layout.ts";

export const obstructs = (x: number, z: number, gap = 1) =>
  GBK_WALKS.some(
    ([u, v, w, d]) => Math.abs(x - u) < w / 2 + gap && Math.abs(z - v) < d / 2 + gap,
  ) ||
  GBK_FIELDS.some(
    ([, u, v, w, d]) => Math.abs(x - u) < w / 2 + gap && Math.abs(z - v) < d / 2 + gap,
  ) ||
  GBK_ARENAS.some(
    ({ marker: [u, v], size: [w, d] }) =>
      Math.abs(x - u) < w / 2 + gap && Math.abs(z - v) < d / 2 + gap,
  );

const trees: OutdoorPart[] = [];
/** Lamp posts around the stadium promenade; `a` faces away from the stadium. */
export const GBK_LAMPS: { x: number; z: number; a: number }[] = [];
for (const [x, z, count, dx, dz] of [
  [-474, -411, 10, 0, 5],
  [-474, -333, 10, 0, 5],
  [-427, -413, 8, 0, 6],
  [-412, -412, 5, 5, 0],
  [-401, -325, 4, 0, 6],
  [-399, -295, 4, 6, 0],
  [-351, -295, 6, 6, 0],
  [-317, -413, 4, 0, 6],
  [-259, -416, 4, 5, 0],
  [-253, -358, 9, 0, 5],
  [-445, -415, 3, 5, 0],
  [-460, -321, 6, 6, 0],
  [-307, -282, 11, 6, 0],
  [-470, -455, 7, 6, 0],
  [-269, -413, 2, 5, 0],
] as const) {
  for (let i = 0; i < count; i++) {
    if (obstructs(x + dx * i, z + dz * i)) continue;
    const size = 1.05 + 0.19 * Math.sin(i * 53 + x);
    trees.push({
      p: [x + dx * i, -0.04, z + dz * i],
      s: [size, 1.4 * size, size],
      ry: i * 2.4,
      color: "#99b779",
    });
  }
}
for (let i = 0; i < 32; i++) {
  const a = (i * Math.PI) / 16,
    sx = Math.sin(a),
    sz = Math.cos(a);
  if (i % 8 === 0 || i === 2 || i === 30) continue;
  const x = GBK.x + 56 * sx,
    z = GBK.z + 60 * sz;
  if (obstructs(x, z)) continue;
  GBK_LAMPS.push({ x, z, a });
  if (i % 2 && !obstructs(x + 3 * sx, z + 3 * sz))
    trees.push({ p: [x + 3 * sx, 0, z + 3 * sz], s: [1.2, 1.7, 1.2], ry: a, color: "#9abb80" });
}
export const GBK_TREES = trees;
export const GBK_BENCHES: BenchSpot[] = GBK_LAMPS.map(({ x, z, a }, i) => ({
  id: `bench-gbk-walk-${i}`,
  label: "GBK Senayan",
  position: [x + 1.7 * Math.cos(a), 0, z - 1.7 * Math.sin(a)],
  yaw: a + Math.PI,
  seatHeight: 0.515,
  radius: 1.5,
}));
