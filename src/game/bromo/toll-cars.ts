import { routes, type Point } from "./model.ts";

/**
 * Cars from Jakarta drive the toll road and the mountain road, turn round at Jemplang and go home.
 * Positions come from the shared clock, so every player meets the same traffic.
 */
const TURN = 4;
const path = routes.malang;
const along = [0];
for (let i = 1; i < path.length; i++)
  along.push(
    along[i - 1]! + Math.hypot(path[i]![0] - path[i - 1]![0], path[i]![1] - path[i - 1]![1]),
  );
// Turn in the open middle of the Jemplang lot.
const LENGTH = along.at(-1)! - 22;
const ARC = Math.PI * TURN;
const DISTANCE = 2 * LENGTH + ARC;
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
/** Road distance from the Jakarta end for a distance round the loop. */
const roadAt = (d: number) =>
  d < LENGTH ? d : d > LENGTH + ARC ? Math.max(0, DISTANCE - d) : LENGTH;
function speedAt(d: number) {
  const s = roadAt(d),
    z = centre(s)[1];
  const open = mix(11, 20, smooth(z, 2230, 2420));
  const gate = mix(5, open, smooth(Math.abs(z - 2300), 12, 85));
  return mix(4, gate, smooth(LENGTH - s, 0, 60));
}
const STEP = 2;
const times = [0];
for (let d = 0; d < DISTANCE; d += STEP) times.push(times.at(-1)! + STEP / speedAt(d + STEP / 2));
/** Seconds for the whole round trip. */
export const TOLL_LOOP = times.at(-1)!;

const KINDS = ["family-mpv", "city-car", "sedan", "double-cabin", "family-mpv", "sport"] as const;
const PAINT = ["#eeeae4", "#d7604b", "#547faa", "#c1c5c8", "#2f3640", "#7fbfc7", "#e4ab47"];
export const tollCars = (() => {
  const count = Math.floor(TOLL_LOOP / 13);
  return Array.from({ length: count }, (_, i) => ({
    kind: KINDS[(i * 5 + (i >> 2)) % KINDS.length]!,
    color: PAINT[(i * 3 + (i >> 3)) % PAINT.length]!,
    /** Some overtake in the lane next to the barrier. */
    inner: i % 4 === 2,
    offset: ((i + 0.3 * Math.sin(i * 12.9)) * TOLL_LOOP) / count,
  }));
})();
export type TollCar = (typeof tollCars)[number];
export const tollTravel = (car: TollCar, seconds: number) =>
  (((seconds + car.offset) % TOLL_LOOP) + TOLL_LOOP) % TOLL_LOOP;

/** Pose at `t` seconds into the round trip. */
export function tollCarAt(t: number, inner: boolean) {
  let low = 0,
    high = times.length - 1;
  while (high - low > 1) {
    const mid = (low + high) >> 1;
    if (times[mid]! <= t) low = mid;
    else high = mid;
  }
  const d = Math.min(
    DISTANCE,
    STEP * (low + (t - times[low]!) / (times[high]! - times[low]! || 1)),
  );
  const back = d > LENGTH + ARC,
    s = roadAt(d);
  const turn = back ? 0 : Math.max(0, d - LENGTH) / TURN;
  const [x, z] = centre(s);
  const a = centre(Math.max(0, s - 5)),
    b = centre(s + 5);
  const yaw = Math.atan2(b[0] - a[0], b[1] - a[1]) + (back ? Math.PI : 0);
  // Two lanes each way on the toll road, the booth's single lane, then the mountain road.
  const toll = mix(3, inner ? 2.7 : 5.9, smooth(z, 2325, 2400));
  const road = mix(1.95, toll, smooth(z, 2235, 2285));
  const lane = mix(TURN, road, smooth(LENGTH - s, 0, 30));
  const side = lane * Math.cos(turn),
    ahead = lane * Math.sin(turn);
  return {
    x: x + side * Math.cos(yaw) + ahead * Math.sin(yaw),
    z: z - side * Math.sin(yaw) + ahead * Math.cos(yaw),
    yaw: yaw - turn,
    speed: speedAt(d),
  };
}

/** Raised by the fleet while one of its cars passes the reader lane at Gerbang Tol Pakis. */
export const pakisBar = { npc: false };
