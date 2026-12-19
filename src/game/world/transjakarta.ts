import { HI } from "./bundaran-hi.ts";
import { smoothRoadPath } from "./road-path.ts";
import { sampleRide, pathLength } from "./bus-motion.ts";

// One-way median service. The schedule and boarding points are mirrored in world-bus.php.
export const BRT_LEG_MS = 32000,
  BRT_DWELL_MS = 12000;
export const BRT_FLEET = [0, 1, 2, 3, 4, 5, 6, 7];
const plans = [
  ["tj-rasuna", "Rasuna Said", 380, -850, Math.PI],
  ["tj-menteng", "Menteng", 310, -1000, -Math.PI / 2],
  ["tj-bonjol", "Imam Bonjol", 120, -1000, -Math.PI / 2],
  ["tj-thamrin", "Bundaran HI · Thamrin", -94, -1000, -Math.PI / 2],
  ["tj-sudirman", "Sudirman", -160, -848, 0],
  ["tj-semanggi", "Semanggi Utara", -97, -702, Math.PI / 2],
  ["tj-mansyur", "Mas Mansyur", 108, -702, Math.PI / 2],
  ["tj-kuningan", "Kuningan", 310, -702, Math.PI / 2],
  ["tj-warung-jati", "Warung Jati", 72, 456, Math.PI],
  ["tj-kemang", "Kemang", -40, 342, -Math.PI / 2],
  ["tj-antasari", "Antasari", -186, 456, 0],
  ["tj-simatupang", "Simatupang", -35, 542, Math.PI / 2],
  ["tj-cawang", "Cawang", 566, 20, -Math.PI / 2],
  ["tj-pasar-minggu", "Pasar Minggu", 394, 100, 0],
  ["tj-dewi-sartika", "Dewi Sartika", 523, 144, Math.PI / 2],
  ["tj-cawang-sentral", "Cawang Sentral", 652, 64, Math.PI],
] as const;
export type BrtId = (typeof plans)[number][0];
// First stop and first bus of each corridor. New corridors go at the end of both lists.
const LINES = [
  { stop: 0, bus: 0 },
  { stop: 8, bus: 4 },
  { stop: 12, bus: 6 },
];
export const brtLineOf = (shift: number) => LINES.filter((l) => shift >= l.bus).length;
export const BRT_PLATFORM = { width: 3, length: 12.6, height: 0.64, ramp: 8.5, roof: 3.55 };
export const BRT_BRIDGE = {
  height: 5.7,
  z: BRT_PLATFORM.length / 2 + BRT_PLATFORM.ramp + 1.1,
  halfDepth: 1.1,
  stairsX: 11.47,
  busStairsX: 14.17,
  stairStart: 4,
  floor: 0.084,
};
export const BRT_OFFSET = 3.25;
export const BRT_STOPS = plans.map(([id, label, x, z, yaw], index) => ({
  id,
  line: LINES.filter((l) => index >= l.stop).length,
  name: "Halte " + label,
  // The passenger island sits on the centreline. The bus opens its local +X doors toward it.
  pose: {
    x: x - Math.round(Math.cos(yaw)) * BRT_OFFSET,
    z: z + Math.round(Math.sin(yaw)) * BRT_OFFSET,
  },
  yaw,
  board: [x, BRT_PLATFORM.height + 0.83, z] as [number, number, number],
}));
// Stop-local coordinates. +Z follows the bus nose toward the bridge.
export function stationPoint(stop: (typeof BRT_STOPS)[number], x: number, z: number) {
  const dx = x - stop.board[0],
    dz = z - stop.board[2];
  const c = Math.round(Math.cos(stop.yaw)),
    s = Math.round(Math.sin(stop.yaw));
  const cross = dx * c - dz * s;
  return {
    side: Math.abs(cross),
    stairs: cross < 0 ? BRT_BRIDGE.busStairsX : BRT_BRIDGE.stairsX,
    along: dx * s + dz * c,
  };
}
export function inBridgeApproach(x: number, z: number) {
  return BRT_STOPS.some((stop) => {
    const { side, along, stairs } = stationPoint(stop, x, z);
    return Math.abs(side - stairs) < 3.8 && along > 1 && along < 19;
  });
}
export const isBrt = (id: string): id is BrtId => BRT_STOPS.some((s) => s.id === id);
export const brtStop = (id: BrtId) => BRT_STOPS.find((s) => s.id === id)!;
const lines = LINES.map((_, i) => BRT_STOPS.filter((s) => s.line === i + 1));
export const sameLine = (a: BrtId, b: BrtId) => brtStop(a).line === brtStop(b).line;
export const BRT_LEGS = BRT_STOPS.map(({ id, pose: a, yaw, line }, i) => {
  const b = (BRT_STOPS[i + 1]?.line === line ? BRT_STOPS[i + 1]! : lines[line - 1]![0]!).pose;
  const corner = Math.abs(Math.sin(yaw)) < 0.5 ? { x: a.x, z: b.z } : { x: b.x, z: a.z };
  // From Imam Bonjol, follow the southeast quadrant clockwise into Sudirman.
  const path =
    id === "tj-thamrin"
      ? smoothRoadPath(
          [
            a,
            { x: HI.x + 39, z: a.z },
            { x: HI.x + 20, z: HI.z + 1.5 },
            { x: HI.x + 14, z: HI.z + 8 },
            { x: HI.x + 8, z: HI.z + 14 },
            { x: HI.x + 1.5, z: HI.z + 20 },
            { x: b.x, z: HI.z + 39 },
            b,
          ],
          12,
        )
      : smoothRoadPath(a.x === b.x || a.z === b.z ? [a, b] : [a, corner, b], 9);
  return { path, length: pathLength(path) };
});
// Each rectangular service loop runs on the outside of the median. The other
// half of the street stays at its original width, including at the platforms.
export const BRT_WIDTH = 3.5;
export const BRT_DIVIDER = BRT_OFFSET + BRT_WIDTH / 2 + 0.35;
export const BRT_EDGE = 12.4;
// Two ordinary lanes still have to fit past a platform on the opposite half of the street.
export const BRT_OPPOSITE = 8.4;
const corridors = new Map<string, { start: number; end: number; side: number; axis: "x" | "z" }>();
for (const [line, ids] of [
  [lines[0]!, ["rasuna", "bonjol", "sudirman", "mas-mansyur"]],
  [lines[1]!, ["warung-jati", "kemang", "antasari", "simatupang"]],
  [lines[2]!, ["sutoyo", "haryono", "pasar-minggu", "dewi-sartika"]],
] as const) {
  const xs = line.map((s) => s.board[0]),
    zs = line.map((s) => s.board[2]);
  ids.forEach((id, index) => {
    const axis = index % 2 ? "x" : "z";
    const coordinates = axis === "x" ? xs : zs;
    corridors.set(id, {
      axis,
      start: Math.min(...coordinates),
      end: Math.max(...coordinates),
      side: index === 0 || index === 3 ? 1 : -1,
    });
  });
}
export const brtCorridor = (id: string) => corridors.get(id);
export function brtLane(id: string, x: number, z: number) {
  const section = corridors.get(id);
  if (!section) return false;
  const t = section.axis === "x" ? x : z;
  return t >= section.start - BRT_OFFSET && t <= section.end + BRT_OFFSET;
}
export function roadEdge(road: { id: string; width: number }, side: number, at: number) {
  const c = corridors.get(road.id);
  if (!c || at < c.start || at > c.end) return road.width / 2;
  return c.side === side ? BRT_EDGE : Math.max(BRT_OPPOSITE, road.width / 2);
}

// Only long, straight lengths of the actual red path can carry concrete.
// Break before the first curve so the bus overhang clears the last block.
export const BRT_SEPARATORS = BRT_LEGS.flatMap(({ path }) =>
  path.slice(1).flatMap((b, i) => {
    const a = path[i]!,
      dx = b.x - a.x,
      dz = b.z - a.z;
    const length = Math.hypot(dx, dz);
    if (length < 6 || (dx && dz)) return [];
    const run = length - (i ? 5 : 0) - (i + 2 < path.length ? 5 : 0);
    if (run < 2) return [];
    const count = Math.ceil(run / 5),
      size = run / count;
    const off = BRT_DIVIDER - BRT_OFFSET;
    return Array.from({ length: count }, (_, k) => {
      const t = (i ? 5 : 0) + (k + 0.5) * size;
      return {
        x: a.x + (dx * t - dz * off) / length,
        z: a.z + (dz * t + dx * off) / length,
        w: dx ? size - 0.09 : 0.4,
        d: dz ? size - 0.09 : 0.4,
      };
    });
  }),
);
const interval = 2 * BRT_LEG_MS;
export function brtWindow(id: BrtId, now: number) {
  const stop = brtStop(id),
    line = lines[stop.line - 1]!;
  const offset = line.indexOf(stop) * BRT_LEG_MS,
    cycle = line.length * BRT_LEG_MS;
  let arrivalAt = Math.floor((now - offset) / interval) * interval + offset;
  if (now >= arrivalAt + BRT_DWELL_MS) arrivalAt += interval;
  const shift =
    ((((arrivalAt - offset) % cycle) + cycle) % cycle) / interval + LINES[stop.line - 1]!.bus;
  return { arrivalAt, departureAt: arrivalAt + BRT_DWELL_MS, shift };
}
export function brtPose(shift: number, now: number) {
  const line = brtLineOf(shift) - 1;
  const cycle = lines[line]!.length * BRT_LEG_MS;
  const t = (((now - shift * interval) % cycle) + cycle) % cycle;
  const index = Math.floor(t / BRT_LEG_MS) + LINES[line]!.stop;
  const { path, length } = BRT_LEGS[index]!;
  const age = t % BRT_LEG_MS;
  const sec = Math.max(0, age - BRT_DWELL_MS) / 1000;
  const duration = (BRT_LEG_MS - BRT_DWELL_MS) / 1000;
  const ramp = 3,
    max = length / (duration - ramp);
  const speed = max * Math.min(1, sec / ramp, (duration - sec) / ramp);
  const distance =
    sec < ramp
      ? (speed * sec) / 2
      : sec > duration - ramp
        ? length - (speed * (duration - sec)) / 2
        : max * (sec - ramp / 2);
  return {
    ...sampleRide(path, distance),
    distance,
    speed,
    door: Math.max(0, Math.min(1, age / 600, (BRT_DWELL_MS - age) / 600)),
  };
}
export function brtArrival(from: BrtId, to: BrtId, arrivalAt: number) {
  const line = lines[brtStop(from).line - 1]!,
    count = line.length;
  const n = line.indexOf(brtStop(to)) - line.indexOf(brtStop(from));
  return arrivalAt + ((n + count) % count) * BRT_LEG_MS;
}
