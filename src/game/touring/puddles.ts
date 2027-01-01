import type { Puddle } from "../weather/Puddles";
import { roadWater, type Section } from "../weather/road-water.ts";
import { bend } from "./curve.ts";
import { halfRoad, nearJunction, segments } from "./model.ts";

/**
 * Water on the touring asphalt. It stays wet for as long as the pools stand (15 minutes), while the
 * city dries within a few.
 */
export const roadWet = { value: 0 };
const STEPS = 6;

/** Rain standing in the ruts and along the edge line. Steep stretches drain and keep less. */
export function touringPuddles(): Puddle[] {
  const strips: Puddle[] = [];
  let along = 0;
  for (let k = 0; k < segments.length; k += 3) {
    const group = segments.slice(k, k + 3).filter((s) => s.route === segments[k]!.route);
    // Small numbers keep the noise equal on the graphics card and in the tyre contact.
    along %= 512;
    const sections: Section[] = [];
    for (const s of group) {
      for (let n = sections.length ? 1 : 0; n <= STEPS; n++) {
        const { x, y, z, nx, nz } = bend(s.route, s.i, n / STEPS);
        sections.push({ x, y: y + 0.026, z, nx, nz, along: along + (s.len * n) / STEPS });
      }
      along += s.len;
    }
    k -= 3 - group.length;
    if (group.some(({ a: [x, , z] }) => z < 900 || nearJunction(x, z, 36))) continue;
    const grade =
      Math.abs(group.at(-1)!.b[1] - group[0]!.a[1]) / group.reduce((sum, s) => sum + s.len, 0);
    const hold = 1 - 0.11 * Math.min(1, Math.max(0, (grade - 0.015) / 0.06));
    strips.push(roadWater(sections, halfRoad - 0.05, 5.2, { hold }));
  }
  return strips;
}
