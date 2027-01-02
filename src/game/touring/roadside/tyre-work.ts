import type { Vector3 } from "three";
import type { RiderAction } from "@/game/avatar/body-pose";
import {
  approachDistance,
  vehicleDoorPath,
  type ApproachPoint,
} from "@/game/vehicles/boarding-path";
import { VEHICLE_DEFINITIONS, type VehicleKind } from "@/game/vehicles/definitions";
import { liftLimbs } from "@/game/vehicles/fall-motion";
import type { RidePose } from "@/game/vehicles/model";

/** Where someone squats to work on a wheel, and the wheel's hub. */
export function tyrePlace(model: VehicleKind, p: RidePose, tyre: number, from: ApproachPoint) {
  const { wheels, collision } = VEHICLE_DEFINITIONS[model];
  const [x, y, z] = wheels[tyre]!;
  const cos = Math.cos(p.yaw),
    sin = Math.sin(p.yaw);
  // A motorcycle wheel can be reached from either side.
  const side =
    Math.sign(Math.abs(x) > 0.1 ? x : (from[0] - p.x) * cos - (from[2] - p.z) * sin) || 1;
  const at = (u: number, h: number): ApproachPoint => [
    p.x + u * cos + z * sin,
    p.y + h,
    p.z - u * sin + z * cos,
  ];
  return { hub: at(x + side * 0.08, y), spot: at(side * (collision.half[0] + 0.46), 0.93) };
}

/** Wheels that a nail board or a pothole punctures on the side that rolled over it. */
export function punctured(model: VehicleKind, x: number, kind: "paku" | "lubang") {
  const { wheels } = VEHICLE_DEFINITIONS[model];
  const side = wheels
    .flatMap((w, i) => (w[0] === x ? [i] : []))
    .sort((a, b) => wheels[b]![2] - wheels[a]![2]);
  if (kind === "lubang") return side.slice(0, 1);
  return Math.abs(x) > 0.1 ? side : side.slice(-1);
}
export function tyreName(model: VehicleKind, tyre: number) {
  const [x, , z] = VEHICLE_DEFINITIONS[model].wheels[tyre]!;
  return `Ban ${z > 0 ? "depan" : "belakang"}${Math.abs(x) > 0.1 ? (x > 0 ? " kiri" : " kanan") : ""}`;
}

/** Does a walker of this size pass the parked vehicle? Used for people without a collider query. */
export function clearOf(p: RidePose, half: readonly [number, number, number]) {
  const cos = Math.cos(p.yaw),
    sin = Math.sin(p.yaw);
  return (a: ApproachPoint, b: ApproachPoint) => {
    for (let t = 0; t <= 1; t += 0.05) {
      const x = a[0] + (b[0] - a[0]) * t - p.x,
        z = a[2] + (b[2] - a[2]) * t - p.z;
      if (
        Math.abs(x * cos - z * sin) < half[0] + 0.3 &&
        Math.abs(x * sin + z * cos) < half[2] + 0.3
      )
        return false;
    }
    return true;
  };
}

/** Squatting at a wheel with both hands on it. The hands pull, rub and pump as the time runs. */
export function tyrePose(
  hub: ApproachPoint,
  at: { x: number; z: number },
  ground: number,
  time: number,
  weight = 1,
): RiderAction {
  const dx = hub[0] - at.x,
    dz = hub[2] - at.z,
    d = Math.hypot(dx, dz) || 1;
  // Left of someone who looks at the hub.
  const lx = dz / d,
    lz = -dx / d;
  const pull = 0.05 * Math.sin(time * 7),
    twist = 0.09 * Math.cos(time * 7);
  const hand = (side: number): [number, number, number] => [
    hub[0] + lx * side * 0.15 - (dx / d) * (0.06 + pull * side),
    hub[1] + 0.08 + twist * side,
    hub[2] + lz * side * 0.15 - (dz / d) * (0.06 + pull * side),
  ];
  return {
    ...liftLimbs(0.3),
    nod: 0.3 + 0.05 * Math.sin(time * 3),
    weight,
    ground,
    contact: 1,
    planted: true,
    hands: [hand(1), hand(-1)],
    grip: 1,
  };
}

/** The local player's own repair: get out, walk to the wheel, squat. */
type Job = {
  /** Hub and standing point. They follow the parked vehicle until the walk starts. */
  place: (from: ApproachPoint) => { hub: ApproachPoint; spot: ApproachPoint } | undefined;
  path: (from: ApproachPoint, spot: ApproachPoint) => ApproachPoint[] | null;
  /** False while the player still sits in the vehicle. */
  ready: () => boolean;
  arrive: () => void;
  stop: (blocked: boolean) => void;
};
let job:
  | (Job & {
      walk?: ApproachPoint[];
      hub?: ApproachPoint;
      remaining: number;
      since?: number;
    })
  | null = null;
export const startTyreWork = (next: Job) => {
  job = { ...next, remaining: 9 };
};
export const endTyreWork = () => {
  job = null;
};
/** The hub that the player works on, once they are there. */
export const workingHub = () => (job?.since === undefined ? undefined : job.hub);

const REACH = 0.2;
export function tyreWalkSpeed(
  at: { x: number; y: number; z: number },
  delta: number,
  move: Vector3,
  onFoot: boolean,
  interrupted: boolean,
) {
  const work = job;
  if (!work) return 0;
  // Got into a vehicle on the way to the wheel.
  if (work.walk && work.since === undefined && (!onFoot || !work.ready())) {
    work.stop(false);
    return 0;
  }
  if (!work.ready()) {
    work.remaining -= delta;
    if (work.remaining <= 0) work.stop(true);
    return 0;
  }
  if (interrupted) {
    work.stop(false);
    return 0;
  }
  if (work.since !== undefined || !onFoot) return 0;
  const from: ApproachPoint = [at.x, at.y, at.z];
  if (!work.walk) {
    const place = work.place(from);
    const path = place && work.path(from, place.spot);
    if (!place || !path) {
      work.stop(true);
      return 0;
    }
    work.hub = place.hub;
    work.walk = [...path];
    work.remaining = 7;
  }
  work.remaining -= delta;
  while (work.walk.length && approachDistance(from, work.walk[0]!) <= REACH) work.walk.shift();
  const goal = work.walk[0];
  if (!goal) {
    work.since = performance.now();
    work.arrive();
    return 0;
  }
  // Teleported away, for example to a rest area.
  const away = approachDistance(from, goal) > 20;
  if (away || work.remaining <= 0) {
    work.stop(!away);
    return 0;
  }
  move.set(goal[0] - at.x, 0, goal[2] - at.z);
  return Math.min(2.4, approachDistance(from, goal) / Math.max(1 / 60, delta));
}
/** `at` is the player's own position, 0.83 m above the ground. */
export const workPose = (at: readonly [number, number, number]) => {
  if (!job?.hub || job.since === undefined) return;
  const age = (performance.now() - job.since) / 1000;
  return tyrePose(job.hub, { x: at[0], z: at[2] }, at[1] - 0.83, age, Math.min(1, age * 3));
};

/** Someone from the stand walks to each wheel in turn, works on it and goes home. */
export const TYRE_SECONDS = 4.5;
const WALK = 2.2;
export type Mechanic = ReturnType<typeof createMechanic>;
export const createMechanic = (x: number, z: number, yaw: number) => ({
  home: [x, 0, z] as ApproachPoint,
  homeYaw: yaw,
  x,
  z,
  yaw,
  speed: 0,
  /** Seconds at the current wheel. */
  worked: 0,
  hub: undefined as ApproachPoint | undefined,
  tyre: 0,
  path: undefined as ApproachPoint[] | undefined,
});
export function stepMechanic(
  m: Mechanic,
  dt: number,
  service:
    { model: VehicleKind; pose: RidePose; tyres: readonly number[]; gone: boolean } | undefined,
) {
  const from: ApproachPoint = [m.x, 0, m.z];
  const wheel = service && !service.gone ? service.tyres[m.tyre] : undefined;
  const place =
    service && wheel !== undefined
      ? tyrePlace(service.model, service.pose, wheel, from)
      : undefined;
  if (!m.path) {
    const goal = place?.spot ?? m.home;
    m.path = (service &&
      vehicleDoorPath(
        from,
        goal,
        service.pose,
        VEHICLE_DEFINITIONS[service.model].collision.half,
        clearOf(service.pose, VEHICLE_DEFINITIONS[service.model].collision.half),
      )) || [goal];
  }
  while (m.path.length && approachDistance(from, m.path[0]!) < 0.08) m.path.shift();
  const goal = m.path[0];
  let face = m.homeYaw;
  m.hub = undefined;
  m.speed = 0;
  if (goal) {
    const d = approachDistance(from, goal),
      step = Math.min(1, (WALK * dt) / d);
    m.x += (goal[0] - m.x) * step;
    m.z += (goal[2] - m.z) * step;
    m.speed = WALK;
    face = Math.atan2(goal[0] - from[0], goal[2] - from[2]);
  } else if (place) {
    m.hub = place.hub;
    m.worked += dt;
    face = Math.atan2(place.hub[0] - m.x, place.hub[2] - m.z);
    if (m.worked >= TYRE_SECONDS) {
      m.worked = 0;
      m.tyre++;
      m.path = undefined;
    }
  }
  const turn = Math.atan2(Math.sin(face - m.yaw), Math.cos(face - m.yaw));
  m.yaw += turn * (1 - Math.exp(-9 * dt));
  if (goal || place) return false;
  // The vehicle left before the work was done.
  if (approachDistance([m.x, 0, m.z], m.home) > 0.1) {
    m.path = undefined;
    return false;
  }
  return true;
}
