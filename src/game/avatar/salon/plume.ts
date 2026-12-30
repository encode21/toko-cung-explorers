import { MathUtils } from "three";
import type { Groom, Point } from "./groom.ts";

const { abs, sin, cos, PI, exp, min, max } = Math;
const { lerp, smoothstep } = MathUtils;
const bell = (x: number) => exp(-x * x);

// The lower half of the actual V4 skull, in Head coordinates. Fade toward
// these meridians, then turn under the skin, including behind the ears.
const rings: Point[] = [
  [-0.205, 0.177, 0.19],
  [-0.162, 0.259, 0.247],
  [-0.108, 0.301, 0.28],
  [-0.073, 0.319, 0.294],
  [-0.014, 0.334, 0.301],
  [0.035, 0.336, 0.304],
  [0.101, 0.337, 0.313],
  [0.19, 0.335, 0.311],
  [0.273, 0.318, 0.296],
  [0.354, 0.281, 0.263],
  [0.42, 0.226, 0.214],
  [0.47, 0.154, 0.149],
  [0.51, 0.01, 0.01],
];
export function scalpPoint(y: number, a: number, clearance: number): Point {
  let i = 1;
  while (i < rings.length - 1 && rings[i]![0] < y) i++;
  const [lo, w, d] = rings[i - 1]!,
    [hi, w2, d2] = rings[i]!;
  const m = MathUtils.clamp((y - lo) / (hi - lo), 0, 1);
  const mid = -0.016 + 0.051 * smoothstep(-y, 0.008, 0.209);
  const cheek = 0.027 * bell((y - 0.024) / 0.092) * sin(2 * a) ** 2 * max(0, Math.sign(cos(a)));
  return [
    (lerp(w, w2, m) + clearance) * sin(a),
    y,
    mid + (lerp(d, d2, m) + clearance) * cos(a) - cheek,
  ];
}

function base(g: Groom, fan: boolean) {
  const { lod } = g;
  const rows = [16, 11, 7][lod]!,
    sides = [54, 32, 16][lod]!;
  const at = (t: number, u: number) => {
    const a = ((u === 1 ? 0 : u) - 0.5) * PI * 2,
      d = abs(a);
    const temple = smoothstep(d, 0.68, 1.23),
      nape = smoothstep(d, 1.55, 2.63);
    const hairline =
      0.281 +
      0.012 * bell((d - 0.42) / 0.32) -
      0.011 * bell(d / 0.163) +
      0.003 * sin(15 * a + 0.7) +
      0.0018 * sin(27 * a);
    const hem = lerp(
      hairline,
      lerp(
        0.026 + 0.021 * bell((d - 1.52) / 0.28) - 0.037 * bell((d - 1.236) / 0.17),
        -0.176,
        nape,
      ),
      temple,
    );
    const top = 0.331 + 0.029 * cos(a) + 0.007 * cos(2 * a);
    const f = (t - 0.392) / 0.608;
    const y = lerp(top, hem, f);
    const edge = smoothstep(t, 0.839, 1);
    const shift = (0.072 + 0.096 * temple) * sin(PI * t) * sin(a);
    const azimuth = a + shift + 0.045 * sin(a * 3) * sin(PI * t);
    const taper = smoothstep(d, 0.48, 1.18);
    const coverage = lerp(
      1 -
        smoothstep(
          t,
          0.711 + 0.029 * sin(14 * a + 0.68 * sin(5 * a)),
          0.955 + 0.037 * cos(19 * a + 0.38),
        ),
      (fan ? 0.21 : 0) * (1 - smoothstep(f, 0.57, 0.82)) +
        (fan ? 0.79 : 1) * (1 - smoothstep(f + 0.035 * sin(3 * a), -0.105, fan ? 0.99 : 0.78)),
      taper,
    );
    return { a, hem, top, y, azimuth, taper, coverage, edge };
  };
  g.surface(
    rows,
    sides,
    {
      openHem: true,
      repeat: 16,
      reverse: true,
      flow: 0,
      density: (t, u) => at(t, u).coverage,
      tint: (t, u) => 0.89 + 0.077 * sin(PI * t) + 0.035 * cos(32 * PI * u + t),
      comb: (t, u) => u + 0.016 * sin(PI * t) * sin(2 * PI * u),
    },
    (t, u) => {
      const { a, top, azimuth, coverage, edge, y } = at(t, u);
      const bump = 0.006 * cos(11 * a + 1.39 * t) + 0.004 * cos(19 * a - 0.46 + t);
      const blend = smoothstep(t, 0.322, 0.562);
      const margin = [0.0046, 0.006, 0.013][lod]!;
      const skin = scalpPoint(
        y,
        azimuth,
        margin + (fan ? 0.013 : 0.012) * coverage ** 2 - 0.002 * edge ** 2,
      );
      if (t >= 0.552) return skin;
      const q = min(1, t / 0.397);
      const crest = (fan ? 0.645 : 0.634) - (lod === 2 ? 0.057 : lod === 1 ? 0.023 : 0);
      const h = sin(q * PI * 0.5);
      const volume = 1 + 0.082 * sin(t * PI) + bump * 1.72;
      const x = (0.307 * volume + h * 0.013) * h * sin(azimuth);
      const z = -0.016 + 0.308 * volume * h * cos(azimuth);
      const lift =
        lerp(crest, top, 1 - cos(q * PI * 0.5)) +
        (lod === 2 ? 0.061 : 0) * bell((t - 0.21) / 0.119) * smoothstep(abs(a), 1.65, 2.39);
      return [
        lerp(x + 0.002 * sin(a), skin[0], blend),
        lerp(lift, y, blend),
        lerp(z + 0.002 * cos(a), skin[2], blend),
      ];
    },
  );
}

// Locks radiate from a short curved hairline and converge behind the apex.
// Ends of the gold fan bend back from the central whorl. Blond tips return
// toward centre, leaving one leading wave above the crown.
export function plume(g: Groom, fan: boolean) {
  base(g, fan);
  if (g.hat) return;
  let rank = 0;
  const curl = (
    normal: Point,
    w: number,
    points: Point[],
    depth = 0.63,
    twist = 0,
    minor = false,
  ) => {
    const lifted = rank++;
    g.lock(
      points.map(([x, y, z]) => [x / 1000, y / 1000, z / 1000]),
      w * 0.001 * [1, 1.058, 1.19][g.lod]!,
      {
        extrude: true,
        out: normal,
        twist,
        depth,
        flow: fan ? 0.094 : 0,
        steps: minor ? 10 : 16,
        widths:
          g.lod === 2
            ? [0.11, 0.95, 1, 0.78, 0.014]
            : [0.04, 0.55, 0.87, 1, 0.92, 0.72, 0.39, 0.012],
        weight: (t) => (fan ? 0.127 * smoothstep(t, 0.38, 1) : 0),
        tint: (t, u) =>
          0.89 + 0.104 * sin(PI * t) - 0.069 * sin(2 * PI * u) ** 2 + 0.018 * sin(lifted * 2.5),
        taper: 0.26,
        repeat: 0.88,
      },
    );
  };
  const H = g.lod === 0;
  if (fan) {
    curl(
      [0, 0.36, 0.95],
      116,
      [
        [6, 310, 278],
        [-27, 367, 316],
        [-18, 468, 305],
        [52, 581, 238],
        [110, 657, 136],
        [105, 729, 33],
      ],
      0.73,
      0.46,
    );
    curl(
      [-0.42, 0.37, 0.86],
      102,
      [
        [-48, 342, 252],
        [-108, 364, 289],
        [-162, 472, 231],
        [-171, 554, 140],
        [-130, 629, 32],
        [-79, 661, -50],
      ],
      0.72,
      -0.24,
    );
    curl(
      [0.57, 0.32, 0.74],
      105,
      [
        [39, 316, 272],
        [106, 384, 298],
        [204, 455, 224],
        [279, 497, 118],
        [310, 576, 8],
        [293, 628, -44],
      ],
      0.73,
      0.41,
    );
  } else {
    curl(
      [0, 0.25, 0.95],
      106,
      [
        [0, 345, 252],
        [-26, 374, 327],
        [-22, 461, 344],
        [42, 557, 252],
        [53, 639, 138],
        [6, 701, 20],
      ],
      0.74,
      0.44,
    );
    curl(
      [-0.36, 0.48, 0.92],
      91,
      [
        [7, 345, 246],
        [-85, 384, 314],
        [-133, 458, 260],
        [-105, 561, 168],
        [-64, 612, 105],
        [-39, 647, 15],
      ],
      0.64,
      -0.21,
    );
    curl(
      [0.46, 0.28, 0.84],
      94,
      [
        [0, 345, 242],
        [62, 371, 316],
        [146, 446, 277],
        [178, 503, 167],
        [155, 572, 64],
        [124, 643, 3],
      ],
      0.7,
      0.32,
    );
  }
  for (const sign of [-1, 1]) {
    const c = (axis: Point, w: number, points: Point[], depth = 0.63, twist = 0, minor = false) =>
      curl(
        [sign * axis[0], axis[1], axis[2]],
        w,
        points.map(([x, y, z]) => [x * sign, y, z]),
        depth,
        twist * sign,
        minor,
      );
    const bend = sign === 1 ? 22 : -14;
    if (fan) {
      if (g.lod !== 2)
        c(
          [0.69, 0.38, 0.61],
          88,
          [
            [112, 324, 232],
            [160, 371, 264],
            [274, 391, 177],
            [347, 441, 63],
            [382, 522 + bend, -46],
          ],
          0.77,
          0.42,
        );
      c(
        [0.78, 0.36, 0.01],
        76,
        [
          [199, 305, 174],
          [287, 344, 146],
          [364, 369, 40],
          [410, 387, -54],
          [425, 445 + bend, -150],
        ],
        0.78,
        -0.3,
      );
      c(
        [0.51, 0.45, -0.71],
        100,
        [
          [12, 371, -257],
          [90, 389, -323],
          [184, 441, -267],
          [238, 518, -168],
          [180, 614 - bend, -62],
        ],
        0.74,
        -0.27,
      );
      if (g.lod !== 2)
        c(
          [0.74, 0.34, -0.71],
          76,
          [
            [15, 374, -249],
            [145, 372, -313],
            [251, 347, -257],
            [320, 339, -148],
            [338, 319, -85],
          ],
          0.62,
          0.21,
        );
      if (g.lod !== 2)
        c(
          [0.31, 0.17, -0.95],
          79,
          [
            [42, 359, -265],
            [56, 310, -352],
            [104, 279, -370],
            [153, 253, -348],
            [204, 209, -304],
          ],
          0.61,
          0.51,
          true,
        );
      if (H)
        c(
          [0.65, 0.42, 0.71],
          52,
          [
            [185, 319, 186],
            [259, 348, 179],
            [323, 359, 83],
            [374, 364, 56],
            [410, 381, 22],
          ],
          0.57,
          -0.3,
          true,
        );
    } else {
      if (g.lod !== 2)
        c(
          [0.61, 0.47, 0.68],
          79,
          [
            [16, 344, 251],
            [143, 371, 271],
            [219, 414, 215],
            [249, 458, 103],
            [252, 528, -15],
            [205, 576 + bend, -121],
          ],
          0.75,
          0.48,
        );
      c(
        [0.77, 0.57, 0.24],
        69,
        [
          [98, 331, 226],
          [222, 333, 247],
          [295, 376, 173],
          [323, 405, 37],
          [302, 448, -97],
          [192, 463 - bend, -241],
        ],
        0.76,
        0.03,
      );
      if (g.lod !== 2)
        c(
          [0.79, 0.31, -0.48],
          59,
          [
            [33, 362, -266],
            [133, 365, -312],
            [248, 393, -242],
            [312, 414, -124],
            [324, 431, 33],
          ],
          0.66,
          0.33,
        );
      c(
        [0.36, 0.42, -0.84],
        91,
        [
          [11, 356, -249],
          [49, 352, -341],
          [123, 396, -304],
          [172, 456, -245],
          [169, 529, -149],
          [127, 622 - bend, -41],
        ],
        0.62,
        0.48,
      );
      if (g.lod !== 2)
        c(
          [0.41, 0.29, -0.9],
          75,
          [
            [41, 344, -243],
            [12, 406, -308],
            [48, 504, -263],
            [93, 586, -143],
            [74, 643, 3],
          ],
          0.75,
          0.26,
        );
      if (H)
        c(
          [0.87, 0.31, 0.39],
          41,
          [
            [148, 340, 224],
            [235, 355, 189],
            [301, 378, 81],
            [330, 401, -37],
            [247, 444, -163],
          ],
          0.6,
          -0.53,
          true,
        );
    }
  }
  if (H)
    for (const sign of [-1, 1])
      curl(
        [sign * 0.6, 0.76, -0.42],
        fan ? 96 : 82,
        [
          [sign * 64, 397, -209],
          [sign * 143, 444, -216],
          [sign * 188, 515, -103],
          [sign * 151, 584, 3],
          [sign * 72, fan ? 649 : 617, 75],
        ],
        0.67,
        sign * 0.59,
      );
  if (fan && g.lod !== 2)
    curl(
      [0, -0.15, -1],
      56,
      [
        [-3, 355, -288],
        [-15, 307, -363],
        [-14, 264, -385],
        [18, 229, -373],
        [3, 181, -337],
      ],
      0.8,
      0.31,
    );
  curl(
    [0, 0.48, -0.89],
    fan ? 105 : 91,
    [
      [8, fan ? 343 : 359, -268],
      [10, 398, -346],
      [-40, 504, -269],
      [-42, 581, -145],
      [28, fan ? 652 : 630, -49],
      [32, fan ? 681 : 634, -13],
    ],
    0.68,
    0.47,
  );
}
