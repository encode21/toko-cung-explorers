import { Object3D, Vector3 } from "three";
import type { BenchSpot } from "../world/street-props";
import { floatHull, lakeScale } from "../swimming/wave-contact.ts";
import { LAKE_Y, launchAt, LAUNCHES } from "./patenggang.ts";
import { pierLength, pierRows, pierX, pierY } from "./piers.ts";

export const LAUNCH = { length: 9.8, width: 2.4 };
// Free places on the thwarts of GEO-Kapal*. The crew uses the other seats.
const places = [
  [-0.42, 0.1],
  [0.42, 1.4],
  [-0.42, -1.2],
  [0.42, -1.2],
  [-0.42, 2.7],
  [0.42, 2.7],
] as const;

/** Benches that sail. placeLaunchSeats moves the same position arrays every frame. */
export const LAUNCH_SEATS: BenchSpot[] = Array.from({ length: LAUNCHES }, (_, boat) =>
  places.map((_, i): BenchSpot => ({
    id: `launch-${boat}-${i}`,
    benchId: `launch-${boat}`,
    label: "Perahu keliling situ",
    position: [0, LAKE_Y, 0],
    yaw: 0,
    seatHeight: 0.79,
    radius: 4.6,
    standPosition: [pierX + pierLength - 1.2, pierY, pierRows[1]],
  })),
).flat();
export const isLaunchSeat = (id?: string | null) => !!id?.startsWith("launch-");

const hull = new Object3D();
hull.rotation.order = "YXZ";
const point = new Vector3();
/** Hull pose at server time. Hull, passengers and network peers all share this. */
export function launchPose(boat: number, seconds: number, tide: number) {
  const { x, z, yaw } = launchAt(seconds, boat);
  floatHull(hull, x, z, yaw, tide, LAUNCH.length, LAUNCH.width, lakeScale);
  hull.position.set(x, LAKE_Y + 0.04 + hull.position.y, z);
  hull.rotation.y = yaw;
  hull.updateMatrix();
  return hull;
}

export function placeLaunchSeats(seconds: number, tide: number) {
  for (let boat = 0; boat < LAUNCHES; boat++) {
    const { matrix, rotation } = launchPose(boat, seconds, tide);
    places.forEach(([x, z], i) => {
      const seat = LAUNCH_SEATS[boat * places.length + i]!;
      point.set(x, 0, z).applyMatrix4(matrix).toArray(seat.position);
      seat.yaw = rotation.y;
    });
  }
}
