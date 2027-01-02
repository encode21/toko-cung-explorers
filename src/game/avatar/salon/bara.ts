import { MathUtils } from "three";
import type { Detail, Groom, Point } from "./groom.ts";

// Apply the same amber gradient to the nape and the tips tucked beneath it.
export const baraNape = {
  base: "#504441",
  color: "#8c4928",
  blend: (y: number) => MathUtils.smoothstep(-y, 0.039, 0.229),
};

// Half-widths, growth guides and free ends in millimetres in Head space.
// Preserve the swept sides even when the face is too small for extra fringe.
type Guide = [width: number, ...curve: Point[]];
const fringe: Guide[] = [
  [81, [72, 518, 142], [79, 431, 269], [64, 274, 364], [3, 135, 368], [-104, 29, 343]],
  [77, [-267, 438, 104], [-366, 316, 146], [-405, 121, 136], [-382, -83, 146], [-311, -201, 161]],
  [68, [194, 459, 182], [292, 337, 232], [335, 155, 227], [325, 27, 221], [269, -73, 193]],
];
const sides: Guide[] = [
  [83, [-163, 499, 18], [-297, 409, 86], [-411, 282, 84], [-491, 227, 34], [-562, 229, -17]],
  [72, [176, 524, 67], [348, 412, 106], [429, 311, 74], [521, 279, -12]],
  [68, [-310, 347, -166], [-394, 223, -127], [-458, 109, -101], [-540, 71, -87]],
  [71, [316, 315, -192], [407, 189, -154], [465, 119, -121], [547, 101, -99]],
];
const layers: Guide[] = [
  [73, [43, 524, 151], [-80, 441, 265], [-172, 354, 333], [-270, 284, 293], [-371, 299, 205]],
  [72, [-47, 454, 279], [-131, 351, 354], [-213, 218, 352], [-249, 119, 307], [-234, 37, 292]],
  [53, [-99, 513, 68], [-231, 485, 66], [-340, 435, 38], [-431, 439, -33]],
  [52, [354, 302, 112], [409, 164, 136], [448, 55, 98], [430, 6, 53]],
  [
    78,
    [-159, 338, -324],
    [-235, 122, -332],
    [-253, -12, -312],
    [-191, -152, -277],
    [-111, -224, -175],
  ],
  [86, [216, 305, -294], [284, 113, -317], [271, -63, -284], [198, -147, -259], [121, -192, -215]],
  [115, [-55, 337, -340], [-88, 155, -407], [-66, -43, -403], [-40, -151, -323], [10, -246, -192]],
];

const guides: Guide[][] = [[...fringe, ...sides, ...layers], [...fringe, ...sides], sides];

export function reserveBaraTips(lod: Detail) {
  return guides[lod]!.length * [132, 60, 30][lod]!;
}

export function baraTips(g: Groom) {
  if (g.hat) return;
  for (const [width, ...curve] of guides[g.lod]!) {
    const [x, , z] = curve[0]!;
    const path = curve.map(([x, y, z]): Point => [x / 1000, y / 1000, z / 1000]);
    g.lock(path, width / 1000, {
      extrude: true,
      out: [x * 0.18, 0, z < 0 ? -240 : 240],
      steps: g.lod === 2 ? 7 : 11,
      depth: 0.47,
      widths: [0.225, 0.57, 0.94, 0.88, 0.59, 0.255, 0.012],
      twist: Math.sign(x) * 0.42,
      pigment: baraNape,
    });
  }
}
