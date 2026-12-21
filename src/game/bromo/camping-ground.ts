import { atPost, nearRoad, routes, solids, terrain } from "./model";
import { fires, parked, tents, trackStalls } from "./places";
import { spot, stops, type StopName } from "./track";

// Keep the whole 5.5 m radius clear, including the fire when the tent is rotated.
const avoid = [
  ...fires,
  ...parked,
  ...tents,
  ...trackStalls,
  ...Object.keys(stops).map((key) => {
    const [x, z] = spot(key as StopName, 0, 13);
    return { x, z };
  }),
];

export function campGroundError(x: number, z: number) {
  if (
    x < -9840 ||
    x > -960 ||
    z < -9840 ||
    z > -460 ||
    (x > -6480 && x < -4360 && z > -6400 && Math.hypot(x + 5420, z + 5460) < 1066)
  )
    return "Cari tempat aman di Bromo.";
  const y = terrain(x, z);
  for (const [dx, dz] of samples) {
    if (Math.abs(terrain(x + dx, z + dz) - y) > 0.38) return "Cari tanah yang lebih datar.";
  }
  if (
    nearRoad(x, z, 14) ||
    (x < -7400 && nearRoad(x, z, 29)) ||
    (z < -7500 &&
      z > -8100 &&
      x > -4250 &&
      x < -3600 &&
      routes.cemoro.some(([a, b]) => b < -7600 && (x - a) ** 2 + (z - b) ** 2 < 74 ** 2)) ||
    (x < -4800 &&
      x > -5500 &&
      z < -5600 &&
      z > -6600 &&
      routes.walk.some(([a, b]) => (x - a) ** 2 + (z - b) ** 2 < 100))
  )
    return "Jauhkan kemah dari jalan dan jalur kuda.";
  if (
    atPost(x, z) ||
    (x + 4930) ** 2 + (z + 6410) ** 2 < 80 ** 2 ||
    (x + 5610) ** 2 + (z + 9650) ** 2 < 48 ** 2 ||
    solids.some(([a, b, w, d]) => Math.abs(x - a) < w + 6 && Math.abs(z - b) < d + 6) ||
    avoid.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < 100)
  )
    return "Terlalu dekat bangunan, parkiran atau kemah.";
  return "";
}
const samples = [
  [-5, 0],
  [5, 0],
  [0, -5],
  [0, 5],
  [-4, -4],
  [-4, 4],
  [4, -4],
  [4, 4],
] as const;
