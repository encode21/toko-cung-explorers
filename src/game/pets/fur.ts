import { fittedEyes } from "./dog-eyes";
import { Group, MathUtils } from "three";
import { Pieces, articulate } from "./pieces";
import { fog, huskyBody, huskyTail } from "./husky-coat";
import { huskyHead } from "./husky-face";

export const coat = {
  shiba: "#efa642",
  husky: fog,
};
export type Furry = keyof typeof coat;
export const cream = "#fff5dd";
const ink = "#241926",
  sides = [-1, 1];

export function furBody(b: Pieces, kind: Furry, stage: number, wearsCollar: boolean) {
  if (kind === "husky") return huskyBody(b, stage, wearsCollar);
  const fur = coat[kind];
  const waist = [1.09, 1.035, 0.86, 0.91][stage]!,
    chest = [0.94, 1, 1.02, 1.17][stage]!;
  // Sweep from rump to nape in one pass. The dog keeps its light bib
  // as the chest turns upwards.
  const neck = 0.178;
  b.loft(
    fur,
    [
      [0, 0.022, -0.555, 0, 0],
      [0, 0.029, -0.503, 0.123, 0.113],
      [0, 0.037, -0.381, 0.201, 0.187],
      [0, 0.039, -0.246, 0.19, 0.173],
      [0, 0.043, -0.097, 0.168 * waist, 0.157 * waist],
      [0, 0.036, 0.047, 0.177, 0.176],
      [0, 0.047, 0.168, 0.196 * chest, 0.212 * chest],
      [0, 0.087, 0.269, 0.202 * chest, 0.226 * chest],
      [0, 0.158, 0.353, neck, 0.196],
      [0, 0.24, 0.404, neck * 0.886, 0.166],
      [0, 0.321, 0.443, 0.114, 0.116],
      [0, 0.367, 0.46, 0, 0],
    ],
    22,
    (x, y, z) => {
      const bib = z - 0.277 - 0.49 * Math.abs(x) - 0.1 * y;
      const belly = -y - 0.071 - Math.abs(x) * 0.48;
      const band = Math.max(bib, belly);
      return band > 0 ? [cream, band / 0.05] : undefined;
    },
    { neckSmoothing: 22 },
  );
}

export function furHead(body: Group, kind: Furry, stage: number) {
  if (kind === "husky") return huskyHead(body, stage);
  const b = new Pieces();
  const fur = coat[kind],
    white = cream;
  const w = 0.262,
    h = 0.226;
  b.loft(
    fur,
    [
      [0, 0.01, -0.252, 0, 0],
      [0, 0.005, -0.164, w * 0.803, h * 0.807],
      [0, 0, -0.039, w, h],
      [0, -0.012, 0.088, w * 0.938, h * 0.959],
      [0, -0.034, 0.188, w * 0.715, h * 0.712],
      [0, -0.05, 0.248, w * 0.36, h * 0.421],
      [0, -0.05, 0.263, 0, 0],
    ],
    36,
    (x, y, z) => {
      const a = Math.abs(x);
      // Keep the cream marking on the skull as it rounds into the muzzle.
      const edge = -0.016 - 0.042 * Math.exp(-((a - 0.105) ** 2) / 0.006);
      const bib = Math.min(edge - y, z + 0.045 + y * 0.38);
      if (bib > 0) return [white, MathUtils.smoothstep(bib, 0, 0.038)];
      return undefined;
    },
  );
  for (const i of sides) {
    const x = i * w;
    if (stage === 0 || (stage === 1 && i === 1)) {
      b.loft("#db8432", [
        [x * 0.56, 0.14, -0.03, 0.051, 0.042],
        [x * 0.823, 0.14, -0.069, 0.092, 0.09],
        [x * 1.008, 0.011, -0.116, 0.067, 0.122],
        [x * 1.035, -0.095, -0.15, 0.047, 0.081],
        [x * 1.021, -0.137, -0.166, 0, 0],
      ]);
    } else {
      // Young ears fold outwards. The junior phase has oversized upright ears.
      const tipHeight = 0.379 * [0.84, 1.12, 1, 0.96][stage]!;
      const tipX = x * [0.95, 0.816, 0.932, 0.831][stage]!;
      b.loft(
        fur,
        [
          [x * 0.57, 0.103, -0.047, 0.124, 0.097],
          [x * 0.647, 0.196, -0.055, 0.109, 0.081],
          [tipX * 0.914, tipHeight * 0.775, -0.055, 0.063, 0.046],
          [tipX, tipHeight - 0.019, -0.048, 0.016, 0.019],
          [tipX, tipHeight, -0.043, 0, 0],
        ],
        10,
      );
      b.plume(
        "#efab88",
        [x * 0.604, 0.174, 0.024],
        [(x * 0.647 + tipX) * 0.5, 0.5 * (tipHeight + 0.118), 0.009],
        [tipX * 0.97, tipHeight - 0.042, -0.03],
        0.059,
        0.255,
        [1, 0, 0],
      );
    }
    b.ball(white, [0.111 * i, 0.119, 0.188], [0.038, 0.017, 0.023], [0, 0.44 * i, 0.17 * i]);
  }
  const muzzle = [0.312, 0.345, 0.379, 0.411][stage]!;
  b.ball(ink, [0, -0.126, muzzle - 0.067], [0.086, 0.044, 0.048]);
  if (stage >= 2)
    b.loft(white, [
      [0, -0.128, 0.146, 0.103, 0.083],
      [0, -0.155, 0.251, 0.095, 0.051],
      [0, -0.166, muzzle - 0.055, 0.074, 0.033],
      [0, -0.154, muzzle - 0.022, 0, 0],
    ]);
  b.ball(
    "#fa7385",
    [0, -0.159, muzzle - (stage < 2 ? 0.052 : 0.026)],
    [0.043, stage < 2 ? 0.054 : 0.045, 0.023],
    [-0.51, 0, 0],
  );
  b.loft(white, [
    [0, -0.071, 0.164, 0.135, 0.118],
    [0, -0.069, 0.245, 0.118, 0.087],
    [0, -0.062, muzzle - 0.022, 0.087, 0.059],
    [0, -0.056, muzzle, 0, 0],
  ]);
  b.ball(ink, [0, -0.021, muzzle - 0.028], [0.066, 0.045, 0.033]);
  b.ball("#625968", [-0.013, -0.004, muzzle + 0.002], [0.026, 0.009, 0.004]);
  if (stage === 3) {
    // Tuck the tips of the adult canines just inside the smile.
    for (const i of sides) {
      b.plume(
        "#fff6d9",
        [i * 0.058, -0.094, 0.371],
        [i * 0.061, -0.129, 0.377],
        [i * 0.057, -0.144, 0.374],
        0.012,
        0.92,
        [1, 0, 0],
      );
    }
  }
  const head = b.attach(body, [0, 0.311, 0.474]);
  head.name = "Head";
  const eyes = fittedEyes(head, kind, stage);
  return { head, eyes };
}

export function furTail(body: Group, kind: Furry, stage: number) {
  if (kind === "husky") return huskyTail(body);
  const b = new Pieces(),
    curl = stage > 0;
  // A continuous arc, including the inside of the Shiba curl. The tip
  // bends through a band of rings rather than a separate spherical joint.
  b.loft(
    coat[kind],
    [
      [0, 0, 0.037, 0.05, 0.05],
      [0, 0.017, -0.071, 0.078, 0.078],
      [0, 0.061, -0.18, 0.09, 0.089],
      [0, 0.121, -0.247, 0.095, 0.095],
      [0, 0.188, -0.287, 0.098, 0.098],
      ...((curl
        ? [
            [0, 0.264, -0.301, 0.101, 0.097],
            [0, 0.335, -0.274, 0.101, 0.093],
            [0, 0.391, -0.19, 0.096, 0.089],
            [0, 0.393, -0.09, 0.081, 0.074],
            [0, 0.354, -0.022, 0.055, 0.048],
            [0, 0.305, 0.012, 0, 0],
          ]
        : [
            [0, 0.302, -0.345, 0.106, 0.106],
            [0, 0.391, -0.377, 0.093, 0.094],
            [0, 0.487, -0.391, 0.074, 0.074],
            [0, 0.553, -0.365, 0.041, 0.041],
            [0, 0.585, -0.331, 0, 0],
          ]) as [number, number, number, number, number][]),
    ],
    16,
    (_x, y, z) => {
      const line = curl ? y + 0.49 * z - 0.251 : y - 0.349;
      return line > 0 ? [cream, line / 0.061] : undefined;
    },
  );
  const { skin: tail, bones } = articulate(
    b,
    [
      [0, 0, 0],
      [0, 0.18, -0.276],
    ],
    (_x, y) => MathUtils.smoothstep(y, 0.063, 0.299),
    0.85,
  );
  tail.name = "Tail";
  tail.position.set(0, 0.059, -0.44);
  body.add(tail);
  return { tail, tip: bones[1]! };
}
