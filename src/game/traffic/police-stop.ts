import type { VehicleDefinition } from "../vehicles/definitions.ts";

/** Milliseconds after the driver has stopped. The car is held from `hold` until `leave`. */
export const STOP = { walk: 800, hold: 3000, talk: 5800, fine: 8300, leave: 11000, end: 15000 };
export const heldAt = (stoppedAt: number | undefined, now: number) =>
  !!stoppedAt && now - stoppedAt >= STOP.hold && now - stoppedAt < STOP.leave;

type Place = { x: number; z: number; yaw: number };
export type OfficerSpot = Place & { moving: boolean; talking: boolean };
type Car = Pick<VehicleDefinition, "seats" | "collision">;

const world = (p: Place, x: number, z: number) => ({
  x: p.x + x * Math.cos(p.yaw) + z * Math.sin(p.yaw),
  z: p.z - x * Math.sin(p.yaw) + z * Math.cos(p.yaw),
});
const lane = (car: Car) => (Math.sign(car.seats[0]!.door[0]) || 1) * (car.collision.half[0] + 0.65);

/** Standing at the driver's window, facing the driver. */
export function besideDoor(p: Place, car: Car): Place {
  const side = lane(car);
  return {
    ...world(p, side, car.seats[0]!.cushion[2]),
    yaw: p.yaw - (Math.sign(side) * Math.PI) / 2,
  };
}

/** Out of the patrol car, round the corner of the stopped car to its driver, and back again. */
export function officerWalk(
  age: number,
  patrol: Place,
  patrolCar: Car,
  ride: Place,
  rideCar: Car,
): OfficerSpot | null {
  if (age < STOP.walk || age >= STOP.end) return null;
  const from = besideDoor(patrol, patrolCar);
  const window = besideDoor(ride, rideCar);
  if (age >= STOP.talk && age < STOP.leave) return { ...window, moving: false, talking: true };
  const along = (from.x - ride.x) * Math.sin(ride.yaw) + (from.z - ride.z) * Math.cos(ride.yaw);
  const corner = world(
    ride,
    lane(rideCar),
    (along < 0 ? -1 : 1) * (rideCar.collision.half[2] + 0.6),
  );
  const back = age >= STOP.leave;
  const path = back ? [window, corner, from] : [from, corner, window];
  const t = back
    ? (age - STOP.leave) / (STOP.end - STOP.leave)
    : (age - STOP.walk) / (STOP.talk - STOP.walk);
  const first = Math.hypot(path[1]!.x - path[0]!.x, path[1]!.z - path[0]!.z);
  const second = Math.hypot(path[2]!.x - path[1]!.x, path[2]!.z - path[1]!.z);
  const walked = t * (first + second);
  const [a, b, u] =
    walked < first
      ? [path[0]!, path[1]!, walked / first]
      : [path[1]!, path[2]!, (walked - first) / (second || 1)];
  return {
    x: a.x + (b.x - a.x) * u,
    z: a.z + (b.z - a.z) * u,
    yaw: Math.atan2(b.x - a.x, b.z - a.z),
    moving: true,
    talking: false,
  };
}
