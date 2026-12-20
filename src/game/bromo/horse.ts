import type { Group } from "three";
import { elevation, routes } from "./model";
import { useBromoTrip } from "./trip";

type Spot = [ahead: number, left: number, up: number];
type Shot = {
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

export const shots: (Shot & { seconds: number })[] = [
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

/** Same six timings on the way back. Look past the rider across the caldera,
 * then follow the pony in to the waiting horses at Parkir Kawah. */
const returnShots: Shot[] = [
  {
    // Board on the downhill side of the horses waiting by the stair keeper.
    from: 736,
    to: 724,
    eye: [
      [4.3, -3.8, 0.9],
      [0.4, -5.3, 1.7],
    ],
    look: [0.45, 0, 1.1],
  },
  {
    from: 660,
    to: 648,
    eye: [
      [-5.6, 1.9, 3.8],
      [-10, 3.5, 6.75],
    ],
    look: [4.2, 0, 0.9],
  },
  {
    from: 515,
    to: 501,
    eye: [
      [2.7, -4.7, 1.6],
      [-2.4, -5.3, 1.75],
    ],
    look: [0.35, 0, 1.3],
  },
  {
    from: 378,
    to: 368,
    eye: [
      [5.3, -2.5, 1.1],
      [6.4, -1.1, 1.1],
    ],
    look: [0.25, 0, 1.35],
  },
  {
    from: 146,
    to: 134,
    eye: [
      [-7.2, -3.6, 3.4],
      [-14, -4.5, 6],
    ],
    look: [5, 0, 1.45],
  },
  {
    from: 12,
    to: 0,
    eye: [
      [2.2, -5.3, 1.45],
      [-4.2, -3.9, 2.5],
    ],
    look: [0.3, 0, 1.35],
    end: [-4953.5, 2, -6353],
  },
];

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
function trailAt(d: number, downhill = false) {
  const offset = downhill ? -3 : 3;
  const [a, b] = along(d - offset),
    [p, q] = along(d + offset);
  const x = (a + p) / 2,
    z = (b + q) / 2;
  const yaw = Math.atan2(p - a, q - b);
  return { x, z, yaw };
}

/** Match front and back hoof heights even when the horse is off the path. */
export function horseGround(x: number, z: number, yaw: number, lift = 0.1) {
  const ground = (ahead: number) => elevation(x + ahead * Math.sin(yaw), z + ahead * Math.cos(yaw));
  const front = ground(0.6),
    back = ground(-0.6);
  return {
    x,
    y: (front + back) / 2 + lift,
    z,
    yaw,
    pitch: Math.atan2(front - back, 1.2),
  };
}

/** Network packets track the standing capsule. Reconstruct only the visual
 * mount from the observer's interpolated position, keeping the player root intact. */
export function alignRemoteHorse(mount: Group, player: Group) {
  const { position, rotation } = player;
  const ground = horseGround(position.x, position.z, rotation.y);
  mount.position.y = ground.y - position.y;
  mount.rotation.x = -ground.pitch;
}

export function rideAt(d: number, downhill = false) {
  const { x, z, yaw } = trailAt(d, downhill);
  return horseGround(x, z, yaw);
}

// Leave both boarding areas free. Two lanes flank the paid ride, joined
// by semicircles so tourist horses never snap to face the other direction.
const start = 9,
  end = RIDE_LENGTH - 26,
  lane = 1.75;
const span = end - start,
  halfLoop = span + Math.PI * lane;
export const TOUR_RIDERS = 16;
export const TOUR_SECONDS = (2 * halfLoop) / 1.55;
export function touristAt(index: number, seconds: number) {
  const phase = (seconds / TOUR_SECONDS + index / TOUR_RIDERS) % 1;
  const back = phase >= 0.5;
  const along = ((phase * 2) % 1) * halfLoop;
  const run = Math.min(span, along);
  const { x, z, yaw } = trailAt(back ? end - run : start + run, back);
  const turn = (along - run) / lane;
  // The painted path is raised by 10 cm, fading into bare ground at ±2.1 m.
  // Let the hooves sink through its translucent edge rather than hover above the sand.
  return horseGround(
    x + lane * Math.cos(yaw - turn),
    z - lane * Math.sin(yaw - turn),
    yaw - turn,
    0.05,
  );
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
export function film(t: number, downhill = false) {
  let left = Math.max(0, Math.min(RIDE_SECONDS, t)),
    k = 0;
  while (k < shots.length - 1 && left >= shots[k]!.seconds) left -= shots[k++]!.seconds;
  const shot = (downhill ? returnShots : shots)[k]!;
  const u = left / shots[k]!.seconds;
  // The last shot ends at a standstill, two seconds before the film does.
  const gone = k < shots.length - 1 ? u : 1 - (1 - Math.min(1, u / 0.78)) ** 1.5;
  const pony = rideAt(shot.from + (shot.to - shot.from) * gone, downhill);
  const base = shot.tripod === undefined ? pony : rideAt(shot.tripod, downhill);
  const eye = from(base, mix(shot.eye[0], shot.eye[1], smooth(u)));
  eye[1] = Math.max(eye[1], elevation(eye[0], eye[2]) + 0.5);
  let look = from(pony, shot.look);
  if (shot.end) {
    const [x, up, z] = shot.end;
    look = mix(look, [x, elevation(x, z) + up, z], smooth(Math.max(0, (u - 0.5) / 0.5)));
  }
  return { shot: k, pony, eye, look };
}
export const horseRide = { t: 0, ...film(0), arrived: false, downhill: false };
export function startRide(downhill = false) {
  Object.assign(horseRide, { t: 0, ...film(0, downhill), arrived: false, downhill });
  useBromoTrip.setState({ horse: true, panorama: false });
}
function endRide() {
  horseRide.downhill = false;
  useBromoTrip.setState({ horse: false });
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
      if (useBromoTrip.getState().horse) endRide();
    });
  };
}

/** Run before the player controller. Even a skip needs one frame at the destination
 * with the player still attached so physics resumes at the correct stop. */
export function advanceHorseRide(delta: number, teleporting: boolean) {
  if (!useBromoTrip.getState().horse) return null;
  if (teleporting || horseRide.arrived) {
    endRide();
    return null;
  }
  const dt = Math.min(delta, 0.1);
  const t = Math.min(RIDE_SECONDS, horseRide.t + dt);
  const now = film(t, horseRide.downhill);
  const { pony, shot } = horseRide;
  const cut = shot !== now.shot;
  const pace = cut || !dt ? 1.7 : Math.hypot(now.pony.x - pony.x, now.pony.z - pony.z) / dt;
  const sync = !horseRide.t || cut || t === RIDE_SECONDS;
  Object.assign(horseRide, now, { t, arrived: t === RIDE_SECONDS });
  return { pace, sync };
}
