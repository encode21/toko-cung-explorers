import { HI, hiDistance } from "../world/bundaran-hi.ts";
import { roadRoute, routeSample, type RoadPoint } from "../navigation/roads.ts";
import { JAKARTA_GROUND_ROADS } from "../world/jakarta.ts";
import { contains } from "../world/outdoor-layout.ts";
import type { RidePose, RideVehicle } from "../vehicles/model.ts";
import { isPatrol } from "./city-routes.ts";
import type { VehiclePose } from "./traffic-math.ts";
import { STOP } from "./police-stop.ts";

// Only the traffic host advances a pursuit. Clients receive the car's real position
// instead of projecting its speed along the original circuit.
export type Pursuit = {
  x: number;
  y: number;
  z: number;
  yaw: number;
  vehicle: string;
  driver: string;
  stoppedAt: number;
  lostAt: number;
};
type Bump = { vehicle: string; driver: string; at: number; from?: VehiclePose };
/** The car waiting at the Semanggi checkpoint, in the lane behind the stop line. */
const GATE_CAR: VehiclePose = { x: -155.2, y: 0, z: -672, dx: 0, dz: 1, speed: 0 };
const CALL_RANGE = 70;
export const patrolBumps = new Map<string, Bump>();
/** The Senayan patrol answers for the checkpoint, whose own wagon is only scenery. */
export const passedGate = (id: string, p: { x: number; z: number }) =>
  id === "jakarta-senayan-0" && Math.abs(p.x + 155) < 12 && p.z > -665 && p.z < -480;
/** Contact with a patrol car, or a fine that needs one. */
export function reportBump(id: string, bump: Bump, car: VehiclePose | undefined, pose: RidePose) {
  if (!isPatrol(id) || !car || pose.gang || Math.abs((car.y ?? 0) - pose.y) > 2) return;
  if (Math.hypot(pose.x - car.x, pose.z - car.z) <= CALL_RANGE) patrolBumps.set(id, bump);
  else if (passedGate(id, pose)) patrolBumps.set(id, { ...bump, from: GATE_CAR });
}

export function validPursuit(p: Pursuit) {
  return (
    !!p &&
    typeof p.driver === "string" &&
    p.driver.length <= 80 &&
    typeof p.vehicle === "string" &&
    p.vehicle.length <= 80 &&
    !!p.driver === !!p.vehicle &&
    [p.x, p.y, p.z, p.yaw, p.stoppedAt, p.lostAt].every(Number.isFinite) &&
    Math.abs(p.x) < 10000 &&
    Math.abs(p.z) < 10000 &&
    p.y >= -4 &&
    p.y <= 20
  );
}

export function chaseTarget(state: Pursuit, rides: RideVehicle[], poses: Map<string, RidePose>) {
  const ride = rides.find(
    (v) =>
      v.id === state.vehicle &&
      v.occupants.some(
        (s) =>
          s.seat === 0 &&
          s.status === "active" &&
          s.connectionId === state.driver &&
          (!s.transition || s.transition.phase === "seated"),
      ),
  );
  if (!ride) return;
  const pose = poses.get(ride.id) ?? ride.pose;
  return pose.gang ? undefined : pose;
}

export const patrolPose = (p: Pursuit, speed: number) => ({
  x: p.x,
  y: p.y,
  z: p.z,
  dx: Math.sin(p.yaw),
  dz: Math.cos(p.yaw),
  speed,
  pursuing: p.driver,
  stoppedAt: p.stoppedAt,
});

function localPath(p: Pursuit, goal: RidePose) {
  if (hiDistance(p.x, p.z) < HI.outer + 15 || hiDistance(goal.x, goal.z) < HI.outer + 15)
    return null;
  const roads = JAKARTA_GROUND_ROADS.filter((r) => contains(r.bounds, p));
  const destinations = JAKARTA_GROUND_ROADS.filter((r) => contains(r.bounds, goal));
  for (const { road: a, bounds } of roads) {
    const cross = a.axis === "x" ? "z" : "x";
    if (contains(bounds, goal) && (p[cross] - a[cross]) * (goal[cross] - a[cross]) > 0)
      return [
        { ...p, name: "" },
        { ...goal, name: "" },
      ];
    for (const { road: b, bounds: exit } of destinations) {
      if (a.axis === b.axis) continue;
      const corner = { ...p, [a.axis]: goal[a.axis], name: "" };
      if (contains(bounds, corner) && contains(exit, corner))
        return [{ ...p, name: "" }, corner, { ...goal, name: "" }];
    }
  }
  return null;
}

// Keep the original lane distance as the return point. Replan only when the target moves.
export class Patrol {
  state: Pursuit | null = null;
  private path: RoadPoint[] = [];
  private along = 0;
  private plannedAt = 0;
  private destination: RidePose | null = null;

  adopt(seed?: Pursuit) {
    this.state = seed ? { ...seed } : null;
    this.destination = null;
  }

  start(bump: Bump, car: VehiclePose, now: number) {
    if (this.state?.driver || Math.abs(now - bump.at) > 2500) return;
    car = bump.from ?? car;
    this.state = {
      x: car.x,
      y: car.y ?? 0,
      z: car.z,
      yaw: Math.atan2(car.dx, car.dz),
      vehicle: bump.vehicle,
      driver: bump.driver,
      stoppedAt: 0,
      lostAt: 0,
    };
    this.destination = null;
  }

  step(
    target: RidePose | undefined,
    home: RidePose,
    speed: number,
    now: number,
    dt: number,
    blocked: (from: VehiclePose, to: VehiclePose) => boolean,
  ) {
    const p = this.state!;
    const gap = target ? Math.hypot(target.x - p.x, target.z - p.z, target.y - p.y) : Infinity;
    if (p.driver) {
      // Once the officer is done, driving off no longer restarts the chase.
      const served = p.stoppedAt && now - p.stoppedAt >= STOP.leave;
      if (!served)
        p.stoppedAt =
          target && gap < 16 && Math.abs(target.y - p.y) < 2 && Math.abs(target.speed) < 0.5
            ? p.stoppedAt || now
            : 0;
      p.lostAt = gap > 120 ? p.lostAt || now : 0;
      if (
        !target ||
        (p.stoppedAt && now - p.stoppedAt >= STOP.end) ||
        (p.lostAt && now - p.lostAt >= 8000)
      ) {
        p.driver = p.vehicle = "";
        p.stoppedAt = p.lostAt = 0;
        this.destination = null;
      }
    }
    const goal = p.driver && target ? target : home;
    const remaining = Math.hypot(goal.x - p.x, goal.z - p.z, goal.y - p.y);
    if (!p.driver && remaining < 0.25) {
      this.state = null;
      return 0;
    }
    if (p.driver && (remaining < 6 || p.stoppedAt)) return 0;
    if (
      !this.destination ||
      (now - this.plannedAt >= 500 &&
        Math.hypot(goal.x - this.destination.x, goal.z - this.destination.z) > 3)
    ) {
      // Stay in the same carriageway when passing a junction or a ramp entrance.
      const local =
        remaining < 48 &&
        Math.abs(p.y) < 0.1 &&
        Math.abs(goal.y) < 0.1 &&
        (goal.x - p.x) * Math.sin(p.yaw) + (goal.z - p.z) * Math.cos(p.yaw) > 0;
      const turn = local && localPath(p, goal);
      const route = turn || roadRoute(p, goal);
      this.path = [{ ...p, name: "" }, ...route.slice(1)];
      if (!p.driver && !turn && route.length) this.path.push({ ...goal, name: "" });
      this.along = 0;
      this.destination = { ...goal };
      this.plannedAt = now;
    }
    const limit = p.driver
      ? Math.min(28, Math.abs(goal.speed) + Math.max(0, remaining - 6) * 0.85)
      : 10;
    speed = Math.max(speed - 10 * dt, Math.min(limit, speed + 6 * dt));
    const advance = Math.min(speed * dt, Math.max(0, remaining - (p.driver ? 6 : 0)));
    const next = routeSample(this.path, this.along + advance);
    if (!next) {
      this.destination = null;
      return 0;
    }
    const ahead = routeSample(this.path, this.along + advance + 2);
    const yaw = ahead ? Math.atan2(ahead.x - next.x, ahead.z - next.z) : next.yaw;
    const delta = Math.atan2(Math.sin(yaw - p.yaw), Math.cos(yaw - p.yaw));
    const to = { ...p, x: next.x, y: next.y, z: next.z, yaw: p.yaw + delta * Math.min(1, dt * 10) };
    if (blocked(patrolPose(p, speed), patrolPose(to, speed))) return 0;
    this.along += advance;
    this.state = to;
    return speed;
  }
}
