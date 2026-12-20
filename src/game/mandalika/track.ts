import { CatmullRomCurve3, Vector3 } from "three";
import layout from "./layout.json" with { type: "json" };

export const coastline = layout.coast;
function route(points: number[][], closed: boolean, steps: number) {
  const curve = new CatmullRomCurve3(
    points.map(([x, z]) => new Vector3(x, 0, z)),
    closed,
  );
  curve.arcLengthDivisions = steps * 3;
  return curve.getSpacedPoints(steps);
}
// Preserve the surveyed straight between the two widely spaced pit lane nodes.
const straight = Array.from({ length: 13 }, (_, i) => [-300 + i * 50, 0]);
export const circuit = route([layout.track[0]!, ...straight, ...layout.track.slice(2)], true, 1075);
/** Server progress is measured in segments starting at the chequered line. Aim just before it rounds up to the next gate. */
export function rejoinPoint(position: number) {
  const { x, z } = circuit[(111 + Math.floor(position)) % (circuit.length - 1)]!;
  return { x, z, name: "Kembali ke sini", color: "#995107" };
}
export const access = route(layout.access, false, 54);
