import {
  boardingAnchor,
  boardingAccess,
  motorcycleAnchor,
  motorcycleGrips,
  boardingDoor,
  boardingProgress,
  boardingSide,
  doorGrip,
  transitionProgress,
  ease,
  doorOpening,
  pillionHold,
  type ApproachOrigin,
  lifting,
  liftProgress,
  liftStand,
  type CarBoardingPose,
} from "./boarding.ts";
import { chassisLift } from "../assets/cars/wheel-sizing.ts";
import { getWheelSizes } from "./tuning.ts";
export { doorAngle, slideDoor, transitionProgress, type CarBoardingPose } from "./boarding.ts";
import { REVERSE_SPEED, vehiclePerformance } from "./performance.ts";
import { bikeFall, fallAnimation, thrownRider } from "./bike-fall.ts";
import { VEHICLE_DEFINITIONS, vehicleSeatAnchor, type SeatMotion } from "./definitions.ts";
import type { RiderStyle } from "../garasi/rider-gear";
import type { MotorcycleModel } from "./motorcycles";
import type { VehicleTuning } from "./tuning";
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
  | "vehicle-park-home"
  | "vehicle-repair"
  | "vehicle-armor"
  | "vehicle-paint"
  | "vehicle-tune"
  | "vehicle-summon";
export interface SeatTransition {
  phase: "entering" | "seated" | "exiting";
  startedAt: number;
  /** Client display clock only. Never sent with a vehicle command. */
  visualStartedAt?: number;
  durationMs: number;
  from: [number, number, number];
  to: [number, number, number];
}
/** Client-only NPC occupant (ojek passenger) entering or leaving, keyed by vehicle id: opens the door like a player. */
export const npcSeats = new Map<string, RideSeat>();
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
  /** Engkel stock identifies the cargo body even when another player has repainted it. */
  stockColor?: string;
  /** Owner-only. Null means stock paint, absent means paint service unavailable. */
  paintId?: string | null;
  paintFinishSupported?: boolean;
  plateSupported?: boolean;
  /** Server-owned protection for this vehicle. Only its owner receives a quote. */
  armor?: boolean;
  armorPrice?: number;
  tuning?: VehicleTuning;
  pose: RidePose;
  revision: number;
  occupants: RideSeat[];
  /** Summoned motor or Garasi car; only its owner (`mine`) may take the driver seat. */
  damage?: (import("./collision").Dent & { fee: number }) | null;
  repairedAt?: number;
  personal?: boolean;
  mine?: boolean;
  /** Owner-only: the Cung Niaga variant, which can carry warung parcels. */
  niaga?: string | null;
  /** Live owner connection, including a repair started after getting out. */
  workshopBy?: string;
  /** The driver's NPC ojek passenger on seat 1, shown to every player. */
  npcRider?: { orderId: number };
}
export { isMotorcycle as bikeModel } from "./motorcycles.ts";
import { isMotorcycle as bikeModel } from "./motorcycles.ts";
export function hasDriverCamera(model: RideModel) {
  return hasCabin(model) || bikeModel(model);
}
export function hasCabin(model: RideModel) {
  return !bikeModel(model) && model !== "viar" && model !== "bajaj";
}
/** Rental paints sold without a roof, see `rentals`. */
const OPEN_JEEPS = ["#22272d", "#e5ab27"];
/** The flat deck behind an open jeep's roll bar is for standing; its closed versions keep the seats. */
export const standsInJeep = (v: Pick<RideVehicle, "model" | "color">, seat: number) =>
  v.model === "bromo-jeep" && seat >= 4 && OPEN_JEEPS.includes(v.color);
/** From the seated root to the deck 0.85 m above the ground. */
const JEEP_DECK_LIFT = 0.35;
export function vehicleFor(vehicles: RideVehicle[], id: string) {
  return vehicles.find((v) =>
    v.occupants.some((s) => s.connectionId === id && s.status === "active"),
  );
}
export function vehicleInvitationFor(vehicles: RideVehicle[], id: string) {
  return vehicles.find((v) =>
    v.occupants.some((s) => s.connectionId === id && s.status === "pending"),
  );
}
export function vehicleTransitioning(v: RideVehicle) {
  return v.occupants.some((s) => s.transition && s.transition.phase !== "seated");
}
/** A passenger shoots out of their own window. Centre-line pillions use the right side. */
export function passengerCameraSide(v: RideVehicle, id: string) {
  const seat = v.occupants.find((s) => s.connectionId === id && s.status === "active");
  if (!seat || !seat.seat || (seat.transition && seat.transition.phase !== "seated")) return 0;
  return VEHICLE_DEFINITIONS[v.model].seats[seat.seat]!.cushion[0] < 0 ? -1 : 1;
}
/** Only the driver's own transition matters for ignition and exterior lights. */
export function seatedDriver(v: RideVehicle) {
  return v.occupants.find(
    (s) =>
      s.seat === 0 && s.status === "active" && (!s.transition || s.transition.phase === "seated"),
  )?.connectionId;
}
export function rideAnimation(v: RideVehicle, id: string, now: number) {
  const s = v.occupants.find((s) => s.connectionId === id)!;
  const passenger = standsInJeep(v, s.seat) ? ("Idle" as const) : ("RidePassenger" as const);
  const fall = bikeFall(v, now);
  if (fall?.exits[s.seat]) return fallAnimation(fall, now);
  if (bikeModel(v.model)) {
    const p = boardingProgress(s, now);
    if (liftProgress(s, now) !== undefined) return "Idle" as const;
    if (p < 0.22) return s.transition?.phase === "entering" ? ("Walk" as const) : ("Idle" as const);
    return p < 0.74 ? ("RideMount" as const) : ("RideBike" as const);
  }
  if (boardingDoor(v, s)) {
    const p = boardingProgress(s, now);
    if (p < 0.22) return s.transition?.phase === "entering" ? ("Walk" as const) : ("Idle" as const);
    if (p < 0.81) return "RideBoard" as const;
    return s.seat === 0 ? ("RideDrive" as const) : ("RidePassenger" as const);
  }
  const u = transitionProgress(s, now);
  if (s.transition?.phase === "entering" && u < 0.27) return "Walk" as const;
  if (s.transition?.phase === "exiting" && u > 0.76) return "Idle" as const;
  if (s.transition && s.transition.phase !== "seated" && u > 0.27 && u < 0.78)
    return "RideBoard" as const;
  return s.seat === 0 ? ("RideDrive" as const) : passenger;
}
export function rideLift(v: RideVehicle) {
  if (!v.tuning) return 0;
  return chassisLift(v.model, v.tuning.height, v.tuning.wheelSizes && getWheelSizes(v.tuning));
}

export function boardingPose(
  v: RideVehicle,
  s: RideSeat,
  now: number,
  pose = v.pose,
  visual: SeatMotion = { lift: 0, roll: 0 },
  origin?: ApproachOrigin,
): CarBoardingPose | undefined {
  const door = boardingAccess(v, s);
  if (!door || liftProgress(s, now) !== undefined) return;
  const anchor = rideSeatPose(v, pose, s.connectionId, now, visual, origin);
  const progress = boardingProgress(s, now);
  const lift = visual.lift + rideLift(v);
  const common = {
    progress,
    exiting: s.transition!.phase === "exiting",
    side: boardingSide(pose, s.transition!, door),
    seat: VEHICLE_DEFINITIONS[v.model].seats[s.seat]!,
    driver: s.seat === 0,
  };
  if (bikeModel(v.model)) {
    return {
      ...common,
      seat: { ...common.seat, hold: pillionHold(v, s, now) },
      open: 0,
      handle: [0, 0, 0],
      bikeGrips: motorcycleGrips(door, pose, anchor, lift),
    };
  }
  return {
    ...common,
    open: doorOpening(door, progress),
    handle: doorGrip(door, s, now, pose, anchor, lift),
  };
}

export function rideSeatPose(
  v: RideVehicle,
  p: RidePose,
  id: string,
  now = Infinity,
  visual: SeatMotion = { lift: 0, roll: 0 },
  origin?: ApproachOrigin,
) {
  const occupant = v.occupants.find((s) => s.connectionId === id)!;
  const target = vehicleSeatAnchor(
    v.model,
    p,
    occupant?.seat ?? 0,
    occupant && standsInJeep(v, occupant.seat)
      ? { ...visual, lift: visual.lift + JEEP_DECK_LIFT }
      : v.tuning
        ? { ...visual, lift: visual.lift + rideLift(v) }
        : visual,
  );
  const fall = bikeFall(v, now);
  if (occupant && fall?.exits[occupant.seat])
    return thrownRider(fall, occupant.seat, target, now, p);
  const t = occupant?.transition;
  if (!t || t.phase === "seated") return target;
  if (bikeModel(v.model)) {
    const seat = VEHICLE_DEFINITIONS[v.model].seats[occupant.seat]!;
    if (lifting(t)) {
      const at = liftProgress(occupant, now);
      origin = liftStand(v, p, t, at ?? 1);
      if (at !== undefined) return { ...origin, rx: 0, rz: 0 };
    }
    return motorcycleAnchor(p, t, seat, target, boardingProgress(occupant, now), origin);
  }
  const door = boardingDoor(v, occupant);
  if (door) return boardingAnchor(p, t, door, target, boardingProgress(occupant, now), origin);
  const u = transitionProgress(occupant, now);
  const outside = { x: t.to[0], y: t.to[1], z: t.to[2], ry: p.yaw, rz: 0 };
  if (t.phase === "entering" && u < 0.27) {
    const a = ease(0, 0.27, u);
    return {
      x: t.from[0] + (outside.x - t.from[0]) * a,
      y: t.from[1] + (outside.y - t.from[1]) * a,
      z: t.from[2] + (outside.z - t.from[2]) * a,
      rx: 0,
      ry: Math.atan2(outside.x - t.from[0], outside.z - t.from[2]),
      rz: 0,
    };
  }
  const a = ease(0.32, 0.76, u),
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
export const BASE_BRAKE_RATE = 18;
export const RIDE_TOP_SPEED = vehiclePerformance().topKmh / 3.6;

/** Smooth the driver's input locally; the network pose contains only the resulting motion. */
export function rideSteering(current: number, input: number, dt: number, bike: boolean, speed = 0) {
  const stick = Math.max(-1, Math.min(1, input));
  // Quick manoeuvres at walking pace, finer corrections around centre at speed.
  const fast = bike ? speed ** 2 / (speed ** 2 + 12 ** 2) : 0;
  const response = bike ? 0.86 - 0.4 * fast : 0.72;
  const outer = bike ? ease(0.15, 1, Math.abs(stick)) : stick * stick;
  const target = stick * (response + (1 - response) * outer);
  const unwind = target * current < 0 || Math.abs(target) < Math.abs(current);
  const rate = bike ? (unwind ? 24 : 12 - 6.5 * fast) : unwind ? 13 : 6;
  return current + (target - current) * (1 - Math.exp(-rate * dt));
}

/** Full lock stays useful for parking, but the same input describes a wider arc at speed. */
export function rideCurvature(steer: number, speed: number, bike: boolean, sport = false) {
  const radius = bike
    ? 3.6 + (sport ? 0.022 : 0.027) * speed * speed
    : 5.1 + (sport ? 0.015 : 0.021) * speed * speed;
  return Math.max(-1, Math.min(1, steer)) / radius;
}

/** Share of dry tyre grip left on a wet road (0 dry, 1 soaked). Motorcycles only. */
export const bikeGrip = (wet: number) => 1 - 0.3 * Math.max(0, Math.min(1, wet));

/** Signed lean and tyre slip relative to the road, independent of camera and motion settings. */
export function motorcycleTurn(
  model: MotorcycleModel,
  speed: number,
  steer: number,
  previous: number,
  dt: number,
  grip = 1,
  braking = false,
  throttle = 0,
) {
  if (speed <= 0) return { lean: 0, slip: 0, load: 0 };
  const racing = model === "cung-eclipse";
  // Each bike has its own depth and pace: the scooters stay upright, the Trail is nimble, and the
  // superbike goes deepest but gets heavier to tip in with speed.
  const [degrees, pace] = racing
    ? [56, 6.5 / (1 + speed / 90)]
    : model === "sport-bike"
      ? [35, 7.5]
      : [28, 6.5];
  const cornering = (speed * speed * rideCurvature(steer, speed, true, racing)) / 9.81;
  // Below 25 km/h the bars do the turning, so the frame barely leans.
  const target = ((degrees * Math.PI) / 180) * Math.tanh(cornering / 1.6) * ease(2, 11, speed);
  // Drive stands the bike up out of a corner.
  const rising = Math.abs(target) < Math.abs(previous) ? 1 + 0.5 * Math.max(0, throttle) : 1;
  const lean = previous + (target - previous) * (1 - Math.exp(-pace * rising * dt));
  // One tyre contact carries cornering plus braking or drive: the traction circle, in g. Bikes here
  // corner about twice as hard as real ones, so grip, braking and drive share that scale.
  // Above 1 the tyres are asked for more than they hold. Upright braking and drive never reach it.
  const hold = racing ? 3.1 : model === "sport-bike" ? 2.3 : 2.25;
  const load = Math.hypot(cornering / grip, braking ? 2 : Math.max(0, throttle)) / hold;
  const slip = lean
    ? Math.sign(lean) * ease(0.75, 1.35, load) * ease(0.1, 0.25, Math.abs(lean))
    : 0;
  return { lean, slip, load };
}

/** A shared 0..1 tire load for sound, rubber marks and smoke. */
export function rideTireSlip(speed: number, braking: boolean, curvature: number) {
  const brakingSlip = braking ? (Math.abs(speed) - 4) / 14 : 0;
  const cornerSlip = (speed * speed * Math.abs(curvature) - 11) / 16;
  return Math.max(0, Math.min(1, Math.max(brakingSlip, cornerSlip)));
}

export function advanceRide(
  p: RidePose,
  input: {
    throttle: number;
    steer: number;
    brake: boolean;
    bikeSlip?: number;
    grip?: number;
    /** Replaces the brakes while a fallen bike scrapes along the road. */
    drag?: number | undefined;
  },
  dt: number,
  nos = false,
  bike = false,
  spec = vehiclePerformance(),
): RidePose {
  dt = Math.min(0.05, Math.max(0, dt));
  const throttle = Math.max(-1, Math.min(1, input.throttle));
  const boosted = spec.sport && nos && throttle > 0 && !input.brake;
  const topSpeed = (boosted ? spec.nosKmh : spec.topKmh) / 3.6;
  const target = input.brake ? 0 : throttle * (throttle < 0 ? REVERSE_SPEED : topSpeed);
  // Keep the first metres predictable even in high-power cars.
  const acceleration =
    throttle < 0 ? Math.min(4.5, spec.acceleration) : spec.acceleration + (boosted ? 2.5 : 0);
  // Pull fades toward top speed (drag, taller gears) instead of a constant shove up to the cap.
  const fade = target > p.speed && p.speed > 0 ? 1 - 0.7 * (p.speed / topSpeed) ** 2 : 1;
  // High-speed braking also applies to the superbike. Keep the ojek controls unchanged.
  const grip = bike ? (input.grip ?? 1) : 1;
  const brakeRate =
    input.drag ??
    (BASE_BRAKE_RATE + (bike && !spec.sportHandling ? 0 : Math.max(0, p.speed - 25) * 0.5)) * grip;
  const coastRate = p.speed < 0 ? 7 : 4;
  const step = (input.brake ? brakeRate : target === 0 ? coastRate : acceleration * fade) * dt;
  let speed = p.speed + Math.max(-step, Math.min(step, target - p.speed));
  const curvature = rideCurvature(input.steer, speed, bike, spec.sportHandling);
  // Tire scrub bleeds speed under sustained cornering, without slowing small corrections.
  const lateral = speed * speed * Math.abs(curvature);
  speed -= Math.sign(speed) * Math.min(8, Math.max(0, lateral - 7.5) * 0.4) * dt;
  // A sliding bike turns less and travels outward relative to the frame.
  // Rotate the displacement instead of adding sideways speed to it.
  const slip = bike && speed > 0 ? (input.bikeSlip ?? 0) : 0;
  const turn = speed * curvature * dt * (1 - (0.28 + 0.5 * (1 - grip)) * Math.abs(slip));
  // Full slip drifts 5 degrees wide on a dry road and 9 on a soaked one.
  const travel = p.yaw - turn / 2 + slip * (Math.PI / 36) * (1 + 2.7 * (1 - grip));
  const angle = p.yaw - turn;
  const yaw = Math.atan2(Math.sin(angle), Math.cos(angle));
  return {
    x: p.x + Math.sin(travel) * speed * dt,
    y: p.y,
    z: p.z + Math.cos(travel) * speed * dt,
    yaw,
    speed,
  };
}
