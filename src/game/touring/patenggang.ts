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

// A closed tour from the end of the middle pier, around the island and back.
const tour = [
  [-1934.3, 8354],
  [-1926, 8384],
  [-1893, 8428],
  [-1842, 8466],
  [-1817, 8516],
  [-1768, 8536],
  [-1708, 8518],
  [-1698, 8462],
  [-1742, 8420],
  [-1806, 8402],
  [-1868, 8374],
  [-1906, 8340],
  [-1926, 8324],
] as const;
const STEPS = 24;
const track = tour.flatMap(([bx, bz], i) => {
  const [ax, az] = tour.at(i - 1)!,
    [cx, cz] = tour[(i + 1) % tour.length]!,
    [dx, dz] = tour[(i + 2) % tour.length]!;
  const curve = (a: number, b: number, c: number, d: number, t: number) =>
    b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
  return Array.from({ length: STEPS }, (_, k) => ({
    x: curve(ax, bx, cx, dx, k / STEPS),
    z: curve(az, bz, cz, dz, k / STEPS),
    at: 0,
  }));
});
track.push({ ...track[0]! });
for (let i = 1; i < track.length; i++) {
  const a = track[i - 1]!,
    b = track[i]!;
  b.at = a.at + Math.hypot(b.x - a.x, b.z - a.z);
}
const tourLength = track.at(-1)!.at;
function along(distance: number) {
  const s = ((distance % tourLength) + tourLength) % tourLength;
  let low = 0,
    high = track.length - 1;
  while (high - low > 1) {
    const mid = (low + high) >> 1;
    if (track[mid]!.at <= s) low = mid;
    else high = mid;
  }
  const a = track[low]!,
    b = track[high]!,
    t = (s - a.at) / (b.at - a.at);
  return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
}

/** Four launches a quarter tour apart, so one is nearly always at the pier. The period divides the
 *  256 s wave clock without a jump. */
export const LAUNCHES = 4;
export const LAUNCH_PERIOD = 128;
export const LAUNCH_STOP = 20;
const EASE = 9;
const tourTime = (seconds: number, boat: number) =>
  (seconds + (boat * LAUNCH_PERIOD) / LAUNCHES) % LAUNCH_PERIOD;
/** Seconds until this launch leaves the pier, or is back at it. */
export function launchClock(seconds: number, boat: number) {
  const t = tourTime(seconds, boat);
  const docked = t < LAUNCH_STOP;
  return { docked, left: (docked ? LAUNCH_STOP : LAUNCH_PERIOD) - t };
}
/** Seconds until the next launch leaves the pier. */
export const nextLaunch = (seconds: number) =>
  Math.min(
    ...Array.from({ length: LAUNCHES }, (_, boat) => {
      const { docked, left } = launchClock(seconds, boat);
      return docked ? left : left + LAUNCH_STOP;
    }),
  );
// The renderer, passengers and the outboard sound follow the same server-timed tour.
export function launchAt(seconds: number, boat = 0) {
  const t = tourTime(seconds, boat);
  const sail = LAUNCH_PERIOD - LAUNCH_STOP,
    u = Math.max(0, t - LAUNCH_STOP),
    speed = tourLength / (sail - EASE);
  const s =
    u < EASE
      ? (speed * u * u) / (2 * EASE)
      : u > sail - EASE
        ? tourLength - (speed * (sail - u) ** 2) / (2 * EASE)
        : speed * (u - EASE / 2);
  const bow = along(s + 3),
    stern = along(s - 3);
  return { ...along(s), yaw: Math.atan2(bow.x - stern.x, bow.z - stern.z), docked: !u };
}
