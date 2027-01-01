import { CircleGeometry } from "three";
import type { Puddle } from "../weather/Puddles";
import { elevation } from "./model";

/** Flat hollows beside the sand road at Savana, Kemah, Pasir Berbisik and Lautan Pasir. */
const hollows = [
  [-5091.3, -1417.3],
  [-5103.3, -1436.8],
  [-3592.9, -2315.9],
  [-3612.4, -2308.4],
  [-3812.2, -4994.5],
  [-3833.2, -5000.5],
  [-3956.6, -6769.6],
  [-3941.6, -6775.6],
] as const;
const RADIUS = 5;

/** Fill each hollow until most of it is under water. The ground draws the shoreline. */
export function bromoPuddles(): Puddle[] {
  const geometry = new CircleGeometry(RADIUS, 40).rotateX(-Math.PI / 2);
  return hollows.map(([x, z]) => {
    const heights: number[] = [];
    for (let r = 0; r <= 4; r++)
      for (let k = 0; k < 16; k++) {
        const a = (k * Math.PI) / 8;
        heights.push(elevation(x + r * Math.cos(a), z + r * Math.sin(a)));
      }
    heights.sort((a, b) => a - b);
    return {
      geometry,
      kind: "round",
      position: [x, heights[60]! + 0.015, z],
      wet: (a, b, level) => level > 0.3 && Math.hypot(a - x, b - z) < 3.2 * level,
    };
  });
}
