import { BUILDING_LOTS, contains, PEDESTRIAN, type Point } from "../world/outdoor-layout.ts";
import { visualDefinition } from "../vehicles/definitions.ts";
import { hasCabin, type RideVehicle } from "../vehicles/model.ts";

// Server allows 4 m to cover a slightly older position.
export const HANDOVER_RADIUS = 2.6;

/** Approach the gate along the pavement before turning in, clear of the low fence. */
export function recipientReturn([x, , z]: readonly [number, number, number]) {
  for (const lot of BUILDING_LOTS) {
    if (lot.kind !== "house" && lot.kind !== "ruko") continue;
    const nx = Math.sin(lot.rotation),
      nz = Math.cos(lot.rotation);
    const front = (x - lot.x) * nx + (z - lot.z) * nz - lot.depth / 2;
    const side = (x - lot.x) * nz - (z - lot.z) * nx;
    if (front < 1 || front > 4 || Math.abs(side) > lot.width / 2) continue;
    const house = lot.kind === "house";
    const across = (house ? lot.width * 0.24 : -lot.width / 8) - side;
    const inward = front - (house ? 0.55 : 0.75);
    return { dx: across * nz, dz: -across * nx, tx: -inward * nx, tz: -inward * nz, house };
  }
  // The open square has a stage instead of a front door.
  return { dx: 0, dz: 0, tx: 0, tz: 2.5, house: false };
}

const bedOffsets: Partial<Record<RideVehicle["model"], number>> = {
  truck: 3.25,
  viar: 1.75,
  pickup: 2.35,
};

/** Place the pickup marker just behind the bed or boot, even when parked sideways. */
export function tailgate(
  ride: Pick<RideVehicle, "model" | "tuning"> & { pose: Point & { yaw: number } },
): [number, number, number] {
  const { x, z, yaw } = ride.pose;
  if (ride.model !== "viar" && !hasCabin(ride.model)) return [x, 0, z];
  const back =
    bedOffsets[ride.model] ?? visualDefinition(ride.model, ride.tuning?.bodyKit).size[2] / 2 + 0.2;
  return [x - Math.sin(yaw) * back, 0, z - Math.cos(yaw) * back];
}

const westLane = PEDESTRIAN.find((zone) => zone.id === "back-lane-west-0")!;

/** The west row faces a pedestrian alley. Projecting its doors onto the nearest road
 * would send drivers to Jalan Kampung, behind two rows of buildings. */
export function deliveryApproach(door: Point): Point {
  return contains(westLane, door) ? { x: door.x, z: westLane.maxZ } : door;
}

/** Close enough to unload and walk. Generous, because drivers rarely stop exactly at the end of the route. */
export function parkedForDelivery(vehicle: Point, door: Point) {
  const entrance = deliveryApproach(door);
  return (
    Math.hypot(vehicle.x - door.x, vehicle.z - door.z) <= 60 ||
    (entrance !== door && Math.hypot(vehicle.x - entrance.x, vehicle.z - entrance.z) <= 40)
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
