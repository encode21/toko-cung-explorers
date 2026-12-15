import { smoothRoadPath } from "./road-path.ts";
import { sampleRide, pathLength } from "./bus-motion.ts";

// One-way median service. The schedule and boarding points are mirrored in world-bus.php.
export const BRT_LEG_MS = 32000,
  BRT_DWELL_MS = 12000;
export const BRT_FLEET = [0, 1, 2, 3, 4, 5];
const plans = [
  ["tj-rasuna", "Rasuna Said", 380, -850, Math.PI],
  ["tj-menteng", "Menteng", 310, -1000, -Math.PI / 2],
  ["tj-bonjol", "Imam Bonjol", 120, -1000, -Math.PI / 2],
  ["tj-thamrin", "Thamrin", -94, -1000, -Math.PI / 2],
  ["tj-sudirman", "Sudirman", -160, -848, 0],
  ["tj-semanggi", "Semanggi Utara", -97, -702, Math.PI / 2],
  ["tj-mansyur", "Mas Mansyur", 108, -702, Math.PI / 2],
  ["tj-kuningan", "Kuningan", 310, -702, Math.PI / 2],
  ["tj-warung-jati", "Warung Jati", 72, 456, Math.PI],
  ["tj-kemang", "Kemang", -40, 342, -Math.PI / 2],
  ["tj-antasari", "Antasari", -186, 456, 0],
  ["tj-simatupang", "Simatupang", -35, 542, Math.PI / 2],
] as const;
export type BrtId = (typeof plans)[number][0];
export const BRT_STOPS = plans.map(([id, label, x, z, yaw]) => ({
  id,
  line: z > 0 ? 2 : 1,
  name: "Halte " + label,
  pose: { x, z },
  yaw,
  board: [x + Math.round(Math.cos(yaw)) * 2.65, 1.06, z - Math.round(Math.sin(yaw)) * 2.65] as [
    number,
    number,
    number,
  ],
}));
export const isBrt = (id: string): id is BrtId => BRT_STOPS.some((s) => s.id === id);
export const brtStop = (id: BrtId) => BRT_STOPS.find((s) => s.id === id)!;
const lines = [BRT_STOPS.slice(0, 8), BRT_STOPS.slice(8)];
export const sameLine = (a: BrtId, b: BrtId) => brtStop(a).line === brtStop(b).line;
export const brtLane = (id: string, x: number, z: number) =>
  id === "rasuna" || id === "sudirman"
    ? z >= -1000 && z <= -702
    : id === "warung-jati" || id === "antasari"
      ? z >= 342 && z <= 542
      : id === "kemang" || id === "simatupang"
        ? x >= -186 && x <= 72
        : (id === "bonjol" || id === "mas-mansyur") && x >= -160 && x <= 380;
export const BRT_LEGS = BRT_STOPS.map(({ pose: a, yaw }, i) => {
  const b = BRT_STOPS[i === 7 ? 0 : i === 11 ? 8 : i + 1]!.pose;
  const corner = Math.abs(Math.sin(yaw)) < 0.5 ? { x: a.x, z: b.z } : { x: b.x, z: a.z };
  const path = smoothRoadPath(a.x === b.x || a.z === b.z ? [a, b] : [a, corner, b], 9);
  return { path, length: pathLength(path) };
});
const interval = 2 * BRT_LEG_MS;
export function brtWindow(id: BrtId, now: number) {
  const stop = brtStop(id),
    line = lines[stop.line - 1]!;
  const offset = line.indexOf(stop) * BRT_LEG_MS,
    cycle = line.length * BRT_LEG_MS;
  let arrivalAt = Math.floor((now - offset) / interval) * interval + offset;
  if (now >= arrivalAt + BRT_DWELL_MS) arrivalAt += interval;
  const shift =
    ((((arrivalAt - offset) % cycle) + cycle) % cycle) / interval + (stop.line === 2 ? 4 : 0);
  return { arrivalAt, departureAt: arrivalAt + BRT_DWELL_MS, shift };
}
export function brtPose(shift: number, now: number) {
  const south = shift >= 4;
  const cycle = lines[south ? 1 : 0]!.length * BRT_LEG_MS;
  const t = (((now - shift * interval) % cycle) + cycle) % cycle;
  const index = Math.floor(t / BRT_LEG_MS) + (south ? 8 : 0);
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
