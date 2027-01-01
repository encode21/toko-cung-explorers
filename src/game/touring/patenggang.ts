import paths from "./roads.json" with { type: "json" };

export const LAKE_Y = 274.4;
export const shoreX = 78,
  shoreZ = -168;

// Keep the island, shallows and deep water on the same height profile as the terrain.
export function lakeBed(x: number, z: number, bank: number) {
  const island = outlineDistance(x - shoreX, z - shoreZ, paths.island);
  return LAKE_Y + Math.max(-2.1, bank * 0.42, Math.min(2.34, (1.7 - island) * 0.32));
}

export function lakeWater(x: number, z: number) {
  const bank = lakeDistance(x, z);
  if (bank >= 0) return null;
  const floor = lakeBed(x, z, bank);
  return floor < LAKE_Y ? { surface: LAKE_Y, floor, depth: LAKE_Y - floor } : null;
}

// Cover the lake even in the 96 m streaming cells far from the touring road.
export const lakeCell = (x: number, z: number) =>
  x >= -2112 && x <= -1248 && z >= 7872 && z <= 8832;

// Signed metres to the actual shoreline, negative over water.
export function lakeDistance(x: number, z: number) {
  if (x < -2070 || x > -1310 || z < 7910 || z > 8760) return 90;
  return outlineDistance(x - shoreX, z - shoreZ, paths.shore);
}

export function outlineDistance(x: number, z: number, polygon: number[][]) {
  let distance = 90 ** 2;
  let inside = false;
  let [a, b] = polygon.at(-1)!;
  for (const [u, v] of polygon) {
    const dx = a! - u!,
      dz = b! - v!;
    if (v! > z !== b! > z && x < (dx * (z - v!)) / dz + u!) inside = !inside;
    const t = Math.max(0, Math.min(1, ((x - u!) * dx + (z - v!) * dz) / (dx * dx + dz * dz || 1)));
    distance = Math.min(distance, (x - u! - dx * t) ** 2 + (z - v! - dz * t) ** 2);
    a = u;
    b = v;
  }
  return (inside ? -1 : 1) * Math.sqrt(distance);
}

// The renderer and the outboard sound follow the same server-timed circuit.
export function launchAt(seconds: number) {
  const angle = (seconds * Math.PI) / 32;
  const s = Math.sin(angle),
    c = Math.cos(angle);
  return { x: -1909 + 12 * s, z: 8350 + 48 * c, yaw: Math.atan2(12 * c, -48 * s) };
}
