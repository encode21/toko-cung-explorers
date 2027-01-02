import { MathUtils } from "three";
import type { Groom, Point } from "./groom.ts";

// Shared by the crown and locks. Scale the honey shadows with the player's dye.
export const suryaNape = {
  base: "#d4b494",
  color: "#ab734b",
  blend: (y: number) => MathUtils.smoothstep(-y, -0.08, 0.425),
};

// Each guide starts on the same crown and tapers from the part to a single tip.
// The long sections start behind the ears so the brim can still tuck the sides.
type Guide = [halfWidth: number, ...points: Point[]];
const neckline: Guide[] = [
  [
    82,
    [-302, 105, -259],
    [-311, -34, -226],
    [-285, -186, -174],
    [-268, -305, -87],
    [-339, -397, 17],
  ],
  [79, [293, 129, -278], [308, -56, -241], [297, -171, -183], [273, -298, -91], [343, -383, -11]],
];
const silhouette: Guide[] = [
  [39, [-128, 491, 151], [-92, 570, 129], [-28, 624, 114], [-6, 671, 102], [-5, 737, 89]],
  [87, [-219, 423, 173], [-355, 356, 198], [-451, 276, 109], [-531, 231, 33], [-612, 249, -120]],
  [92, [151, 443, 180], [321, 371, 160], [417, 291, 103], [508, 243, -12], [594, 261, -157]],
];
const sweep: Guide[] = [
  [80, [-98, 503, 185], [-69, 452, 317], [-45, 304, 406], [1, 135, 411], [86, 4, 368]],
  [74, [-361, 273, 7], [-453, 166, -51], [-513, 62, -158], [-598, 76, -292]],
  [77, [347, 308, -7], [448, 184, -19], [507, 83, -133], [586, 79, -292]],
];
const layers: Guide[] = [
  [65, [-129, 509, 146], [26, 586, 85], [141, 573, 39], [254, 629, -24]],
  [66, [-191, 401, 218], [-298, 297, 269], [-344, 117, 254], [-292, -48, 216]],
  [73, [-67, 486, 249], [116, 395, 338], [218, 212, 337], [260, 72, 293], [205, -26, 293]],
  [66, [-117, 472, 236], [-182, 391, 332], [-207, 232, 358], [-162, 68, 347]],
  [61, [135, 501, 141], [286, 486, 151], [401, 443, 26], [533, 492, -118]],
  [69, [-165, 449, 147], [-263, 422, 204], [-395, 386, 134], [-492, 418, 9]],
  [
    66,
    [-94, 440, -271],
    [-228, 247, -405],
    [-244, 67, -407],
    [-227, -91, -373],
    [-322, -204, -326],
  ],
  [71, [88, 432, -254], [211, 286, -396], [214, 107, -423], [145, -113, -410], [225, -273, -290]],
  [65, [-12, 469, -239], [43, 276, -437], [-47, 42, -469], [-56, -115, -408], [57, -277, -296]],
  [50, [344, 42, -211], [359, -103, -176], [348, -211, -125], [378, -289, -68]],
  [56, [-341, 35, -226], [-374, -106, -184], [-362, -227, -101], [-410, -302, -55]],
];
const low = [...neckline, ...silhouette];
const medium = [...low, ...sweep];
const high = [...medium, ...layers];
const tiers = [high, medium, low] as const;
const guides = (g: Groom) => (g.hat ? neckline : tiers[g.lod]);

export function reserveSuryaTips(g: Groom) {
  return guides(g).length * [127, 59, 30][g.lod]!;
}

export function suryaTips(g: Groom) {
  for (const [width, ...curve] of guides(g)) {
    const [x, , z] = curve[0]!;
    const path = curve.map(([x, y, z]): Point => [x / 1000, y / 1000, z / 1000]);
    g.lock(path, width / 1000, {
      extrude: true,
      out: [x * 0.2, 0, z < 0 ? -240 : 240],
      flow: curve.at(-1)![1] < -300 ? 0.22 : 0.072,
      steps: g.lod === 2 ? 7 : 11,
      depth: 0.49,
      widths: [0.19, 0.66, 0.94, 0.84, 0.52, 0.24, 0.012],
      twist: Math.sign(x) * 0.32,
      pigment: suryaNape,
    });
  }
}
