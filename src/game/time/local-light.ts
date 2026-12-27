import type { OutdoorPart } from "../world/OutdoorBatch";

// Index once on mount. Large boulevards have hundreds of pools but the player
// only samples nine cells. Keys are unique throughout the playable world.
const cells = new Map<number, Set<OutdoorPart>>();
const cell = (x: number, z: number) => Math.floor(x / 12) * 10000 + Math.floor(z / 12);

export function registerPools(items: OutdoorPart[]) {
  for (const item of items) {
    const key = cell(item.p[0], item.p[2]);
    if (!cells.has(key)) cells.set(key, new Set());
    cells.get(key)!.add(item);
  }
  return () => {
    for (const item of items) {
      const key = cell(item.p[0], item.p[2]);
      const group = cells.get(key);
      group?.delete(item);
      if (!group?.size) cells.delete(key);
    }
  };
}

export function nearestPool(x: number, y: number, z: number) {
  const center = cell(x, z);
  let best = 64;
  let found: OutdoorPart | undefined;
  for (let i = -1; i <= 1; i++)
    for (let j = -1; j <= 1; j++) {
      const group = cells.get(center + i * 10000 + j);
      if (!group) continue;
      for (const p of group) {
        const dx = x - p.p[0],
          dz = z - p.p[2];
        const dy = y - 0.83 - p.p[1];
        const distance = dx * dx + dz * dz + dy * dy * 5;
        if (distance < best && distance < Math.max(9, p.s[0] * p.s[2] * 0.4)) {
          found = p;
          best = distance;
        }
      }
    }
  return found;
}
