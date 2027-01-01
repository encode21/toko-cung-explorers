import { playOutside } from "../world/expansion-plan.ts";
import { nearest, plaza } from "./model.ts";
import { pierFloors } from "./piers.ts";

const SIZE = 96,
  CELLS = 24;
const tiles = new Map<number, ArrayLike<number>>();
const key = (x: number, z: number) => Math.round(x / SIZE) * 1000 + Math.round(z / SIZE);

/** Keep the vertices of a mounted 96 m terrain tile for height lookups. */
export function registerLand(x: number, z: number, positions: ArrayLike<number>) {
  const id = key(x, z);
  tiles.set(id, positions);
  return () => {
    if (tiles.get(id) === positions) tiles.delete(id);
  };
}

/** Terrain height on the same triangles as its mesh and collider. */
export function landAt(x: number, z: number) {
  const land = tiles.get(key(x, z));
  if (!land || (z <= 892 && playOutside(x, z) <= 0)) return;
  const u = ((x / SIZE + 0.5 - Math.round(x / SIZE)) * CELLS) % CELLS,
    v = ((z / SIZE + 0.5 - Math.round(z / SIZE)) * CELLS) % CELLS;
  const i = Math.floor(u),
    j = Math.floor(v),
    a = u - i,
    b = v - j;
  const h = (di: number, dj: number) => land[((j + dj) * (CELLS + 1) + i + di) * 3 + 1]!;
  return a + b <= 1
    ? h(0, 0) + (h(1, 0) - h(0, 0)) * a + (h(0, 1) - h(0, 0)) * b
    : h(1, 1) + (h(0, 1) - h(1, 1)) * (1 - a) + (h(1, 0) - h(1, 1)) * (1 - b);
}

export const onPier = (x: number, z: number) =>
  pierFloors.some(({ p, half }) => Math.abs(x - p[0]) <= half[0] && Math.abs(z - p[2]) <= half[2]);

/** Ground beside the touring road, easing down from the asphalt over the shoulder. */
export function offRoadLevel(x: number, z: number) {
  if (onPier(x, z)) return pierFloors[0]!.p[1] + pierFloors[0]!.half[1];
  const land = landAt(x, z);
  if (land === undefined || plaza(x, z)) return land;
  const n = nearest(x, z);
  if (!n || n.distance >= 9.4) return land;
  const t = Math.max(0, (n.distance - 7.4) / 2);
  return n.y + (land - n.y) * t;
}
