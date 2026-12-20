import { VEHICLE_DEFINITIONS } from "../vehicles/definitions.ts";
import { vehicleDoorPath, type ApproachPoint } from "../vehicles/boarding-path.ts";
import type { GarageSlot, GarageVehicle } from "./collection";

export type Parked = GarageVehicle & { x: number; bay: number };
export const ROW_Z = -4;
export const EXIT_RING: [number, number, number] = [0, 0, 10.3];
export const BOARD_MS = 1800;
export function initialPose() {
  return {
    x: 0,
    z: 5,
    yaw: Math.PI,
    walking: false,
    index: -1,
    board: 0,
    carX: 0,
    carZ: ROW_Z,
    carYaw: 0,
    distance: 0,
    steering: 0,
  };
}
export type CastPose = ReturnType<typeof initialPose>;
export const capacityFor = (level: number) => (level < 3 ? 0 : Math.min(6, (level - 2) * 2));
export const halfWidth = (capacity: number) => capacity * 2.3 + 2.4;

// The stencils, edit targets and vehicles count from left to right facing the workshop wall.
const BAY_SPACING = 4.6;
export const bayCenter = (bay: number, capacity: number) =>
  (bay - (capacity - 1) / 2) * BAY_SPACING;

export function parkingBayAt(capacity: number, x: number, z: number) {
  const bay = Math.round(x / BAY_SPACING + (capacity - 1) / 2);
  if (bay < 0 || bay >= capacity || z < -7.99 || z > 1.35) return -1;
  return Math.abs(x - bayCenter(bay, capacity)) <= 1.9 ? bay : -1;
}

// The cast is dense even if some numbered bays are empty.
export function parkRow(slots: GarageSlot[], capacity: number): Parked[] {
  return slots
    .slice(0, capacity)
    .flatMap((car, bay) => (car ? [{ ...car, bay, x: bayCenter(bay, capacity) }] : []));
}

function body(car: Parked) {
  const [w, , d] = VEHICLE_DEFINITIONS[car.model].size;
  return { w: w / 2, d: d / 2 };
}

export function nearestDisplay(cars: Parked[], x: number, z: number) {
  let best = 1.85,
    index = -1;
  cars.forEach((car, i) => {
    const { w, d } = body(car);
    const dx = Math.abs(x - car.x),
      dz = Math.abs(z - ROW_Z);
    const distance = Math.hypot(Math.max(0, dx - w), Math.max(0, dz - d)) + 0.05 * dx;
    if (distance < best) {
      best = distance;
      index = i;
    }
  });
  return index;
}

export function canWalk(cars: Parked[], capacity: number, x: number, z: number) {
  if (Math.abs(x) > halfWidth(capacity) - 1.74 || z < -7.99 || z > 11.24) return false;
  return cars.every((car) => {
    const { w, d } = body(car);
    return Math.abs(x - car.x) > w + 0.32 || Math.abs(z - ROW_Z) > d + 0.32;
  });
}

// Along the short walk to the door check the entire segment, including other parked bodies.
export function approachCar(cars: Parked[], capacity: number, from: ApproachPoint, index: number) {
  const car = cars[index]!;
  const { seats, size } = VEHICLE_DEFINITIONS[car.model];
  const [dx, , dz] = seats[0]!.door;
  const door: ApproachPoint = [car.x + dx, 0, ROW_Z + dz];
  return vehicleDoorPath(
    from,
    door,
    { x: car.x, y: 0, z: ROW_Z, speed: 0, yaw: 0 },
    [size[0] / 2, size[1] / 2, size[2] / 2],
    (a, b) => {
      const steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.1));
      for (let j = 1; j <= steps; j++) {
        if (
          !canWalk(
            cars,
            capacity,
            a[0] + ((b[0] - a[0]) * j) / steps,
            a[2] + ((b[2] - a[2]) * j) / steps,
          )
        )
          return false;
      }
      return true;
    },
  );
}

export function ease(t: number) {
  const u = Math.min(1, Math.max(0, t));
  return u * u * (3 - 2 * u);
}
// First clear the parked row, steer through the centre of the opening, then straighten out.
// Tangent heading follows the curve even for the two outermost spaces.
export function drivePose(startX: number, t: number) {
  const z = ROW_Z + 21 * t * t * (2 - t);
  const u = Math.max(0, Math.min(1, (z + 0.75) / 10.5));
  const dx = (-startX * 6 * u * (1 - u)) / 10.5;
  return {
    x: startX * (1 - ease(u)),
    z,
    yaw: Math.atan(dx),
    steering:
      u > 0 && u < 1
        ? Math.max(-1, Math.min(1, (-startX * (1 - 2 * u) * 0.19) / (1 + dx * dx)))
        : 0,
  };
}
