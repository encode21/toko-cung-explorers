import type { BenchSpot } from "../world/street-props";
import { stalls } from "./roadside/places.ts";
import { restAreas, malangX, malangZ } from "./model.ts";

export const lookoutBenches = [-9, -15, 9, 15].map((z) => ({ x: 23.53, z }));
export const malangParkBenches = [-1, 1].flatMap((side) => [
  { x: side * 12, y: 0, z: malangZ - 12 },
  { x: side * 28, y: 0, z: malangZ - 12 },
  { x: side * 12, y: 0.035, z: malangZ - 48 },
]);

export const TOURING_BENCHES: BenchSpot[] = [
  ...restAreas.slice(1, -1).flatMap(({ center: [x, y, z], id, yaw, label }) => {
    const c = Math.cos(yaw),
      s = Math.sin(yaw);
    return lookoutBenches.map(({ x: u, z: v }): BenchSpot => ({
      id: `bench-tour-${id}-${v}`,
      label,
      position: [x + u * c + v * s, y, z - u * s + v * c],
      yaw: yaw + Math.PI / 2,
      seatHeight: 0.57,
      radius: 1.5,
    }));
  }),
  // Porch benches face the tables against the house.
  ...stalls.flatMap(({ id, title, benches, yaw }) =>
    benches.map((position, i): BenchSpot => ({
      id: `bench-jalan-${id}-${i}`,
      label: title,
      position,
      yaw: yaw + Math.PI,
      seatHeight: 0.495,
      radius: 1.2,
    })),
  ),
  ...malangParkBenches.map(({ x, y, z }): BenchSpot => ({
    id: `bench-park-malang-${x}-${z - malangZ + 2180}`,
    label: "Alun-alun Malang",
    position: [x + malangX, 370 + y, z],
    yaw: 0,
    seatHeight: 0.489,
    radius: 1.5,
  })),
];
