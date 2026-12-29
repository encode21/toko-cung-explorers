import { HI, hiDistance } from "../world/bundaran-hi.ts";
import { onSurface, surfaceContours } from "../world/road-geometry.ts";
import { JAKARTA_GROUND_ROADS } from "../world/jakarta.ts";
import {
  type Point,
  INTERSECTIONS,
  contains,
  ROADS,
  DRIVEWAYS,
  PARKING,
} from "../world/outdoor-layout.ts";
import {
  atTrafficHeight,
  type TrafficPoint,
  relativeToVehicle,
  vehicleOverlaps,
  vehiclesOverlap,
  type VehiclePose,
} from "./traffic-math.ts";
const drivable = surfaceContours([...ROADS, ...DRIVEWAYS, ...PARKING]);
/** Test the whole car/van footprint, not just its center. */
export function validRoadPose(p: VehiclePose, spawn = false) {
  if (spawn && INTERSECTIONS.some((n) => Math.hypot(n.x - p.x, n.z - p.z) < 8)) return false;
  for (const along of [-2.2, 2.2])
    for (const side of [-1, 1]) {
      const corner = { x: p.x + p.dx * along - p.dz * side, z: p.z + p.dz * along + p.dx * side };
      const radius = hiDistance(corner.x, corner.z);
      if (radius < HI.island) return false;
      if (
        radius > HI.outer &&
        !onSurface(corner, drivable) &&
        !JAKARTA_GROUND_ROADS.some((r) => contains(r.bounds, corner))
      )
        return false;
    }
  return true;
}
export function clearanceAt(
  p: VehiclePose,
  vehicles: Iterable<VehiclePose>,
  actors: Iterable<TrafficPoint>,
) {
  for (const other of vehicles)
    if (Math.hypot(other.x - p.x, other.z - p.z) < 6 || vehiclesOverlap(p, other, 1)) return false;
  for (const actor of actors) {
    if (!atTrafficHeight(actor)) continue;
    const local = relativeToVehicle(actor, p);
    if ((Math.abs(local.along) < 3.5 && Math.abs(local.side) < 2) || vehicleOverlaps(actor, p, 1))
      return false;
  }
  return true;
}
/** Don't inject more traffic at the back of a stationary lane. */
export function queuedLane(p: VehiclePose, vehicles: Iterable<VehiclePose>) {
  let waiting = 0;
  for (const other of vehicles) {
    if (Math.abs(other.speed) > 0.5 || p.dx * other.dx + p.dz * other.dz < 0.8) continue;
    const { along, side } = relativeToVehicle(other, p);
    if (along > 0 && along < 55 && Math.abs(side) < 1.6 && ++waiting >= 3) return true;
  }
  return false;
}
export interface ProgressWatch {
  x: number;
  z: number;
  seconds: number;
}
/** Queuing for pedestrians and intentional loading are not mechanical stalls. */
export function stalled(watch: ProgressWatch, actual: Point, shouldMove: boolean, dt: number) {
  if (!shouldMove || Math.hypot(actual.x - watch.x, actual.z - watch.z) > 0.15) {
    watch.x = actual.x;
    watch.z = actual.z;
    watch.seconds = 0;
  } else watch.seconds += Math.min(dt, 0.25);
  return watch.seconds >= 4;
}
