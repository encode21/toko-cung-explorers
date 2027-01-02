import { MathUtils } from "three";
import type { Detail, Point } from "./groom.ts";
import { scalpPoint } from "./plume.ts";

const { sin, cos, abs, atan2 } = Math;
const { smoothstep, lerp } = MathUtils;

// Length of the clipper transition from the local outline, then density
// retained above the ear. Long fringes and loose lengths never get a fade.
const clip: Record<string, [number, number]> = {
  "silver-crop": [0.203, 0.16],
  "teal-top-knot": [0.187, 0.21],
  "chestnut-curtains": [0.134, 0.43],
  "champagne-quiff": [0.142, 0.41],
  ivy: [0.246, 0.12],
  smart: [0.193, 0.28],
  crop: [0.227, 0.23],
  wet: [0.139, 0.44],
  silver: [0.198, 0.36],
  cornrows: [0.247, 0.1],
  dandy: [0.117, 0.53],
  neat: [0.146, 0.48],
  chestnut: [0.148, 0.53],
  bowl: [0.112, 0.57],
};
type Strand = { a: number; hem: number; front: number; tail: number; wrap: number };
export function growth(id: string, lod: Detail, tied: boolean) {
  const crop = clip[id];
  const braid = id === "cornrows";
  const short = !!crop;
  const margin = [0.006, 0.012, 0.024][lod]!;
  // Narrow the return in front of each helix and curl the short hair
  // behind it. Do not shrink loose cheek locks into the skull.
  function edge(s: Strand) {
    const side = smoothstep(abs(s.a), 0.78, 1.26);
    const temple = side * (1 - smoothstep(abs(s.a), 1.69, 2.24));
    const contact = (1 - s.tail) * smoothstep(s.hem, -0.124, -0.031);
    const nape = side * (1 - s.tail) * (1 - s.wrap);
    return Math.max(temple * contact, nape * (short ? 1 : 0.59));
  }
  function density(s: Strand, y: number, t: number) {
    const lift = y - s.hem;
    const band = edge(s);
    const wave = 0.009 * sin(7 * s.a + 1.1) + 0.004 * cos(17 * s.a + 0.7);
    if (braid) {
      const stubble = 0.34 + 0.42 * smoothstep(lift + wave, 0.009, 0.231);
      return lerp(stubble, 0.82, smoothstep(y, 0.175, 0.386)) * (1 - 0.68 * smoothstep(t, 0.87, 1));
    }
    const stop = (crop?.[0] ?? 0.077) * (0.89 + 0.14 * sin(s.a * 2 + 0.31));
    const fade = 1 - (1 - (crop?.[1] ?? 0.46)) * band * (1 - smoothstep(lift + wave, 0.004, stop));
    const brow = s.front * smoothstep(s.hem, 0.142, 0.246) * (1 - s.tail);
    const soft = Math.max(brow, tied ? band : 0.61 * band);
    return fade * (1 - soft * 0.66 * smoothstep(t, 0.79 + 0.016 * sin(13 * s.a), 0.957));
  }
  function fit(s: Strand, x: number, y: number, z: number, lip: number, v: number): Point {
    const az = atan2(x, z + 0.016);
    const band = edge(s);
    const brow = s.front * smoothstep(s.hem, 0.151, 0.247) * (1 - s.tail);
    const rise = y - s.hem;
    const close = band * (1 - smoothstep(rise, 0.018, short ? 0.293 : 0.192));
    const strength = Math.max(
      close * (short ? 0.98 : 0.84),
      brow * (1 - smoothstep(rise, 0.01, 0.104)) * 0.7,
    );
    const follow = strength * (1 - smoothstep(lip, 0.51, 0.987)) * smoothstep(v, 0.44, 0.81);
    if (follow === 0) return [x, y, z];
    const curve = 0.062 * sin(s.a) * sin(Math.PI * v) * band;
    const gap =
      margin +
      (short ? 0.023 : 0.033) * smoothstep(rise, 0, 0.18) +
      0.003 * sin(s.a * 9 + v * 3) -
      0.015 * smoothstep(lip, 0.36, 0.91);
    const p = scalpPoint(y, az + curve, gap);
    return [lerp(x, p[0], follow), y, lerp(z, p[2], follow)];
  }
  return { fit, density };
}
