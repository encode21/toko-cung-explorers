/** Solid things low enough to ride over: village kerbs, a landslide, its rocks and logs. */
type Raised = (x: number, z: number, base: number) => number;
type Box = { x0: number; x1: number; z0: number; z1: number };
const CELL = 16;
const grid = new Map<number, Set<Raised>>();
const key = (i: number, j: number) => i * 100003 + j;
const cells = ({ x0, x1, z0, z1 }: Box) => {
  const list: number[] = [];
  for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++)
    for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) list.push(key(i, j));
  return list;
};

export function registerRaised(items: { box: Box; height: Raised }[]) {
  const placed = items.map(({ box, height }) => ({ height, at: cells(box) }));
  for (const { height, at } of placed)
    for (const k of at) {
      if (!grid.has(k)) grid.set(k, new Set());
      grid.get(k)!.add(height);
    }
  return () => {
    for (const { height, at } of placed)
      for (const k of at) {
        const bucket = grid.get(k);
        bucket?.delete(height);
        if (bucket && !bucket.size) grid.delete(k);
      }
  };
}

/** Ground height with whatever lies on top of it. */
export function raise(x: number, z: number, base: number) {
  let top = base;
  const bucket = grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL)));
  if (bucket) for (const height of bucket) top = Math.max(top, height(x, z, base));
  return top;
}

type Point = readonly [number, number, number];
/** A beam along the ground from a to b (top edge). A tyre takes its edge over `ramp` metres. */
export function beam(a: Point, b: Point, half: number, ramp = 0.45) {
  const dx = b[0] - a[0],
    dz = b[2] - a[2],
    len2 = dx * dx + dz * dz || 1,
    r = half + ramp;
  return {
    box: {
      x0: Math.min(a[0], b[0]) - r,
      x1: Math.max(a[0], b[0]) + r,
      z0: Math.min(a[2], b[2]) - r,
      z1: Math.max(a[2], b[2]) + r,
    },
    height(x: number, z: number, base: number) {
      const t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[2]) * dz) / len2));
      const d = Math.hypot(x - a[0] - dx * t, z - a[2] - dz * t);
      if (d >= r) return base;
      const k = Math.min(1, (r - d) / ramp);
      return base + Math.max(0, a[1] + (b[1] - a[1]) * t - base) * k * k * (3 - 2 * k);
    },
  };
}
