import { vehicleSeatAnchor, type SeatMotion } from "./definitions.ts";
import type { RiderStyle } from "../garasi/rider-gear";
export type RideModel = (typeof import("./definitions").RIDE_MODELS)[number];
export type RidePose = {
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  gang?: number | null;
};
export type VehicleAction =
  | "vehicle-spawn"
  | "vehicle-mount"
  | "vehicle-invite"
  | "vehicle-accept"
  | "vehicle-decline"
  | "vehicle-leave"
  | "vehicle-summon";
export interface SeatTransition {
  phase: "entering" | "seated" | "exiting";
  startedAt: number;
  durationMs: number;
  from: [number, number, number];
  to: [number, number, number];
}
export interface RideSeat {
  transition?: SeatTransition | null;
  connectionId: string;
  seat: number;
  status: "pending" | "active";
  /** Garasi jacket/helmet, drawn while on a bike. */
  style?: RiderStyle | null;
}
export interface RideVehicle {
  id: string;
  model: RideModel;
  color: string;
  pose: RidePose;
  revision: number;
  occupants: RideSeat[];
  /** Summoned motor or Garasi car; only its owner (`mine`) may take the driver seat. */
  personal?: boolean;
  mine?: boolean;
}
export { isMotorcycle as bikeModel } from "./motorcycles.ts";
import { isMotorcycle as bikeModel } from "./motorcycles.ts";
export function vehicleFor(vehicles: RideVehicle[], id: string) {
  return vehicles.find((v) =>
    v.occupants.some((s) => s.connectionId === id && s.status === "active"),
  );
}
export function vehicleTransitioning(v: RideVehicle) {
  return v.occupants.some((s) => s.transition && s.transition.phase !== "seated");
}
export function transitionProgress(s: RideSeat, now: number) {
  const t = s.transition;
  return !t || t.phase === "seated"
    ? 1
    : Math.max(0, Math.min(1, (now - t.startedAt) / t.durationMs));
}
export function doorAngle(s: RideSeat | undefined, now: number) {
  if (!s?.transition || s.transition.phase === "seated") return 0;
  const u = transitionProgress(s, now);
  return Math.max(0, Math.min(1, (u - 0.16) / 0.16, (1 - u) / 0.18)) * 1.05;
}
export function rideAnimation(v: RideVehicle, id: string, now: number) {
  const s = v.occupants.find((s) => s.connectionId === id)!;
  const u = transitionProgress(s, now);
  if (s.transition?.phase === "entering" && u < 0.27) return "Walk" as const;
  if (s.transition?.phase === "exiting" && u > 0.76) return "Idle" as const;
  if (s.transition && s.transition.phase !== "seated" && u > 0.27 && u < 0.78)
    return bikeModel(v.model) ? ("RideMount" as const) : ("RideBoard" as const);
  return bikeModel(v.model)
    ? ("RideBike" as const)
    : s.seat === 0
      ? ("RideDrive" as const)
      : ("RidePassenger" as const);
}
export function rideSeatPose(
  v: RideVehicle,
  p: RidePose,
  id: string,
  now = Infinity,
  visual: SeatMotion = { lift: 0, roll: 0 },
) {
  const occupant = v.occupants.find((s) => s.connectionId === id)!;
  const target = vehicleSeatAnchor(v.model, p, occupant?.seat ?? 0, visual);
  const t = occupant?.transition;
  if (!t || t.phase === "seated") return target;
  const u = transitionProgress(occupant, now);
  const smooth = (n: number) => {
    const a = Math.max(0, Math.min(1, n));
    return a * a * (3 - 2 * a);
  };
  const outside = { x: t.to[0], y: t.to[1], z: t.to[2], ry: p.yaw, rz: 0 };
  if (t.phase === "entering" && u < 0.27) {
    const a = smooth(u / 0.27);
    return {
      x: t.from[0] + (outside.x - t.from[0]) * a,
      y: t.from[1] + (outside.y - t.from[1]) * a,
      z: t.from[2] + (outside.z - t.from[2]) * a,
      rx: 0,
      ry: Math.atan2(outside.x - t.from[0], outside.z - t.from[2]),
      rz: 0,
    };
  }
  const a = smooth((u - 0.32) / 0.44),
    seated = t.phase === "entering" ? a : 1 - a,
    from = t.phase === "entering" ? outside : target,
    to = t.phase === "entering" ? target : outside;
  return {
    x: from.x + (to.x - from.x) * a,
    y: from.y + (to.y - from.y) * a,
    z: from.z + (to.z - from.z) * a,
    rx: target.rx * seated,
    ry: p.yaw,
    rz: visual.roll * seated,
  };
}
export const RIDE_TOP_SPEED = 100 / 3.6; // m/s, 100 km/h (backend WorldMobility allows up to 35 m/s)
export const RIDE_NOS_SPEED = 115 / 3.6;
// Steering keeps the turn rate it had at the old 36 km/h cap, so higher speeds do not spin out.
const STEER_SPEED = 10;

export function advanceRide(
  p: RidePose,
  input: { throttle: number; steer: number; brake: boolean },
  dt: number,
  nos = false,
): RidePose {
  dt = Math.min(0.05, Math.max(0, dt));
  const throttle = Math.max(-1, Math.min(1, input.throttle));
  const boosted = nos && throttle > 0 && !input.brake;
  const topSpeed = boosted ? RIDE_NOS_SPEED : RIDE_TOP_SPEED;
  const target = input.brake ? 0 : throttle * (throttle < 0 ? 3 : topSpeed);
  const acceleration = boosted ? 7 : 4.5; // 0–100 km/h in ~10 s with the fade below
  // Pull fades toward top speed (drag, taller gears) instead of a constant shove up to the cap.
  const fade = target > p.speed && p.speed > 0 ? 1 - 0.7 * (p.speed / topSpeed) ** 2 : 1;
  const step = (input.brake ? 18 : target === 0 ? 4 : acceleration * fade) * dt;
  const speed = p.speed + Math.max(-step, Math.min(step, target - p.speed));
  const turn = Math.max(-STEER_SPEED, Math.min(STEER_SPEED, speed));
  const angle = p.yaw - Math.max(-1, Math.min(1, input.steer)) * turn * 0.24 * dt;
  const yaw = Math.atan2(Math.sin(angle), Math.cos(angle));
  return {
    x: p.x + Math.sin(yaw) * speed * dt,
    y: p.y,
    z: p.z + Math.cos(yaw) * speed * dt,
    yaw,
    speed,
  };
}
