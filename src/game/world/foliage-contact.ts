import type { OutdoorPart } from "./OutdoorBatch";

type Patch = { cells: OutdoorPart[][]; radius: number };
const patches = new Set<Patch>();
/** Leafy batches near the player. `radius` is the plant's reach at scale 1. */
export function growFoliage(cells: OutdoorPart[][], radius: number) {
  const patch = { cells, radius };
  patches.add(patch);
  return () => void patches.delete(patch);
}

/** Called once per footstep, so a walk over the 32 m cells is cheap enough. */
export function inFoliage(x: number, feetY: number, z: number) {
  for (const { cells, radius } of patches)
    for (const cell of cells) {
      const [u, , v] = cell[0]!.p;
      if (Math.abs(u - x) > 36 || Math.abs(v - z) > 36) continue;
      for (const { p, s } of cell)
        if (Math.abs(p[1] - feetY) < 1.5 && Math.hypot(p[0] - x, p[2] - z) < radius * s[0])
          return true;
    }
  return false;
}
