import { elevation, routes } from "./model";
import { useBromoTrip } from "./trip";

type Spot = [ahead: number, left: number, up: number];
type Shot = {
  seconds: number;
  /** Metres along the ride. The film cuts ahead, so the pony never has to rush. */
  from: number;
  to: number;
  /** A tripod stands at this distance; without it the camera travels with the pony. */
  tripod?: number;
  eye: [Spot, Spot];
  /** Looks at this spot from the pony. */
  look: Spot;
  /** Ends on this place instead: x, height above ground, z. */
  end?: [number, number, number];
};

/** Stop just short of the first step, leaving room for the guide and lead rope. */
const path = routes.walk.slice(8, 104);
path.push([-5426, -5785]);
const lengths = path.map(() => 0);
for (let i = 1; i < path.length; i++)
  lengths[i] =
    lengths[i - 1]! + Math.hypot(path[i]![0] - path[i - 1]![0], path[i]![1] - path[i - 1]![1]);
export const RIDE_LENGTH = lengths.at(-1)!;

export const shots: Shot[] = [
  {
    seconds: 7,
    from: 0,
    to: 12,
    // Show the rider already in the saddle as the letterbox fades in.
    eye: [
      [4.4, -3.2, 2],
      [1.4, -4.7, 1.45],
    ],
    look: [0.4, 0, 1.4],
  },
  {
    seconds: 7,
    from: 130,
    to: 142,
    eye: [
      [1.5, -6, 1.5],
      [-0.5, -5, 1.8],
    ],
    look: [0.4, 0, 1.4],
  },
  {
    seconds: 8,
    from: 270,
    to: 284,
    eye: [
      [-6, 3, 2.4],
      [-13, 4, 8],
    ],
    look: [9, 0, 2.5],
  },
  {
    seconds: 6,
    from: 440,
    to: 450,
    eye: [
      [5.4, -2.6, 0.6],
      [4.2, -2.2, 1],
    ],
    look: [0.6, 0, 1.45],
  },
  {
    seconds: 7,
    from: 610,
    to: 622,
    eye: [
      [-4.2, 1.5, 2.9],
      [-3.4, 1.1, 2.7],
    ],
    look: [12, 0, 2.6],
  },
  {
    seconds: 9,
    from: RIDE_LENGTH - 11,
    to: RIDE_LENGTH,
    tripod: RIDE_LENGTH - 7,
    eye: [
      [-3, 4.5, 1.2],
      [-5, 4.8, 3],
    ],
    look: [0, 0, 1.4],
    end: [-5446, 2, -5717],
  },
];
export const RIDE_SECONDS = shots.reduce((sum, s) => sum + s.seconds, 0);

const along = (d: number): [number, number] => {
  const at = Math.max(0, Math.min(RIDE_LENGTH, d));
  const i = Math.max(
    1,
    lengths.findIndex((l) => l >= at),
  );
  const [a, b] = path[i - 1]!,
    [p, q] = path[i]!;
  const t = (at - lengths[i - 1]!) / (lengths[i]! - lengths[i - 1]!);
  return [a + (p - a) * t, b + (q - b) * t];
};
/** Where the ride is after so many metres, with the corners of the path rounded off. */
export function rideAt(d: number) {
  const [a, b] = along(d - 3),
    [p, q] = along(d + 3);
  const x = (a + p) / 2,
    z = (b + q) / 2;
  const yaw = Math.atan2(p - a, q - b);
  const ground = (ahead: number) => elevation(x + ahead * Math.sin(yaw), z + ahead * Math.cos(yaw));
  return {
    x,
    y: (ground(0.6) + ground(-0.6)) / 2 + 0.1,
    z,
    yaw,
    pitch: Math.atan2(ground(0.6) - ground(-0.6), 1.2),
  };
}
type Frame = ReturnType<typeof rideAt>;
const from = (f: Frame, [ahead, left, up]: Spot): [number, number, number] => [
  f.x + ahead * Math.sin(f.yaw) + left * Math.cos(f.yaw),
  f.y + up,
  f.z + ahead * Math.cos(f.yaw) - left * Math.sin(f.yaw),
];
const mix = <V extends number[]>(a: V, b: V, t: number) =>
  a.map((v, i) => v + (b[i]! - v) * t) as V;
const smooth = (t: number) => t * t * (3 - 2 * t);

/** The whole film as a function of time: the pony and the camera that follows it. */
export function film(t: number) {
  let left = Math.max(0, Math.min(RIDE_SECONDS, t)),
    k = 0;
  while (k < shots.length - 1 && left >= shots[k]!.seconds) left -= shots[k++]!.seconds;
  const shot = shots[k]!;
  const u = left / shot.seconds;
  // The last shot ends at a standstill, two seconds before the film does.
  const gone = k < shots.length - 1 ? u : 1 - (1 - Math.min(1, u / 0.78)) ** 1.5;
  const pony = rideAt(shot.from + (shot.to - shot.from) * gone);
  const base = shot.tripod === undefined ? pony : rideAt(shot.tripod);
  const eye = from(base, mix(shot.eye[0], shot.eye[1], smooth(u)));
  eye[1] = Math.max(eye[1], elevation(eye[0], eye[2]) + 0.5);
  let look = from(pony, shot.look);
  if (shot.end) {
    const [x, up, z] = shot.end;
    look = mix(look, [x, elevation(x, z) + up, z], smooth(Math.max(0, (u - 0.5) / 0.5)));
  }
  return { shot: k, pony, eye, look };
}
export const horseRide = { t: 0, ...film(0), arrived: false };
export function startRide() {
  Object.assign(horseRide, { t: 0, ...film(0), arrived: false });
  useBromoTrip.setState({ horse: true, panorama: false });
}

/** Camera effects can be replayed while the same paid ride is still in progress.
 * Only cancel on a real departure from the scene, including during asset loading. */
let scene: object | null = null;
export function attachRideScene() {
  const owner = (scene = {});
  return () => {
    queueMicrotask(() => {
      if (scene !== owner) return;
      scene = null;
      if (useBromoTrip.getState().horse) useBromoTrip.setState({ horse: false });
    });
  };
}

/** Run before the player controller. Even a skip needs one frame at the destination
 * with the player still attached so physics resumes at the foot of the stairs. */
export function advanceHorseRide(delta: number, teleporting: boolean) {
  if (!useBromoTrip.getState().horse) return null;
  if (teleporting || horseRide.arrived) {
    useBromoTrip.setState({ horse: false });
    return null;
  }
  const dt = Math.min(delta, 0.1);
  const t = Math.min(RIDE_SECONDS, horseRide.t + dt);
  const now = film(t);
  const { pony, shot } = horseRide;
  const cut = shot !== now.shot;
  const pace = cut || !dt ? 1.7 : Math.hypot(now.pony.x - pony.x, now.pony.z - pony.z) / dt;
  const sync = !horseRide.t || cut || t === RIDE_SECONDS;
  Object.assign(horseRide, now, { t, arrived: t === RIDE_SECONDS });
  return { pace, sync };
}
