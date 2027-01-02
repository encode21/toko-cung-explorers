import { vehiclePerformance } from "../vehicles/performance.ts";
import { FALL_MS } from "../vehicles/fall-motion.ts";
import type { Point } from "../world/outdoor-layout.ts";

export type VehicleKind = "car" | "truck" | "motorcycle";
export type VehiclePose = Point & {
  y?: number;
  pursuing?: string;
  /** Server time at which the pursued driver stopped, 0 while driving. */
  stoppedAt?: number;
  dx: number;
  dz: number;
  speed: number;
  /** 0..1 while an NPC stands on the brakes with its wheels locked. */
  skid?: number;
  /** Slope of the road, nose down positive. */
  pitch?: number;
  halfWidth?: number;
  halfLength?: number;
  kind?: VehicleKind;
  visualKind?: import("../vehicles/definitions").VehicleKind;
  /** Only player vehicles have an ignition switch. NPC traffic runs continuously. */
  engineOn?: boolean;
};

export function combustionRunning(v: VehiclePose) {
  return v.engineOn !== false && !vehiclePerformance(v.visualKind).electric;
}

export type TrafficPoint = Point & { y?: number };
/** Ground traffic and the avatar capsule must share a vertical level (JPO is five metres up). */
export function atTrafficHeight(p: TrafficPoint) {
  const y = p.y ?? 0.83;
  return y + 0.83 >= 0 && y - 0.83 <= 3.3;
}

export function relativeToVehicle(p: Point, v: VehiclePose) {
  const x = p.x - v.x,
    z = p.z - v.z;
  return { along: x * v.dx + z * v.dz, side: x * -v.dz + z * v.dx };
}
export function vehicleOverlaps(p: TrafficPoint, v: VehiclePose, radius = 0.4) {
  const r = relativeToVehicle(p, v);
  return (
    atTrafficHeight(p) &&
    Math.abs(r.along) < vehicleHalfLength(v) + radius &&
    Math.abs(r.side) < vehicleHalfWidth(v) + radius
  );
}
export const vehicleHalfLength = (v: VehiclePose) =>
  v.halfLength ?? (v.kind === "motorcycle" ? 1 : 2.05);
export const vehicleHalfWidth = (v: VehiclePose) =>
  v.halfWidth ?? (v.kind === "motorcycle" ? 0.36 : 0.92);
export function projectedExtent(v: VehiclePose, x: number, z: number) {
  return (
    Math.abs(v.dx * x + v.dz * z) * vehicleHalfLength(v) +
    Math.abs(-v.dz * x + v.dx * z) * vehicleHalfWidth(v)
  );
}
/** Oriented rectangles: long buses and crossing vehicles need all four separating axes. */
export function vehiclesOverlap(a: VehiclePose, b: VehiclePose, gap = 0) {
  if (Math.abs((a.y ?? 0) - (b.y ?? 0)) > 2) return false;
  return [
    [a.dx, a.dz],
    [-a.dz, a.dx],
    [b.dx, b.dz],
    [-b.dz, b.dx],
  ].every(
    ([x, z]) =>
      Math.abs((b.x - a.x) * x! + (b.z - a.z) * z!) <
      projectedExtent(a, x!, z!) + projectedExtent(b, x!, z!) + gap,
  );
}
export function vehicleGapAhead(a: VehiclePose, b: VehiclePose) {
  if (Math.abs((a.y ?? 0) - (b.y ?? 0)) > 2) return Infinity;
  const r = relativeToVehicle(b, a);
  if (
    r.along < 0 ||
    Math.abs(r.side) >= vehicleHalfWidth(a) + projectedExtent(b, -a.dz, a.dx) + 0.2
  )
    return Infinity;
  return Math.max(0, r.along - vehicleHalfLength(a) - projectedExtent(b, a.dx, a.dz));
}
/** Free travel before an NPC would crowd a player. Keep the brake on through a three-point turn. */
export function driverClearance(
  npc: VehiclePose,
  vehicles: ReadonlyMap<string, VehiclePose>,
  hold: { until: number },
  now: number,
  parking = false,
) {
  let free = Infinity;
  for (const [id, car] of vehicles) {
    if (!id.startsWith("ride-")) continue;
    // In the lot, use the aisle's short stop distance to pass parked cars on a curve.
    if (parking && Math.abs(car.speed) < 0.05) continue;
    const gap = vehicleGapAhead(npc, car);
    if (!Number.isFinite(gap)) continue;
    const reversing = car.speed < -0.05;
    const approaching = car.speed * (car.dx * npc.dx + car.dz * npc.dz) < -0.1;
    if (gap < 1 || (reversing && gap < 9)) hold.until = now + 2.5;
    const buffer = reversing || approaching ? 8 : car.speed < 1 ? 6 : 4;
    free = Math.min(free, Math.max(0, gap - buffer));
  }
  return now < hold.until ? 0 : free;
}

/** Subtract the whole clock step while stopped, even on slow frames or a server clock correction. */
export function trafficDelay(lag: number, elapsed: number, pace: number, catchUp: number) {
  const dt = Math.min(0.1, Math.max(0, elapsed));
  const extra = pace === 1 ? Math.min(Math.max(0, lag), dt * catchUp) : 0;
  return lag + elapsed - dt * pace - extra;
}
/** Checks the intervening poses too, including remote traffic catching up after a network update. */
export function vehicleSweepOverlaps(from: VehiclePose, to: VehiclePose, obstacle: VehiclePose) {
  const yaw = Math.atan2(from.dx, from.dz);
  const turn = Math.atan2(
    Math.sin(Math.atan2(to.dx, to.dz) - yaw),
    Math.cos(Math.atan2(to.dx, to.dz) - yaw),
  );
  const steps = Math.max(
    1,
    Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 0.25),
    Math.ceil(Math.abs(turn) / 0.05),
  );
  for (let i = 1; i <= steps; i++) {
    const t = i / steps,
      angle = yaw + turn * t;
    if (
      vehiclesOverlap(
        {
          ...to,
          x: from.x + (to.x - from.x) * t,
          z: from.z + (to.z - from.z) * t,
          dx: Math.sin(angle),
          dz: Math.cos(angle),
        },
        obstacle,
        0.2,
      )
    )
      return true;
  }
  return false;
}

/** Truk: terpental jauh. Mobil: dorongan sedang untuk Fall/duduk. */
export function impactVelocity(p: Point, v: VehiclePose) {
  const dx = p.x - v.x + v.dx * 0.8,
    dz = p.z - v.z + v.dz * 0.8,
    len = Math.hypot(dx, dz) || 1;
  if (v.kind === "truck") {
    const force = Math.min(9.5, Math.max(4.5, v.speed * 0.95 + 2.4));
    return { x: (dx / len) * force, z: (dz / len) * force, y: 5.4 };
  }
  const force = Math.min(7, Math.max(2.8, v.speed * 0.7 + 1));
  return { x: (dx / len) * force, z: (dz / len) * force, y: 2.1 };
}

/** Longer than any fall, so nobody is hit again while getting up. */
export const INVULNERABILITY = 2.9;
/** Seconds until the player can move again. */
export const HIT_SECONDS = FALL_MS / 1000;

export function canImpact(now: number, lastHit: number) {
  return now - lastHit >= INVULNERABILITY;
}
/** Locked wheels, 0..1: only when the road ahead asks for less than half the speed at once. */
export const skidOf = (speed: number, target: number) =>
  speed > 2 && target < speed * 0.5 ? Math.min(0.9, speed / 7) : 0;
export function approachSpeed(speed: number, target: number, dt: number) {
  const change = (target < speed ? 9 : 2.2) * Math.min(dt, 0.05);
  return speed < target ? Math.min(target, speed + change) : Math.max(target, speed - change);
}
/** Yaw agar local +Z model menghadap arah (dx, dz). */
export function vehicleYaw(dx: number, dz: number) {
  return Math.atan2(dx, dz);
}

/** Shortest angular arc; no 360-degree spin when heading wraps at +/-PI. */
export function smoothVehicleYaw(current: number, target: number, dt: number) {
  const difference = Math.atan2(Math.sin(target - current), Math.cos(target - current));
  return current + difference * (1 - Math.exp(-20 * Math.min(dt, 0.05)));
}
