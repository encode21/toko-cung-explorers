import type { VehiclePose } from "../traffic/traffic-math";
import type { RidePose } from "./model";

type Planar = { x: number; z: number };
export type Dent = { id: string; x: number; z: number; power: number; at: number };
// Relative speed into the surface in m/s. Sliding along it only scuffs the paint.
export const MIN_IMPACT = 18 / 3.6;
export const DENT_IMPACT = 50 / 3.6;
export const HARD_IMPACT = 90 / 3.6;
// Keep heavy damage compatible with traffic recovery and existing saves.
export const CRUSH_POWER = 0.7;

/** Clear the nearest flank even on a centre hit. Reversing only changes the along-car impulse. */
export function pedestrianImpulse(start: Planar, yaw: number, speed: number, person: Planar) {
  const x = Math.sin(yaw),
    z = Math.cos(yaw);
  const offset = (person.x - start.x) * z - (person.z - start.z) * x;
  const magnitude = Math.abs(speed);
  const side = (offset < -0.05 ? -1 : 1) * Math.min(11.4, 6.4 + magnitude * 0.26);
  const along = Math.sign(speed) * Math.min(8, 2 + magnitude * 0.55);
  return {
    vx: x * along + z * side,
    vz: z * along - x * side,
    vy: Math.min(6.5, 2.1 + magnitude * 0.23),
  };
}

// Stay in the existing workshop's lowest fee band for cosmetic damage.
export function impactPower(speed: number) {
  if (speed < MIN_IMPACT) return 0;
  if (speed < DENT_IMPACT) return 0.06 + 0.12 * ((speed - MIN_IMPACT) / (DENT_IMPACT - MIN_IMPACT));
  if (speed < HARD_IMPACT)
    return 0.21 + 0.34 * ((speed - DENT_IMPACT) / (HARD_IMPACT - DENT_IMPACT));
  return Math.min(1, CRUSH_POWER + (speed - HARD_IMPACT) / 80);
}

export function damageStage(power: number) {
  return power <= 0.2 ? "lecet" : power < CRUSH_POWER ? "penyok" : "remuk";
}

// Match WorldWorkshop::impact. Film protects paint, never the underlying structure.
export function protectedPower(power: number) {
  if (power <= 0.12) return 0;
  return power <= 0.2 ? power - 0.06 : power;
}

// Sliding keeps the tangential velocity. Only the normal component cuts into the film.
export function scrapePower(closing: number) {
  return Math.min(0.18, impactPower(Math.max(MIN_IMPACT, closing)));
}

/** Rapier normal1 points out of the obstacle in world space. */
export function contactMotion(p: RidePose, normal: Planar, other?: VehiclePose, carPair = false) {
  const x = Math.sin(p.yaw) * p.speed,
    z = Math.cos(p.yaw) * p.speed;
  const vx = x - (other ? other.dx * other.speed : 0);
  const vz = z - (other ? other.dz * other.speed : 0);
  const length = Math.hypot(normal.x, normal.z) || 1;
  const nx = normal.x / length,
    nz = normal.z / length;
  const closing = Math.max(0, -(vx * nx + vz * nz));
  const along = Math.abs(vx * nz - vz * nx);
  // Cars changing lanes at matching speeds have almost no relative forward motion.
  // Check both flanks so a rear-end or a T-bone still counts as a crash.
  const parallel =
    carPair &&
    other &&
    closing < MIN_IMPACT &&
    Math.abs(x * nz - z * nx) > 2.5 &&
    Math.abs(x * nx + z * nz) < Math.abs(p.speed) * 0.35 &&
    Math.abs(other.dx * nx + other.dz * nz) < 0.35;
  const scrape = parallel || (along > 2.5 && closing < along * 0.45);
  const inward = Math.min(0, x * nx + z * nz);
  return { closing, scrape, slideX: x - inward * nx, slideZ: z - inward * nz };
}

/** Split one blow by weight, so the struck car moves too. `normal` points out of the struck car. */
export function crashExchange(
  closing: number,
  normal: Planar,
  half: readonly number[],
  otherHalf: readonly number[],
) {
  // The bodies have no mass of their own. Volume ranks a motorcycle, a city car and a truck.
  const mass = half[0]! * half[1]! * half[2]!;
  const other = otherHalf[0]! * otherHalf[1]! * otherHalf[2]!;
  const blow = (closing * 1.2) / (mass + other) / (Math.hypot(normal.x, normal.z) || 1);
  return {
    self: { x: normal.x * blow * other, z: normal.z * blow * other },
    struck: { x: -normal.x * blow * mass, z: -normal.z * blow * mass },
  };
}

/** Change the speed along the car's nose. Returns the rest, which slides the car. */
export function pushRide(p: RidePose, push: Planar, topSpeed: number): Planar {
  const x = Math.sin(p.yaw),
    z = Math.cos(p.yaw);
  // Same bounds as the server's vehiclePose.speed.
  const speed = Math.max(-4, Math.min(topSpeed, p.speed + push.x * x + push.z * z));
  const along = speed - p.speed;
  p.speed = speed;
  return { x: push.x - x * along, z: push.z - z * along };
}

/** Turn rate in rad/s after an off-centre hit. The middle between both cars stands in for the contact,
 *  because two flat bumpers touch at an arbitrary point of the face. */
export function crashSpin(
  p: Planar & { yaw: number },
  push: Planar,
  other: Planar,
  half: readonly number[],
) {
  const sin = Math.sin(p.yaw),
    cos = Math.cos(p.yaw);
  const local = (x: number, z: number) => [x * cos - z * sin, x * sin + z * cos] as const;
  const clamp = (n: number, max: number) => Math.max(-max, Math.min(max, n));
  const [x, z] = local((other.x - p.x) / 2, (other.z - p.z) / 2);
  const [px, pz] = local(push.x, push.z);
  const torque = clamp(z, half[2]!) * px - clamp(x, half[0]!) * pz;
  return clamp((3 * torque) / (half[0]! ** 2 + half[2]! ** 2), 2.4);
}

/** The spin together with the way out, straight away from the other car. */
export function spun(...[p, push, other, half]: Parameters<typeof crashSpin>) {
  const d = Math.hypot(p.x - other.x, p.z - other.z) || 1;
  return {
    rate: crashSpin(p, push, other, half),
    x: (p.x - other.x) / d,
    z: (p.z - other.z) / d,
  };
}

/** Coordinates in the struck car's own frame, normalized by its half-extents (+Z forward). */
export function dentAt(
  id: string,
  car: Planar,
  yaw: number,
  half: readonly number[],
  point: Planar,
  speed: number,
  at: number,
): Dent {
  const dx = point.x - car.x,
    dz = point.z - car.z;
  const clamp = (n: number) => Math.max(-1, Math.min(1, n));
  return {
    id,
    x: clamp((dx * Math.cos(yaw) - dz * Math.sin(yaw)) / half[0]!),
    z: clamp((dx * Math.sin(yaw) + dz * Math.cos(yaw)) / half[2]!),
    power: impactPower(speed),
    at,
  };
}

export function validDent(d: Dent) {
  return (
    !!d &&
    typeof d.id === "string" &&
    d.id.length <= 80 &&
    [d.x, d.z, d.power, d.at].every(Number.isFinite) &&
    Math.abs(d.x) <= 1 &&
    Math.abs(d.z) <= 1 &&
    d.power > 0 &&
    d.power <= 1 &&
    d.at > 0
  );
}

export const CRASH_CAMERA_MS = 1500;

/** Stretch the initial recoil and its debris without changing the shared simulation clock. */
export function crashTimeScale(ageSeconds: number) {
  // A short beat only. Longer slow motion reads as lag, not as weight.
  if (ageSeconds < 0 || ageSeconds >= 0.55) return 1;
  const t = Math.max(0, (ageSeconds - 0.18) / 0.37);
  return 0.3 + 0.7 * t * t * (3 - 2 * t);
}
