import { routes, type Point } from "./model";
import { jeepBays, parkingQueue, parkingStop } from "./jemplang-parking";
import { jeepLook, type Jeep } from "./places";

/**
 * Tour jeeps drive to Penanjakan and back, parking at Jemplang between excursions.
 * Positions come from the shared clock, so every player meets the same jeeps.
 */
export const CONVOY_SPEED = 10;
const TURN = 6;
const path = [...routes.sand, ...routes.summit.slice(1)];
const along = [0];
for (let i = 1; i < path.length; i++)
  along.push(
    along[i - 1]! + Math.hypot(path[i]![0] - path[i - 1]![0], path[i]![1] - path[i - 1]![1]),
  );
// Meet the parking aisles before Jemplang and turn clear of the terraces at Penanjakan.
const START = 70,
  LENGTH = along.at(-1)! - 120 - START;
const ARC = Math.PI * TURN;
const ROAD = 2 * LENGTH + ARC;
const stop = parkingStop("jeep", roadPose(ROAD), roadPose(0), CONVOY_SPEED);
export const LOOP = ROAD + CONVOY_SPEED * stop.duration;

export type ConvoyJeep = Jeep & { offset: number; waving: boolean; bay: number };
export const convoy: ConvoyJeep[] = (() => {
  const jeeps: ConvoyJeep[] = [];
  const groups = Math.floor(LOOP / 400);
  for (let g = 0; g < groups; g++)
    for (let k = 0; k <= (g * 5) % 3; k++) {
      const look = jeepLook(jeeps.length);
      jeeps.push({
        ...look,
        bay: (g + k) % jeepBays.length,
        offset: (g * LOOP) / groups - k * 32,
        waving: look.top === "open",
      });
    }
  return jeeps;
})();
export const jeepParking = () => parkingQueue(jeepBays, convoy, ROAD, LOOP, CONVOY_SPEED);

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
function heading(s: number) {
  const a = centre(s - 5),
    b = centre(s + 5);
  return Math.atan2(b[0] - a[0], b[1] - a[1]);
}

export const convoyTravel = (jeep: ConvoyJeep, seconds: number) =>
  (((seconds * CONVOY_SPEED + jeep.offset) % LOOP) + LOOP) % LOOP;

export function convoyAt(u: number, bay = 0) {
  u = ((u % LOOP) + LOOP) % LOOP;
  return u >= ROAD ? stop.at((u - ROAD) / CONVOY_SPEED, bay) : roadPose(u);
}

function roadPose(u: number) {
  const back = u >= LENGTH + ARC;
  const run = back ? u - LENGTH - ARC : u;
  const turn = Math.max(0, run - LENGTH) / TURN;
  const d = Math.min(run, LENGTH);
  const s = START + (back ? LENGTH - d : d);
  const [x, z] = centre(s);
  const yaw = heading(s) + (back ? Math.PI : 0);
  // Only the Penanjakan end needs a turnaround.
  const end = Math.max(0, 1 - (back ? d : LENGTH - d) / 45);
  const lane = 1.7 + (TURN - 1.7) * end * end * (3 - 2 * end);
  const side = lane * Math.cos(turn),
    ahead = lane * Math.sin(turn);
  return {
    x: x + side * Math.cos(yaw) + ahead * Math.sin(yaw),
    z: z - side * Math.sin(yaw) + ahead * Math.cos(yaw),
    yaw: yaw - turn,
    speed: CONVOY_SPEED,
  };
}
