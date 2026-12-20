import { carBays, parkingQueue, parkingStop } from "./jemplang-parking";
import { routes, type Point } from "./model.ts";

/**
 * Cars from Jakarta drive the toll road and the mountain road, park at Jemplang and go home.
 * Positions come from the shared clock, so every player meets the same traffic.
 */
const path = routes.malang;
const along = [0];
for (let i = 1; i < path.length; i++)
  along.push(
    along[i - 1]! + Math.hypot(path[i]![0] - path[i - 1]![0], path[i]![1] - path[i - 1]![1]),
  );
// The mountain road opens onto the Jemplang lot just past the guardrail.
const LENGTH = along.at(-1)! - 60;
const smooth = (v: number, from: number, to: number) => {
  const t = Math.max(0, Math.min(1, (v - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

function centre(s: number): Point {
  let low = 0,
    high = along.length - 1;
  while (high - low > 1) {
    const mid = (low + high) >> 1;
    if (along[mid]! <= s) low = mid;
    else high = mid;
  }
  const t = (s - along[low]!) / (along[high]! - along[low]!);
  const a = path[low]!,
    b = path[high]!;
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}
function speedAt(s: number) {
  const z = centre(s)[1];
  const open = mix(11, 20, smooth(z, 2230, 2420));
  return mix(5, open, smooth(Math.abs(z - 2300), 12, 85));
}
const STEPS = Math.ceil(LENGTH / 2);
const STEP = LENGTH / STEPS;
const times = [0];
for (let i = 0; i < STEPS; i++) times.push(times.at(-1)! + STEP / speedAt((i + 0.5) * STEP));
const OUTBOUND = times.at(-1)!;
const stop = parkingStop(
  "car",
  roadPose(LENGTH, false, false),
  roadPose(LENGTH, true, false),
  speedAt(LENGTH),
);
/** Seconds for the whole round trip including the parking stop. */
export const TOLL_LOOP = 2 * OUTBOUND + stop.duration;

const KINDS = ["family-mpv", "city-car", "sedan", "double-cabin", "family-mpv", "sport"] as const;
const PAINT = ["#eeeae4", "#d7604b", "#547faa", "#c1c5c8", "#2f3640", "#7fbfc7", "#e4ab47"];
export const tollCars = (() => {
  const count = Math.floor(TOLL_LOOP / 13 / carBays.length) * carBays.length;
  return Array.from({ length: count }, (_, i) => ({
    bay: i % carBays.length,
    kind: KINDS[(i * 5 + (i >> 2)) % KINDS.length]!,
    color: PAINT[(i * 3 + (i >> 3)) % PAINT.length]!,
    /** Some overtake in the lane next to the barrier. */
    inner: i % 4 === 2,
    offset: ((i + 0.3 * Math.sin(i * 12.9)) * TOLL_LOOP) / count,
  }));
})();
export type TollCar = (typeof tollCars)[number];
export const carParking = () => parkingQueue(carBays, tollCars, OUTBOUND, TOLL_LOOP - OUTBOUND);
export const tollTravel = (car: TollCar, seconds: number) =>
  (((seconds + car.offset) % TOLL_LOOP) + TOLL_LOOP) % TOLL_LOOP;

/** Pose at `t` seconds into the round trip. */
export function tollCarAt(t: number, inner: boolean, bay = 0) {
  if (t >= OUTBOUND && t < OUTBOUND + stop.duration) return stop.at(t - OUTBOUND, bay);
  const back = t >= OUTBOUND;
  if (back) t = TOLL_LOOP - t;
  let low = 0,
    high = times.length - 1;
  while (high - low > 1) {
    const mid = (low + high) >> 1;
    if (times[mid]! <= t) low = mid;
    else high = mid;
  }
  const s = STEP * (low + (t - times[low]!) / (times[high]! - times[low]!));
  return roadPose(s, back, inner);
}

function roadPose(s: number, back: boolean, inner: boolean) {
  const [x, z] = centre(s);
  const a = centre(Math.max(0, s - 5)),
    b = centre(s + 5);
  const yaw = Math.atan2(b[0] - a[0], b[1] - a[1]) + (back ? Math.PI : 0);
  // Two lanes each way on the toll road, the booth's single lane, then the mountain road.
  // Keep the inbound inner lane free while players emerge from the tunnel.
  const overtake = inner && !back ? smooth(z, 2800, 2900) : 0;
  const toll = mix(3, inner ? mix(2.7, 5.9, overtake) : 5.9, smooth(z, 2325, 2400));
  const lane = mix(1.95, toll, smooth(z, 2235, 2285));
  return {
    x: x + lane * Math.cos(yaw),
    z: z - lane * Math.sin(yaw),
    yaw,
    speed: speedAt(s),
  };
}

/** Raised by the fleet while one of its cars passes the reader lane at Gerbang Tol Pakis. */
export const pakisBar = { npc: false };
