import { CROSSWALKS, INTERSECTIONS, JUNCTION_RADIUS } from "../world/outdoor-layout.ts";
import {
  atTrafficHeight,
  projectedExtent,
  relativeToVehicle,
  vehicleHalfLength,
  vehicleHalfWidth,
  type TrafficPoint,
  type VehiclePose,
} from "./traffic-math.ts";
import { crossingPhase, pedestrianClearance } from "./crossing-signals.ts";

const signals = CROSSWALKS.map((cross) => {
  const x = (cross.minX + cross.maxX) / 2;
  const z = (cross.minZ + cross.maxZ) / 2;
  const junction = INTERSECTIONS.find((p) => Math.hypot(x - p.x, z - p.z) < JUNCTION_RADIUS);
  return { cross, junction };
});

/** Free travel from the bumper. Give pedestrians on a zebra extra room to cross either lane. */
export function pedestrianStopGap(pose: VehiclePose, p: TrafficPoint) {
  if (!atTrafficHeight(p)) return Infinity;
  const { along, side } = relativeToVehicle(p, pose);
  if (along <= 0 || Math.abs(side) >= 3.3) return Infinity;
  const crossing = CROSSWALKS.some(
    (c) => p.x > c.minX - 0.6 && p.x < c.maxX + 0.6 && p.z > c.minZ - 1 && p.z < c.maxZ + 1,
  );
  if (!crossing && Math.abs(side) >= Math.max(1.5, vehicleHalfWidth(pose) + 0.55)) return Infinity;
  return Math.max(0, along - vehicleHalfLength(pose) - (crossing ? 4 : 2));
}

/** Distance along the vehicle's heading until its bumper is 0.8 m before a zebra. */
export function crossingStopGap(pose: VehiclePose, nowMs?: number, braking = 1.8) {
  let nearest = Infinity;
  for (const { cross, junction } of signals) {
    const alongX = cross.maxX - cross.minX < cross.maxZ - cross.minZ;
    const signal = nowMs === undefined ? "red" : crossingPhase(nowMs, alongX ? "x" : "z").vehicle;
    if (signal === "green") continue;
    const forward = alongX ? pose.dx : pose.dz;
    if (Math.abs(forward) < Math.SQRT1_2) continue;

    const near = alongX ? cross.minX : cross.minZ;
    const far = alongX ? cross.maxX : cross.maxZ;
    const edge = forward > 0 ? near : far;
    const center = alongX ? pose.x : pose.z;
    const extent = projectedExtent(pose, alongX ? 1 : 0, alongX ? 0 : 1);
    const gap = ((edge - center) * Math.sign(forward) - extent - 0.8) / Math.abs(forward);
    // A vehicle already beyond the stop line clears the crossing. Allow rounding at rest.
    if (gap < -0.001 || gap >= nearest) continue;
    // Once inside, clear the exit instead of stopping for the next approach's
    // red light. Keep both sides of the zebra protected during pedestrian time.
    if (
      junction &&
      nowMs !== undefined &&
      !pedestrianClearance(nowMs) &&
      (edge - (alongX ? junction.x : junction.z)) * forward > 0 &&
      Math.hypot(pose.x - junction.x, pose.z - junction.z) < JUNCTION_RADIUS
    )
      continue;
    // A bumper already too close to brake safely on amber clears the crossing.
    if (signal === "amber" && gap < pose.speed ** 2 / (2 * braking)) continue;
    const lateral = alongX ? pose.z + pose.dz * gap : pose.x + pose.dx * gap;
    if (
      lateral < (alongX ? cross.minZ : cross.minX) ||
      lateral > (alongX ? cross.maxZ : cross.maxX)
    )
      continue;
    nearest = Math.max(0, gap);
  }
  return nearest;
}
