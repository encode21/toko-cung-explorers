import { contains, PEDESTRIAN, type Point } from "../world/outdoor-layout.ts";

// Server allows 4 m to cover a slightly older position.
export const HANDOVER_RADIUS = 2.6;
/** Place the pickup marker just behind the cargo bed, even when parked sideways. */
export function tailgate(ride: {
  model: string;
  pose: Point & { yaw: number };
}): [number, number, number] {
  const { x, z, yaw } = ride.pose;
  const back =
    ride.model === "truck"
      ? 3.25
      : ride.model === "viar"
        ? 1.75
        : ride.model === "pickup"
          ? 2.35
          : 0;
  return back ? [x - Math.sin(yaw) * back, 0, z - Math.cos(yaw) * back] : [x, 0, z];
}

const westLane = PEDESTRIAN.find((zone) => zone.id === "back-lane-west-0")!;

/** The west row faces a pedestrian alley. Projecting its doors onto the nearest road
 * would send drivers to Jalan Kampung, behind two rows of buildings. */
export function deliveryApproach(door: Point): Point {
  return contains(westLane, door) ? { x: door.x, z: westLane.maxZ } : door;
}

export function parkedForDelivery(vehicle: Point, door: Point) {
  const entrance = deliveryApproach(door);
  return (
    Math.hypot(vehicle.x - door.x, vehicle.z - door.z) <= 30 ||
    (entrance !== door && Math.hypot(vehicle.x - entrance.x, vehicle.z - entrance.z) <= 12)
  );
}

/** Walk along the shopfronts to the alley mouth. The destination halo stays at the door. */
export function deliveryWalkLeg(
  [x, , z]: [number, number, number],
  door: [number, number, number],
): [number, number, number] {
  if (!contains(westLane, { x: door[0], z: door[2] }) || x <= westLane.maxX || z < westLane.minZ)
    return door;
  const sidewalk = westLane.maxZ - 1;
  if (x > -36) return [-36, 0, sidewalk];
  return [door[0], 0, sidewalk];
}
