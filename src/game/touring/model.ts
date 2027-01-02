import { lakeDistance, LAKE_Y } from "./patenggang.ts";
import { atLakefront, pierRows, pierX, pierY } from "./piers.ts";
import { onPakis, pakisBank } from "./pakis.ts";
import { SEA_LIMIT, SEA_Y, seaAt } from "./coast.ts";
import data from "./roads.json" with { type: "json" };

export type Point = [number, number, number];
export type Branch = "high" | "coast";
export type Route = "main" | Branch | "town" | "pakis";
export const routes: Route[] = ["main", "high", "coast", "town", "pakis"];
export const paths = data as Record<Route, Point[]> & { shore: number[][]; island: number[][] };
export const [malangX, , malangZ] = paths.pakis[0]!;
export const [forkX, , forkZ] = paths.town[0]!;
export const panoramaZones = [
  ["main", 350, 514, "Puncak"],
  ["main", 1256, 1409, "Rancabali"],
  ["main", 1444, 1481, "Situ Patenggang"],
  ["high", 919, 1018, "Batu"],
  ["coast", 791, 905, "Pantai selatan"],
] as const;
export const stops = [
  ["gbk", "GBK Senayan", [-388, 0, -282]],
  ["mas", "Gunung Mas", paths.main[316]!],
  ["tea", "Ciwidey", paths.main[1118]!],
  ["lake", "Situ Patenggang", paths.main[1496]!],
  ["pass", "Gardu Pandang Batu", paths.high[987]!],
  ["bay", "Teluk Selatan", paths.coast[1064]!],
  ["malang", "Alun-alun Malang", paths.pakis[0]!],
] as const;
export const plaza = (x: number, z: number) =>
  Math.abs(x - malangX) <= 86 && Math.abs(z - malangZ) <= 58;
export const pakisLink = (x: number, z: number) => x < 0 && onPakis({ x, z }, 9);
export const atGate = (x: number, z: number) => onPakis({ x, z });
export const entry = (x: number, z: number) => Math.abs(x + 158) < 10 && z >= 850 && z <= 900;
export const atStop = (x: number, z: number) =>
  stops.slice(1).find(([, , p]) => Math.hypot(p[0] - x, p[2] - z) < 33);
export const nearJunction = (x: number, z: number, r = 25) =>
  Math.hypot(x + 2020, z - 8530) < r ||
  Math.hypot(x - forkX, z - forkZ) < r ||
  Math.hypot(x - 8450, z - 7284) < r;
export const halfRoad = 5.2;
export type Segment = {
  route: Route;
  i: number;
  a: Point;
  b: Point;
  dx: number;
  dz: number;
  len: number;
};
// 64 m cells of open land within reach of the streamed terrain on both sides of the road.
const WILD = 265;
const wild = new Set<number>();
const cell = (x: number, z: number) => Math.floor(x / 64) * 1000 + Math.floor(z / 64);
const grid = new Map<number, Segment[]>();
export const segments: Segment[] = [];
for (const route of routes) {
  const ps = paths[route];
  for (let i = 0; i < ps.length - 1; i++) {
    const a = ps[i]!,
      b = ps[i + 1]!,
      dx = b[0] - a[0],
      dz = b[2] - a[2],
      len = Math.hypot(dx, dz);
    const s = { route, i, a, b, dx, dz, len };
    segments.push(s);
    for (const x of [-64, 0, 64])
      for (const z of [-64, 0, 64]) {
        const key = cell(a[0] + x, a[2] + z);
        if (!grid.has(key)) grid.set(key, []);
        grid.get(key)!.push(s);
      }
  }
}
export function nearest(x: number, z: number) {
  if (z < 800) return;
  const list = grid.get(cell(x, z));
  if (!list) return;
  let best: Segment | undefined,
    d2 = 48 ** 2,
    t = 0;
  for (const s of list) {
    const u = x - s.a[0],
      v = z - s.a[2],
      k = Math.max(0, Math.min(1, (u * s.dx + v * s.dz) / (s.len * s.len)));
    const d = (u - k * s.dx) ** 2 + (v - k * s.dz) ** 2;
    if (d < d2) {
      d2 = d;
      best = s;
      t = k;
    }
  }
  if (!best) return;
  const { a, b } = best;
  return { segment: best, distance: Math.sqrt(d2), y: a[1] + t * (b[1] - a[1]), t };
}
export function roadLevel(x: number, z: number) {
  if (pakisLink(x, z)) {
    x += 16945;
    z += 5104;
  }
  if (plaza(x, z)) return 370;
  if (z < 850) return;
  const n = nearest(x, z);
  if (n && (n.distance <= 7.4 || nearJunction(x, z, 13)))
    return n.segment.route === "pakis" ? n.y - pakisBank(x) * (z - 7284) : n.y;
  if (n && n.distance < 28) {
    for (const {
      center: [u, h, v],
      yaw,
      id,
    } of restAreas) {
      if (id === "gbk") continue;
      const side = (x - u) * Math.cos(yaw) - (z - v) * Math.sin(yaw);
      if (
        side > 4 &&
        side < 27 &&
        Math.abs((x - u) * Math.sin(yaw) + (z - v) * Math.cos(yaw)) < 19.5
      )
        return h;
    }
  }
  return undefined;
}
export const onTour = (x: number, z: number) => roadLevel(x, z) !== undefined;
for (const { a } of segments)
  for (let x = Math.floor((a[0] - WILD) / 64); x <= (a[0] + WILD) / 64; x++)
    for (let z = Math.floor((a[2] - WILD) / 64); z <= (a[2] + WILD) / 64; z++)
      if (Math.hypot(x * 64 + 32 - a[0], z * 64 + 32 - a[2]) < WILD) wild.add(x * 1000 + z);
const atLake = (x: number, z: number) => atLakefront(x, z) || lakeDistance(x, z) <= 8;
export const tourRegion = (x: number, z: number) =>
  z > 892 && (plaza(x, z) || atLake(x, z) || wild.has(cell(x, z)) || !!seaAt(x, z));

/** Only for a rescue: `nearest` answers within 48 m of the road. */
export function closestRoad(x: number, z: number) {
  let best = segments[0]!,
    d = Infinity;
  for (const s of segments) {
    const r = Math.hypot(s.a[0] - x, s.a[2] - z);
    if (s.a[2] > 900 && r < d) {
      d = r;
      best = s;
    }
  }
  return best;
}

/** Walkers go anywhere on the land. Recover below the ground or past the end of the terrain. */
export function tourFootRecovery(
  x: number,
  y: number,
  z: number,
  ground = nearest(x, z)?.y,
): Point | undefined {
  if (atLake(x, z)) {
    if (y < LAKE_Y - 5) return [pierX - 5, pierY, pierRows[1]];
    return;
  }
  const sea = seaAt(x, z);
  if (sea) {
    const { offshore, floor, road } = sea;
    if (y < floor - 5) return [x, Math.max(floor, SEA_Y - 1), z];
    if (offshore < SEA_LIMIT) return;
    // Turn swimmers back at the edge of the map without sending them to the road.
    const d = Math.hypot(road.x - x, road.z - z);
    return [x + (road.x - x) / d, y - 0.83, z + (road.z - z) / d];
  }
  if (tourRegion(x, z) && (ground === undefined || y > ground - 5)) return;
  return pointAt(closestRoad(x, z), 6.1);
}
export function pointAt(s: Segment, lateral: number, t = 0): Point {
  return [
    s.a[0] + s.dx * t + (lateral * s.dz) / s.len,
    s.a[1] + (s.b[1] - s.a[1]) * t,
    s.a[2] + s.dz * t - (lateral * s.dx) / s.len,
  ];
}
export const selectedRoute = (r: Route, branch: Branch) =>
  r === "main" || r === branch || r === "town";
export function biome(s: Segment) {
  if (s.route === "coast" && s.i >= 292 && s.i <= 1064) return "coast";
  if (s.route === "main") {
    if (s.i >= 1432) return "lake";
    if ((s.i > 285 && s.i < 526) || s.i >= 1252) return "tea";
    if (
      s.i < 187 ||
      (s.i > 212 && s.i < 286) ||
      (s.i > 525 && s.i < 621) ||
      (s.i > 655 && s.i < 1117) ||
      (s.i > 1127 && s.i < 1191)
    )
      return "village";
  }
  return s.route === "town" || s.route === "pakis" ? "town" : "forest";
}

export function touringAmbience(x: number, z: number) {
  if (z <= 892 || plaza(x, z)) return;
  if (atLake(x, z)) return "highlands";
  if (seaAt(x, z)) return "coast";
  const s = nearest(x, z)?.segment;
  if (!s || s.route === "town" || (s.route === "pakis" && s.i >= 233)) return;
  return biome(s) === "coast" ? "coast" : "highlands";
}

// Keep restart points clear of passing traffic, on the same side as the lay-by.
export const restAreas = stops.map(([id, label, center]) => {
  const [x, y, z] = center,
    s = nearest(x, z)?.segment;
  const yaw = s ? Math.atan2(s.dx, s.dz) : 0;
  const spawn: Point = [
    x + (s ? 12 * Math.cos(yaw) : 0),
    y + 0.83,
    z - (s ? 12 * Math.sin(yaw) : 0),
  ];
  return { id, label, center, yaw, spawn };
});
/** GBK lies in the city, so a rider on the road goes back to one of the other stops. */
export const nearestRest = (x: number, z: number) =>
  restAreas
    .slice(1)
    .reduce((a, b) =>
      Math.hypot(b.center[0] - x, b.center[2] - z) < Math.hypot(a.center[0] - x, a.center[2] - z)
        ? b
        : a,
    );
export const activeBranch = (route: Route | undefined, choice: Branch) =>
  route === "high" || route === "coast" ? route : choice;

export function routeName(s: Segment) {
  if (s.route === "high") return "Pegunungan Batu";
  if (s.route === "coast") return "Pantai selatan";
  if (s.route === "town") return "Kota Malang";
  if (s.route === "pakis") return "Pakis";
  if (s.i < 240) return "Cisarua";
  if (s.i < 415) return "Gunung Mas";
  if (s.i < 540) return "Puncak Pass";
  if (s.i < 711) return "Cipanas";
  if (s.i < 923) return "Cianjur";
  if (s.i < 1069) return "Soreang";
  if (s.i < 1246) return "Ciwidey";
  return s.i < 1417 ? "Rancabali" : "Situ Patenggang";
}
