import { rect } from "./outdoor-layout.ts";
import { MOSQUE_SITE, MOSQUE_TERRACE } from "./civic-layout.ts";
export { MOSQUE_TERRACE };

export const MOSQUE = {
  ...MOSQUE_SITE,
  bounds: rect(MOSQUE_SITE.x, MOSQUE_SITE.z, MOSQUE_SITE.depth, MOSQUE_SITE.width),
  plinthTop: MOSQUE_TERRACE.top + 0.04,
};

// Local to the Blender model. The centre aisle is open from the sidewalk to the portico.
type Box = { p: [number, number, number]; s: [number, number, number] };
export const MOSQUE_COLLIDERS: Box[] = [
  { p: [0, -0.08, 0], s: [22, 0.24, 24] },
  { p: [0, 6.36, -3.1], s: [18.5, 12.64, 14.6] },
  { p: [0, 12.87, -3.1], s: [19.83, 0.36, 15.74] },
  { p: [0, 4.64, 6], s: [7.74, 0.58, 3.98] },
];
for (const side of [-1, 1]) {
  MOSQUE_COLLIDERS.push(
    { p: [side * 8.75, 4.16, 8.05], s: [3.49, 0.38, 7.86] },
    { p: [side * 3.17, 2.28, 7.05], s: [0.53, 4.56, 0.53] },
    { p: [side * 10.57, 0.3, 13.78], s: [6.25, 0.6, 1.5] },
  );
  for (const z of [5.3, 8.35, 11.4])
    for (const x of [7.47, 10.1])
      MOSQUE_COLLIDERS.push({ p: [side * x, 2.02, z], s: [0.41, 4.03, 0.41] });
}
