import { Vector3 } from "three";
import { isMotorcycle } from "./motorcycles.ts";
import { bikeFalls, fallenBikes } from "./bike-fall.ts";
import { VEHICLE_DEFINITIONS, type VehicleSeatDefinition } from "./definitions.ts";
import type { RidePose, RideSeat, RideVehicle, SeatTransition } from "./model.ts";

const ease01 = (n: number) => Math.max(0, Math.min(1, n));
export function ease(start: number, end: number, value: number) {
  const t = Math.max(0, Math.min(1, (value - start) / (end - start)));
  return t * t * (3 - 2 * t);
}

/** Preserve elapsed time across polls with different round-trip times.
 * Only annotate the new client snapshot. The server start still identifies
 * the action, and a changed seat or phase always starts a fresh shot. */
export function syncBoardingClocks(
  previous: RideVehicle[],
  next: RideVehicle[],
  correction: number,
) {
  for (const v of next) {
    for (const s of v.occupants) {
      const t = s.transition;
      if (!t || !boardingAccess(v, s)) continue;
      const old = previous
        .find((o) => o.id === v.id)
        ?.occupants.find((o) => o.connectionId === s.connectionId && o.seat === s.seat)?.transition;
      if (old && old.phase === t.phase && old.startedAt === t.startedAt) {
        t.visualStartedAt = (old.visualStartedAt ?? old.startedAt) + correction;
      }
    }
  }
}

/** Pulling a fallen bike upright comes before the ordinary mount, in one longer transition. */
const LIFT_MS = 1600;
export const lifting = (t?: SeatTransition | null) =>
  t?.phase === "entering" && t.durationMs > 3000;
/** 0 to 1 while the rider lifts the bike. Undefined for everyone else. */
export function liftProgress(s: RideSeat, now: number) {
  const t = s.transition;
  if (!t || !lifting(t)) return;
  const at = (now - (t.visualStartedAt ?? t.startedAt)) / LIFT_MS;
  return at < 1 ? Math.max(0, at) : undefined;
}
/** Feet of a rider at a bike that lies on, or is rising from, the side they stand on. */
export function liftStand(
  v: RideVehicle,
  p: RidePose,
  t: SeatTransition,
  at: number,
): ApproachOrigin {
  const side = (t.to[0] - p.x) * Math.cos(p.yaw) - (t.to[2] - p.z) * Math.sin(p.yaw) < 0 ? -1 : 1;
  const tilt = -Math.sin(fallenBikes.get(v.id) ?? 0) * side;
  const out = side * (0.5 + 0.72 * Math.max(0, tilt));
  const x = p.x + out * Math.cos(p.yaw) + 0.12 * Math.sin(p.yaw),
    z = p.z - out * Math.sin(p.yaw) + 0.12 * Math.cos(p.yaw);
  const step = ease(0, 0.24, at);
  return {
    x: t.from[0] + (x - t.from[0]) * step,
    y: t.to[1] + (t.from[1] - t.to[1]) * (1 - step),
    z: t.from[2] + (z - t.from[2]) * step,
    ry: p.yaw - (side * Math.PI) / 2,
  };
}
/** World points for the character's left and right hand: the near grip and the back of the seat. */
export function liftHands(v: RideVehicle, s: RideSeat, p: RidePose) {
  const t = s.transition!;
  const side = (t.to[0] - p.x) * Math.cos(p.yaw) - (t.to[2] - p.z) * Math.sin(p.yaw) < 0 ? -1 : 1;
  const seat = VEHICLE_DEFINITIONS[v.model].seats[0]!;
  const bar = seat.grips.find(([x]) => x * side > 0) ?? seat.grips[0];
  const tilt = fallenBikes.get(v.id) ?? 0;
  const hands = [bar, [side * 0.16, 0.72, seat.cushion[2] - 0.42] as const].map(
    ([x, y, z]): [number, number, number] => {
      const u = x * Math.cos(tilt) - y * Math.sin(tilt),
        w = x * Math.sin(tilt) + y * Math.cos(tilt) + 0.26 * (Math.abs(tilt) / 1.41) ** 4;
      return [
        p.x + u * Math.cos(p.yaw) + z * Math.sin(p.yaw),
        p.y + w,
        p.z - u * Math.sin(p.yaw) + z * Math.cos(p.yaw),
      ];
    },
  );
  return side > 0 ? hands : hands.reverse();
}
export function transitionProgress(s: RideSeat, now: number) {
  const t = s.transition;
  if (t && lifting(t))
    return ease01((now - (t.visualStartedAt ?? t.startedAt) - LIFT_MS) / (t.durationMs - LIFT_MS));
  return !t || t.phase === "seated"
    ? 1
    : Math.max(
        0,
        Math.min(1, (now - (t.visualStartedAt ?? t.startedAt)) / Math.max(1, t.durationMs)),
      );
}

// This clock always runs from standing (0) to seated (1), backwards on exit.
// All occupants, both rigs, the camera and the actual door share these beats.
export function boardingProgress(s: RideSeat, now: number) {
  const u = transitionProgress(s, now);
  return s.transition?.phase === "exiting" ? 1 - u : u;
}

/** A bike passenger takes hold once the rider in front has sat down. Undefined for the rider. */
export function pillionHold(v: RideVehicle, s: RideSeat, now: number) {
  if (s.seat === 0) return;
  const rider = v.occupants.find((o) => o.seat === 0 && o.status === "active");
  return rider ? ease(0.6, 1, boardingProgress(rider, now)) : 0;
}

export function boardingDoor(v: RideVehicle, s: RideSeat | undefined) {
  if (!s?.transition || s.transition.phase === "seated") return;
  const seats = VEHICLE_DEFINITIONS[v.model].seats;
  const door = seats[seats[s.seat]?.doorSeat ?? s.seat];
  return door?.hinge ? door : undefined;
}

// Motorcycles have a side approach and share the boarding clock, but never a door.
export function boardingAccess(v: RideVehicle, s: RideSeat | undefined) {
  if (!isMotorcycle(v.model)) return boardingDoor(v, s);
  if (!s?.transition || s.transition.phase === "seated") return;
  if (s.transition.phase === "exiting" && bikeFalls.get(v.id)?.exits[s.seat]) return;
  return VEHICLE_DEFINITIONS[v.model].seats[s.seat];
}

const swing = (p: number) => ease(0.09, 0.34, p) * (1 - ease(0.76, 0.97, p));
const rail = (p: number) => Math.min((p - 0.04) / 0.28, (1 - p) / 0.24);
const SWING_ANGLE = 1.05;

export function doorOpening(door: VehicleSeatDefinition, p: number) {
  return door.slide ? ease(0, 1, rail(p)) : swing(p);
}

export function doorAngle(s: RideSeat | undefined, now: number) {
  return s ? SWING_ANGLE * swing(boardingProgress(s, now)) : 0;
}

/** A sliding door clears the sill before travelling along its rail. */
export function slideDoor(
  position: { x: number; z: number },
  travel: { x: number; z: number },
  occupant: RideSeat | undefined,
  now: number,
) {
  if (!occupant) return;
  const open = rail(boardingProgress(occupant, now));
  position.x += travel.x * ease(0, 0.28, open);
  position.z += travel.z * ease(0.18, 1, open);
}

export type ApproachOrigin = { x: number; y: number; z: number; ry: number };
type SeatAnchor = ApproachOrigin & { rx: number; rz: number };

/** A motorcycle may be boarded from either side. Its access point tells which one was free. */
export function boardingSide(pose: RidePose, t: SeatTransition, seat: VehicleSeatDefinition) {
  if (seat.hinge) return Math.sign(seat.door[0]);
  const across = (t.to[0] - pose.x) * Math.cos(pose.yaw) - (t.to[2] - pose.z) * Math.sin(pose.yaw);
  return Math.sign(across) || Math.sign(seat.door[0]);
}

/** Walk up to the near peg, rise over the saddle and settle. Reverse on dismount. */
export function motorcycleAnchor(
  pose: RidePose,
  t: SeatTransition,
  seat: VehicleSeatDefinition,
  target: SeatAnchor,
  p: number,
  origin?: ApproachOrigin,
): SeatAnchor {
  if (p >= 0.88) return target;
  const entering = t.phase === "entering";
  const [x, y, z] = entering ? t.from : t.to;
  const start = entering && origin ? origin : { x, y, z, ry: pose.yaw };
  const turn = start.ry - pose.yaw;
  const side = boardingSide(pose, t, seat);
  const approach = ease(0, 0.34, p);
  const transfer = ease(0.34, 0.73, p);
  const rise = ease(0.24, 0.65, p);
  const over = rise * (1 - ease(0.65, 0.88, p));
  const step = side * 0.41 * approach * (1 - transfer);
  const inward = ease(0, 0.28, p) * (1 - ease(0.28, 0.65, p));
  return {
    x: target.x + (start.x - target.x) * (1 - approach) + Math.cos(pose.yaw) * step,
    y: start.y + (target.y - start.y) * rise + 0.095 * over,
    z: target.z + (start.z - target.z) * (1 - approach) - Math.sin(pose.yaw) * step,
    rx: target.rx * rise,
    ry:
      pose.yaw + Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - approach) - side * 0.57 * inward,
    rz: target.rz * rise,
  };
}

export function boardingAnchor(
  pose: RidePose,
  t: SeatTransition,
  door: VehicleSeatDefinition,
  target: SeatAnchor,
  p: number,
  origin?: ApproachOrigin,
): SeatAnchor {
  if (p >= 0.78) return target;
  const [x, y, z] = t.to;
  const exiting = t.phase === "exiting";
  if (exiting && p === 0) return { x, y, z, ry: pose.yaw, rx: 0, rz: 0 };
  const side = Math.sign(door.door[0]);
  const rearHinge = (door.hingeAxis?.[1] ?? 1) < 0;
  const direction = rearHinge ? -1 : 1;
  const cos = Math.cos(pose.yaw),
    sin = Math.sin(pose.yaw);
  const startX = origin?.x ?? t.from[0],
    startZ = origin?.z ?? t.from[2];
  const approach = exiting ? 1 : ease(0, 0.15, p);
  const startYaw =
    origin?.ry ??
    (Math.hypot(x - startX, z - startZ) > 0.18 ? Math.atan2(x - startX, z - startZ) : pose.yaw);
  const turn = Math.atan2(Math.sin(startYaw - pose.yaw), Math.cos(startYaw - pose.yaw));
  // Step clear of the trailing edge as it swings out, then lead with the
  // inside foot. Coach doors sweep in the opposite direction. A slider
  // doesn't need this detour.
  const gap = door.doorWidth - direction * (door.hinge![2] - door.door[2]);
  // Some access points align with the handle, others with the middle
  // of a long panel. Start the step earlier for the longer reach.
  const align = ease(0.25, 0.65, gap);
  const arc = door.slide
    ? 0
    : ease(0.065 * (1 - align), 0.225 - 0.035 * align, p) * (1 - ease(0.245, 0.47, p));
  const back = -direction * Math.max(0.18, Math.min(0.95, gap + 0.12)) * arc;
  const reach = ease(0, 0.073, p) * (1 - ease(0.134, 0.24, p));
  const lean = Math.min(0.24, Math.max(0, Math.abs(door.door[0] - door.hinge![0]) - 0.38));
  const out = side * (0.075 * arc - lean * reach);
  // Access points reserve headroom over road surfaces. Settle onto the
  // pavement for the step, without changing the authoritative endpoints.
  const plant = 0.055 * ease(0, 0.12, p) * (1 - ease(0.33, 0.52, p));
  const step = ease(0.32, 0.75, p);
  const rise = ease(0.35, 0.72, p);
  const inward = ease(0.055 * (1 - align), 0.205 - 0.035 * align, p) * (1 - ease(0.33, 0.72, p));
  // A shared front opening leads to the rear seat only after the hips
  // have crossed the sill. Remain in the doorway while the door is moving.
  const through = ((target.x - x) * sin + (target.z - z) * cos) * (ease(0.47, 0.78, p) - step);
  return {
    x:
      x +
      (startX - x) * (1 - approach) +
      cos * out +
      sin * (back + through) +
      (target.x - x) * step,
    y: y + ((origin?.y ?? t.from[1]) - y) * (1 - approach) + (target.y - y) * rise - plant,
    z:
      z +
      (startZ - z) * (1 - approach) -
      sin * out +
      cos * (back + through) +
      (target.z - z) * step,
    rx: target.rx * rise,
    ry: pose.yaw + turn * (1 - approach) - side * inward * (door.slide ? 1.22 : 1.04),
    rz: target.rz * rise,
  };
}

export interface CarBoardingPose {
  progress: number;
  exiting: boolean;
  side: number;
  seat: VehicleSeatDefinition;
  driver: boolean;
  open: number;
  /** Grip targets move relative to the avatar while stepping across the bike. */
  bikeGrips?: VehicleSeatDefinition["grips"];
  /** Grip in avatar-local metres, before any rig-specific scale. */
  handle: readonly [number, number, number];
}

const grip = new Vector3(),
  axis = new Vector3();
export function motorcycleGrips(
  seat: VehicleSeatDefinition,
  pose: RidePose,
  anchor: SeatAnchor,
  lift: number,
): VehicleSeatDefinition["grips"] {
  const local = (point: VehicleSeatDefinition["grips"][number]) => {
    axis.set(0, 1, 0);
    grip.set(...point).applyAxisAngle(axis, pose.yaw);
    grip.x += pose.x - anchor.x;
    grip.y += pose.y + 0.83 + lift - anchor.y;
    grip.z += pose.z - anchor.z;
    return grip.applyAxisAngle(axis, -anchor.ry).toArray();
  };
  return [local(seat.grips[0]), local(seat.grips[1])];
}

export function doorGrip(
  door: VehicleSeatDefinition,
  s: RideSeat,
  now: number,
  pose: RidePose,
  anchor: SeatAnchor,
  lift: number,
): CarBoardingPose["handle"] {
  const [x, y, z] = door.hinge!;
  const side = Math.sign(x);
  const p = boardingProgress(s, now);
  const inside = ease(0.33, 0.62, p);
  const open = swing(p);
  const height = Math.min(1.15, door.cushion[1] + 0.55) - inside * 0.18;
  const direction = (door.hingeAxis?.[1] ?? 1) < 0 ? 1 : -1;
  grip.set(
    side * (0.04 - 0.2 * inside),
    height - y,
    direction * door.doorWidth * (0.85 + 0.07 * open - 0.48 * inside),
  );
  if (door.slide) {
    grip.z = -door.doorWidth * 0.2;
    slideDoor(grip, door.slide, s, now);
  } else {
    if (door.hingeAxis) axis.set(...door.hingeAxis).normalize();
    else axis.set(0, 1, 0);
    grip.applyAxisAngle(axis, -side * doorAngle(s, now));
  }
  grip.x += x;
  grip.y += y + lift;
  grip.z += z;
  axis.set(0, 1, 0);
  grip.applyAxisAngle(axis, pose.yaw);
  grip.x += pose.x - anchor.x;
  grip.y += pose.y + 0.83 - anchor.y;
  grip.z += pose.z - anchor.z;
  return grip.applyAxisAngle(axis, -anchor.ry).toArray();
}
