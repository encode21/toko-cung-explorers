import type { RidePoint } from "./bus-routes";
export const angleDelta = (from: number, to: number) =>
  Math.atan2(Math.sin(to - from), Math.cos(to - from));
/** Bicycle steering: the visible front wheels follow curvature even at low speed. */
export function busSteering(from: number, to: number, step: number) {
  return step < 0.00001
    ? 0
    : Math.max(-0.7, Math.min(0.7, Math.atan((6 * angleDelta(from, to)) / step)));
}
export function pathLength(path: readonly RidePoint[]) {
  let length = 0;
  for (let i = 1; i < path.length; i++)
    length += Math.hypot(path[i]!.x - path[i - 1]!.x, path[i]!.z - path[i - 1]!.z);
  return length;
}
/** Interpolate vertex tangents as well as position, so sampled curves never snap the bus heading. */
export function sampleRide(path: readonly RidePoint[], travelled: number) {
  let left = Math.max(0, travelled);
  const heading = (i: number) => {
    const a = path[Math.max(0, i - 1)]!,
      b = path[Math.min(path.length - 1, i + 1)]!;
    return Math.atan2(b.x - a.x, b.z - a.z);
  };
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!,
      b = path[i]!,
      length = Math.hypot(b.x - a.x, b.z - a.z);
    if (left <= length || i === path.length - 1) {
      const t = length < 0.0001 ? 1 : Math.min(1, left / length);
      const yaw = heading(i - 1);
      return {
        x: a.x + (b.x - a.x) * t,
        z: a.z + (b.z - a.z) * t,
        yaw: yaw + angleDelta(yaw, heading(i)) * t,
      };
    }
    left -= length;
  }
  return { ...path[0]!, yaw: 0 };
}
export const BUS_CRUISE_SPEED = 7;
const cruiseAcceleration = 1;
const maxAcceleration = 1.8;
const plans = new WeakMap<readonly RidePoint[], { step: number; limits: number[] }>();

/** Limit lateral acceleration on bends, then work backwards so braking starts
 * on the straight. The route is immutable and shared by every frame of a leg. */
function speedPlan(path: readonly RidePoint[], length: number) {
  const cached = plans.get(path);
  if (cached) return cached;
  const count = Math.max(2, Math.ceil(length));
  const step = length / count;
  const limits = new Array<number>(count + 1);
  limits[count] = 0;
  for (let i = count - 1; i >= 0; i--) {
    const before = sampleRide(path, i * step - 2);
    const after = sampleRide(path, i * step + 2);
    const curvature = Math.abs(angleDelta(before.yaw, after.yaw)) / 4;
    limits[i] = Math.min(
      BUS_CRUISE_SPEED,
      Math.sqrt(1.25 / curvature),
      Math.sqrt(limits[i + 1]! ** 2 + 2 * cruiseAcceleration * step),
    );
  }
  const plan = { step, limits };
  plans.set(path, plan);
  return plan;
}

export function busTargetSpeed(path: readonly RidePoint[], distance: number, length: number) {
  const { step, limits } = speedPlan(path, length);
  const at = distance / step,
    i = Math.floor(at);
  if (i >= limits.length - 1) return 0;
  const f = at - i;
  return Math.sqrt(limits[i]! ** 2 * (1 - f) + limits[i + 1]! ** 2 * f);
}

/** Scheduled buses follow the same bends, scaled to the exact server travel time. */
export function scheduledBusMotion(path: readonly RidePoint[]) {
  const { step, limits } = speedPlan(path, pathLength(path));
  const speeds = [0],
    times = [0];
  for (let i = 1; i < limits.length; i++) {
    const prev = speeds[i - 1]!;
    const speed = Math.min(limits[i]!, Math.sqrt(prev ** 2 + 2 * cruiseAcceleration * step));
    speeds.push(speed);
    times.push(times[i - 1]! + (2 * step) / (prev + speed));
  }
  return (elapsed: number, duration: number) => {
    const scale = times.at(-1)! / duration;
    const t = elapsed * scale;
    let lo = 0,
      hi = times.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (times[mid]! <= t) lo = mid;
      else hi = mid;
    }
    const dt = t - times[lo]!;
    const start = speeds[lo]!;
    const speed = start + ((speeds[hi]! - start) * dt) / (times[hi]! - times[lo]!);
    const distance = lo * step + (start + speed) * 0.5 * dt;
    const steer = busSteering(
      sampleRide(path, distance - 2).yaw,
      sampleRide(path, distance + 2).yaw,
      4,
    );
    return { ...sampleRide(path, distance), speed: speed * scale, distance, steer };
  };
}

export type BusObstacle = (pose: { x: number; z: number; yaw: number }) => boolean;
/** Shared motion for the scheduled service and a passenger's trip. */
export function advanceBus(
  path: readonly RidePoint[],
  distance: number,
  length: number,
  speed: number,
  dt: number,
  blocked?: BusObstacle,
  speedLimit = Infinity,
) {
  let clearance = Infinity;
  if (blocked) {
    const lookAhead = Math.min(length - distance, speed ** 2 / (2 * maxAcceleration) + 2);
    for (let ahead = 0; ahead <= lookAhead + 0.25; ahead += 0.25) {
      if (blocked(sampleRide(path, distance + Math.min(ahead, lookAhead)))) {
        clearance = Math.max(0, ahead - 0.5);
        break;
      }
    }
  }
  const target = Math.min(
    speedLimit,
    busTargetSpeed(path, distance, length),
    Math.sqrt(3.2 * Math.max(0, clearance - 0.5)),
  );
  const nextSpeed =
    clearance === 0
      ? 0
      : speed + Math.max(-maxAcceleration * dt, Math.min(maxAcceleration * dt, target - speed));
  const step = Math.min(clearance, length - distance, (speed + nextSpeed) * 0.5 * dt);
  return {
    distance: distance + step,
    speed: nextSpeed,
    step,
    pose: sampleRide(path, distance + step),
  };
}
