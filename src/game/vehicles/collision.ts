import type { VehiclePose } from "../traffic/traffic-math";
import type { RidePose } from "./model";

type Planar = { x: number; z: number };
export type Dent = { id: string; x: number; z: number; power: number; at: number };
export const HARD_IMPACT = 12; // m/s into the surface, not speed along it

/** Rapier normal1 points out of the obstacle in world space. */
export function contactMotion(p: RidePose, normal: Planar, other?: VehiclePose) {
  const x = Math.sin(p.yaw) * p.speed,
    z = Math.cos(p.yaw) * p.speed;
  const vx = x - (other ? other.dx * other.speed : 0);
  const vz = z - (other ? other.dz * other.speed : 0);
  const length = Math.hypot(normal.x, normal.z) || 1;
  const nx = normal.x / length,
    nz = normal.z / length;
  const closing = Math.max(0, -(vx * nx + vz * nz));
  const along = Math.abs(vx * nz - vz * nx);
  const scrape = along > 2.5 && closing < Math.min(7, along * 0.45);
  const inward = Math.min(0, x * nx + z * nz);
  return { closing, scrape, slideX: x - inward * nx, slideZ: z - inward * nz };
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
    power:
      speed >= HARD_IMPACT
        ? Math.min(1, 0.74 + (speed - HARD_IMPACT) / 32)
        : Math.min(0.56, speed / 20),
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

export const CRASH_CAMERA_MS = 2250;

/** Stretch the initial recoil and its debris without changing the shared simulation clock. */
export function crashTimeScale(ageSeconds: number) {
  if (ageSeconds < 0 || ageSeconds >= 1.15) return 1;
  const t = Math.max(0, (ageSeconds - 0.62) / 0.53);
  return 0.15 + 0.85 * t * t * (3 - 2 * t);
}
