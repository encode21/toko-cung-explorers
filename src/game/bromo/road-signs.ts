import type { DirectionSign } from "../world/road-signs";
import { routes } from "./model.ts";
import { atStop } from "./track.ts";

// Each side of the highway faces its own approaching traffic. Keep signs off the median lamps.
export const bromoSigns: DirectionSign[] = [
  { x: -8495.7, z: 3300, yaw: Math.PI, postX: -7.7, straight: ["Jakarta", "Cawang"] },
  { x: -8504.3, z: 3300, yaw: 0, postX: -7.7, straight: ["Malang", "GT Pakis"] },
  {
    x: -8501.2,
    z: 2252,
    yaw: -0.04,
    postX: -6.8,
    straight: ["Tumpang", "Ngadas", "Pos Jemplang", "Bromo"],
  },
  { x: -8510.7, z: -1737, yaw: -0.1, postX: -5.8, straight: ["Parkir", "Sewa Jip"] },
  // Cars fan out to the left on entry. Keep the support on the opposite side.
  { x: -8507.65, z: -1761, yaw: -0.14, postX: 8.4, straight: ["Pos", "Jemplang"] },
  { x: -8501.3, z: -1775, yaw: Math.PI - 0.14, postX: -5.3, straight: ["GT Pakis", "Jakarta"] },
];

// Preserve the right-hand verge posts and distance along the track to Penanjakan.
const road = [...routes.sand, ...routes.summit.slice(1)];
let remaining = 0;
for (let i = road.length - 2; i >= 8; i--) {
  const [x, z] = road[i]!,
    [a, b] = road[i + 1]!;
  remaining += Math.hypot(a - x, b - z);
  if (i % 60 !== 12 || atStop(x, z)) continue;
  bromoSigns.push({
    x,
    z,
    yaw: Math.atan2(a - x, b - z) + Math.PI,
    postX: 8.4,
    straight: ["Ke Puncak", `${(remaining / 1000).toFixed(1).replace(".", ",")} km`],
  });
}
