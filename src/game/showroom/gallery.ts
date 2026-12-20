import { SHOWROOM_ROOM } from "./layout.ts";

export const STAND_HEIGHT = 0.32;
export const SALES_DESK = { x: -8.25, z: SHOWROOM_ROOM.halfDepth - 2.85 };
const DISPLAY_WALL = SHOWROOM_ROOM.halfWidth - 6.25;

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

export const MOTOR_STANDS = {
  mclaren: { x: -5.65, z: 2.25, yaw: 0.73, cameraAngle: 0.42, radius: 3.94 },
  raptor: { x: 5.65, z: 2.25, yaw: -0.73, cameraAngle: -0.42, radius: 3.94 },
  gtr: { x: 0, z: -10.6, yaw: 0.36, cameraAngle: 0.46, radius: 3.76 },
  bmw: wing(-1, 3),
  supra: wing(1, 3),
  taycan: { x: -8.65, z: -5.05, yaw: 1.46, cameraAngle: 0.43, width: 6.5, depth: 3.9 },
  mini: { x: 8.65, z: -5.05, yaw: -1.46, cameraAngle: -0.43, width: 6.5, depth: 3.9 },
  nsx: { x: -8.65, z: 9.88, yaw: 1.29, cameraAngle: 0.42, width: 6.7, depth: 4.18 },
  rx7: { x: 5.75, z: 10.24, yaw: -1.1, cameraAngle: -0.42, width: 7, depth: 5 },
  city: wing(-1, 2),
  civic: wing(-1, 1),
  family: wing(-1, 0),
  hatchback: wing(1, 2),
  imperial: wing(1, 1),
  luxury: wing(1, 0),
  scooters: { x: -8.8, z: -10.6, width: 5.6, depth: 4.35 },
  bikes: { x: 8.8, z: -10.6, width: 5.6, depth: 4.35 },
};

export function bikeSpot(index: number) {
  const stand = index < 2 ? MOTOR_STANDS.scooters : MOTOR_STANDS.bikes;
  const side = Math.sign(stand.x);
  return {
    x: stand.x + (index % 2 ? 1.22 : -1.22),
    z: stand.z,
    yaw: -side * 0.4,
    cameraAngle: -side * 0.46,
  };
}
