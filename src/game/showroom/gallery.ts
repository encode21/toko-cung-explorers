import { SHOWROOM_ROOM, type MotorFloor } from "./layout.ts";

export const STAND_HEIGHT = 0.32;
export const SALES_DESK = { x: -8.25, z: SHOWROOM_ROOM.halfDepth - 2.85 };
const DISPLAY_WALL = SHOWROOM_ROOM.halfWidth - 5.68;

// Central turntables and pairs of inward-facing bays along the side walls.
// The entry row faces down the aisle so the catalog camera stays inside the gallery.
function wing(side: -1 | 1, row: number) {
  return {
    x: side * DISPLAY_WALL,
    z: -11.35 + row * 7.8,
    yaw: -side * (row === 3 ? Math.PI - 1.1 : 1.1),
    cameraAngle: side * 0.38,
    width: 8.1,
    depth: 6.25,
  };
}

// Upstairs, all three central turntables look out over the atrium.
export const MOTOR_ROUNDS = {
  1: {
    left: { x: -5.15, z: 2.25, yaw: 0.73, cameraAngle: 0.42, radius: 3.6 },
    right: { x: 5.15, z: 2.25, yaw: -0.73, cameraAngle: -0.42, radius: 3.6 },
    rear: { x: 0, z: -10.6, yaw: 0.36, cameraAngle: 0.46, radius: 3.76 },
  },
  2: {
    left: { x: -7.72, z: -9.05, yaw: 0.28, cameraAngle: 0.32, radius: 3.2 },
    right: { x: 7.72, z: -9.05, yaw: -0.28, cameraAngle: -0.32, radius: 3.2 },
    rear: { x: 0, z: -9.52, yaw: 0.12, cameraAngle: 0.36, radius: 3.25 },
  },
};
export function rotatingStand(floor: MotorFloor, stand: string) {
  return Object.hasOwn(MOTOR_ROUNDS[floor], stand) && (floor === 2 || stand !== "rear");
}

// A zone describes the location, independently of the vehicle's handling class.
export function motorZone(floor: MotorFloor, stand: string) {
  if (floor !== 2) return;
  if (Object.hasOwn(MOTOR_ROUNDS[2], stand)) return "Hypercar";
  if (!Object.hasOwn(MOTOR_BAYS, stand)) return;
  return stand.startsWith("A") ? "Sport modern" : "JDM klasik";
}

export const MOTOR_BAYS = {
  A1: wing(-1, 3),
  A2: wing(-1, 2),
  A3: wing(-1, 1),
  A4: wing(-1, 0),
  B1: wing(1, 3),
  B2: wing(1, 2),
  B3: wing(1, 1),
  B4: wing(1, 0),
};
export const BIKE_STANDS = {
  scooters: { x: -8.8, z: -10.6, width: 5.6, depth: 4.35 },
  bikes: { x: 8.8, z: -10.6, width: 5.6, depth: 4.35 },
};

export function carSpot(
  floor: MotorFloor,
  stand: keyof (typeof MOTOR_ROUNDS)[1] | keyof typeof MOTOR_BAYS,
) {
  const carStands = { ...MOTOR_ROUNDS[floor], ...MOTOR_BAYS };
  return { floor, stand, ...carStands[stand] };
}

export function bikeSpot(index: number) {
  const key = index < 2 ? "scooters" : "bikes";
  const stand = BIKE_STANDS[key];
  const side = Math.sign(stand.x);
  return {
    floor: 1 as const,
    stand: key,
    x: stand.x + (index % 2 ? 1.22 : -1.22),
    z: stand.z,
    yaw: -side * 0.4,
    cameraAngle: -side * 0.46,
  };
}
