import type { RidePose, RideVehicle } from "./model";
import { isMotorcycle } from "./motorcycles.ts";
import { FALL_MS, fallBody, fallLimbs } from "./fall-motion.ts";

export const THROW_SPEED = 7;
/** How close an overloaded tyre is to letting go: the bike falls at 1. A larger overload gets there
 *  sooner, but never within 0.4 s, and easing off wins the grip back in at most half a second. */
export const lowSide = (held: number, load: number, speed: number, dt: number) =>
  speed >= THROW_SPEED && load > 1
    ? held + Math.min(2.5, (load - 1) * 7) * dt
    : Math.max(0, held - 2 * dt);
type Point = [number, number, number];
export type BikeFall = {
  id: string;
  revision: number;
  driver: string;
  at: number;
  speed: number;
  exits: Record<number, Point>;
  /** A low-side: how long the bike slides on its side, in ms. Without it the bike stops dead. */
  slide?: number;
  /** Where the bike was when the exits were chosen. They travel along with it until it rests. */
  origin?: Point;
};
/** Friction of a bike on its side, in m/s². No slide lasts longer than 2.6 s. */
export const slideRate = (speed: number) => Math.max(11, speed / 2.6);
export const bikeFalls = new Map<string, BikeFall>();

// The driver leaves once for the whole bike. That changes the seat revision while the
// same two riders are still visible. Never carry the fall over to a new occupant.
export function bikeFall(v: RideVehicle, now: number) {
  const fall = bikeFalls.get(v.id);
  if (!fall || !Number.isFinite(now)) return;
  const driver = v.occupants.find((s) => s.seat === 0);
  if (
    now > fall.at + 3900 + (fall.slide ?? 0) ||
    driver?.connectionId !== fall.driver ||
    (v.revision !== fall.revision && driver.transition?.phase !== "exiting")
  ) {
    bikeFalls.delete(v.id);
    return;
  }
  return fall;
}

export function validBikeFall(f: BikeFall, v: RideVehicle, p: RidePose, now: number) {
  return (
    f.id === v.id &&
    isMotorcycle(v.model) &&
    Number.isFinite(f.at) &&
    Math.abs(now - f.at) < 2500 + (f.slide ?? 0) &&
    (f.slide === undefined || (f.slide >= 0 && f.slide <= 6000)) &&
    (f.origin === undefined ||
      (Array.isArray(f.origin) && f.origin.length === 3 && f.origin.every(Number.isFinite))) &&
    Number.isFinite(f.speed) &&
    f.speed >= THROW_SPEED &&
    f.speed <= 70 &&
    v.occupants.some(
      (s) =>
        s.connectionId === f.driver &&
        s.seat === 0 &&
        s.status === "active" &&
        (f.revision === v.revision ||
          (s.transition?.phase === "exiting" && f.revision + 1 === v.revision)),
    ) &&
    v.occupants.every((s) => {
      if (s.status !== "active") return true;
      const to = f.exits?.[s.seat];
      return (
        Array.isArray(to) &&
        to.length === 3 &&
        to.every(Number.isFinite) &&
        Math.hypot(to[0] - p.x, to[2] - p.z) <= 8 &&
        Math.abs(to[1] - p.y) <= 2
      );
    })
  );
}

/** Land on opposite shoulders where possible, with side and rear exits for head-on hits. */
export function bikeLandings(
  p: RidePose,
  passenger: boolean,
  clear: (x: number, z: number) => number | null,
  speed = THROW_SPEED,
  sliding = false,
) {
  const exits: BikeFall["exits"] = {};
  // The server accepts exits within 4 m. Try a longer slide only with a clear sweep.
  const force = clamp((speed - THROW_SPEED) / 18);
  for (const index of passenger ? [0, 1] : [0]) {
    const sign = index === 0 ? 1 : -1;
    for (const [side, ahead] of [
      [1.55, 2 + 1.5 * force],
      [-1.55, 2 + 1.5 * force],
      [2 + 1.2 * force, 0.55],
      [-2 - 1.2 * force, 0.55],
      [2.3, 0.4],
      [-2.3, 0.4],
      [1.45, -1.9],
      [-1.45, -1.9],
      [0, -2.6],
      [1.05, 0],
      [-1.05, 0],
    ].sort(([, a], [, b]) => (sliding ? Math.sign(a!) - Math.sign(b!) : 0)) as [number, number][]) {
      const x = p.x + sign * side * Math.cos(p.yaw) + ahead * Math.sin(p.yaw);
      const z = p.z - sign * side * Math.sin(p.yaw) + ahead * Math.cos(p.yaw);
      if (Object.values(exits).some(([a, , b]) => Math.hypot(x - a, z - b) < 1)) continue;
      const y = clear(x, z);
      if (y === null) continue;
      exits[index] = [x, y, z];
      break;
    }
    if (!exits[index]) return null;
  }
  return exits;
}

const clamp = (n: number) => Math.min(1, Math.max(0, n));
const arcHeight = (t: number) => 4 * t * (1 - t);
export function fallenBikeRoll(age: number, start = 0) {
  const tip = clamp(age / 460);
  const rebound = arcHeight(clamp((age - 460) / 190));
  const side = start < 0 ? -1 : 1;
  return start * (1 - tip * tip) + side * (1.41 * tip * tip - 0.09 * rebound);
}

/** Riders stay down while the bike still slides, then get up. */
const downAge = (fall: BikeFall, now: number) => {
  const age = now - fall.at;
  return age < 700 ? age : Math.max(700, age - (fall.slide ?? 0));
};

/** The clip under the fall pose. It only shows while that pose fades in and out. */
export function fallAnimation(fall: BikeFall, now: number) {
  const age = downAge(fall, now);
  if (age < 280) return "Hit" as const;
  return age < 1900 ? ("Fall" as const) : ("Idle" as const);
}

/** Hip height of a standing rider, the point the body turns around. */
const HIPS = 0.75;
/** A hard crash rolls the rider over once. */
const tumbles = (fall: BikeFall) => fall.speed >= 10;
const fallSide = (fall: BikeFall, seat: number, yaw: number, bike: { x: number; z: number }) => {
  const [ox, , oz] = fall.origin ?? [bike.x, 0, bike.z];
  const [x, , z] = fall.exits[seat]!;
  return (x - ox) * Math.cos(yaw) - (z - oz) * Math.sin(yaw) < 0 ? -1 : 1;
};

export function thrownRider(
  fall: BikeFall,
  seat: number,
  from: { x: number; y: number; z: number; ry: number },
  now: number,
  bike: { x: number; y: number; z: number },
) {
  const [ox, oy, oz] = fall.origin ?? [bike.x, bike.y, bike.z];
  const exit = fall.exits[seat]!;
  const x = exit[0] + bike.x - ox,
    y = exit[1] + bike.y - oy,
    z = exit[2] + bike.z - oz;
  const age = now - fall.at,
    at = downAge(fall, now);
  // Keep horizontal velocity continuous at touchdown, then brake to rest by 1.15 s.
  const flight = clamp(age / 430);
  const slide = clamp((age - 430) / 720);
  const distance = (430 * flight + 360 * slide * (2 - slide)) / 790;
  const force = clamp((fall.speed - THROW_SPEED) / 18);
  const sliding = fall.slide !== undefined;
  const side = fallSide(fall, seat, from.ry, bike);
  const { pitch, roll, hips } = fallBody(at, sliding, tumbles(fall));
  // A tumbling body lies across its path, so that it rolls along instead of skidding.
  const ry = from.ry + side * (sliding ? 0.25 : 1.2) * clamp(at / 620) ** 1.5;
  const turn = side * roll;
  // The avatar root is at the feet. Swing it around the hips.
  const up = {
    x: Math.sin(ry) * Math.sin(pitch),
    y: Math.cos(pitch),
    z: Math.cos(ry) * Math.sin(pitch),
  };
  const ground = bike.y + (y - 0.83 - bike.y) * distance;
  const seatHeight = from.y - 0.83 - ground;
  const height =
    hips +
    seatHeight * (1 - flight) +
    arcHeight(flight) * (sliding ? 0 : 0.08 + 0.2 * force) -
    HIPS * up.y;
  const spin = eulerOf(pitch, ry, turn);
  return {
    x: from.x + (x - from.x) * distance - HIPS * up.x,
    y: ground + 0.83 + height,
    z: from.z + (z - from.z) * distance - HIPS * up.z,
    ...spin,
  };
}

/** Lean the whole body, turned to face `ry` and rolled around its own length, as YXZ angles. */
function eulerOf(pitch: number, ry: number, roll: number) {
  const cp = Math.cos(pitch),
    sp = Math.sin(pitch),
    cr = Math.cos(roll),
    sr = Math.sin(roll);
  // Rx(pitch) * Ry(roll), read back as Ry(a) * Rx(b) * Rz(c).
  const rx = Math.asin(Math.max(-1, Math.min(1, sp * cr)));
  return { rx, ry: ry + Math.atan2(sr, cp * cr), rz: Math.atan2(sp * sr, cp) };
}

/** Bikes lying on their side, by vehicle id: how far the drawn bike leans right now. */
export const fallenBikes = new Map<string, number>();
/** How far the bike is up again while its rider lifts it: a slow start, then it swings upright. */
export const bikeRaised = (lift: number) => {
  const t = clamp((lift - 0.34) / 0.6) ** 1.5;
  return t * t * (3 - 2 * t);
};

/** Limbs for the same moment, laid over the clip by every avatar. */
export function fallenRider(
  fall: BikeFall,
  seat: number,
  yaw: number,
  now: number,
  bike: { x: number; y: number; z: number },
) {
  const at = downAge(fall, now),
    age = now - fall.at;
  if (at >= FALL_MS) return;
  const exit = fall.exits[seat]!;
  const shake = fall.slide && age < fall.slide ? 1 - age / fall.slide : 0;
  const floor = exit[1] - 0.83 + bike.y - (fall.origin?.[1] ?? bike.y);
  return {
    ...fallLimbs(at, fall.slide !== undefined, fallSide(fall, seat, yaw, bike), shake),
    weight: clamp(at / 130) * clamp((FALL_MS - at) / 260),
    ground: bike.y + (floor - bike.y) * clamp(age / 1150),
    contact: clamp((at - 380) / 110),
  };
}

/** The same way down for somebody on foot, thrown along the way they face, or `back` away from it. */
const knockedSide = (yaw: number) => (Math.sin(yaw) < 0 ? -1 : 1);
export function knockedBody(at: number, yaw: number, back = false) {
  if (!(at >= 0 && at < FALL_MS)) return;
  const side = knockedSide(yaw);
  const { pitch, roll, hips } = fallBody(at, back, true);
  // Roll along sideways, then turn back to the front while getting up.
  const ry = side * (back ? 0.2 : 1.2) * clamp(at / 620) ** 1.5 * clamp((FALL_MS - at) / 900);
  return {
    x: -HIPS * Math.sin(ry) * Math.sin(pitch),
    y: hips + 0.22 * arcHeight(clamp(at / 430)) - HIPS * Math.cos(pitch),
    z: -HIPS * Math.cos(ry) * Math.sin(pitch),
    ...eulerOf(pitch, ry, side * roll),
  };
}
export function knockedLimbs(at: number, yaw: number, ground: number, back = false) {
  if (!(at >= 0 && at < FALL_MS)) return;
  return {
    ...fallLimbs(at, back, knockedSide(yaw)),
    weight: clamp(at / 130) * clamp((FALL_MS - at) / 260),
    ground,
    contact: clamp((at - 380) / 110),
  };
}
/** Share of the throwing speed left: free flight, then sliding to rest by 1.15 s. */
export const knockedCarry = (at: number) => (at < 430 ? 1 : clamp((1150 - at) / 720));
