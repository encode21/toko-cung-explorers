import { MathUtils } from "three";
import type { Groom, Point } from "./groom.ts";

const { abs, cos, exp, sin } = Math;
const { smoothstep } = MathUtils;

// Flare the single continuous back section below the shoulder, then curl
// each tip back under its own lock. Keep the root and ear openings fixed.
export function forestDrape(
  a: number,
  tail: number,
  lip: number,
  x: number,
  y: number,
  z: number,
): Point {
  const edge = tail * smoothstep(-y, 0.171, 0.717);
  const shoulder = tail * smoothstep(-y, 0.041, 0.39);
  const tip = edge * smoothstep(-y, 0.524, 0.681);
  const spread = exp(-(((y + 0.516) / 0.178) ** 2)) * tail;
  const wave = 10 * a - 0.643 * sin(2 * a) + 0.744 + 0.51 * shoulder * sin(3 * a + edge * 4.2);
  const side = smoothstep(abs(a), 1.67, 2.14);
  const crest = (cos(wave) + 1) / 2;
  const curl = sin(wave);
  const depth = edge * (0.007 + 0.035 * crest);
  return [
    x * (1 + 0.169 * spread + edge * 0.061 - 0.085 * tip) +
      edge * (0.053 * curl - 0.016) +
      tip * sin(9 * a) * 0.028,
    y + tip * ((1 - crest) ** 2 * 0.077 + 0.013 * sin(6 * a)) * (1 - 0.38 * lip),
    z - shoulder * (0.146 - 0.137 * side) - depth + tip * (0.024 + 0.015 * curl),
  ];
}

function sideRoll(g: Groom, s: number) {
  const x = 0.421 * s;
  const y = 0.256;
  const z = -0.064;
  const ivy = "#8caa4e";
  // Tie a short spiral over the ear. Wind inwards from the rear so the
  // curled seam is readable even when the flower crown is worn.
  g.oval([x, y, z], [0.118, 0.108, 0.105], { steps: 7 });
  if (g.lod !== 2) {
    const coil = Array.from({ length: 19 }, (_, i): Point => {
      const t = i / 18,
        a = t * 8.5 - 2.68,
        r = 0.097 * (1 - 0.94 * t) * (1 + 0.061 * sin(3 * a));
      return [x + s * r * cos(a), y + r * sin(a), z - 0.041 - 0.064 * t];
    });
    g.lock(coil, 0.046, {
      out: [0, 0, -1],
      depth: 0.843,
      steps: 21,
      widths: [0.88, 1, 0.916, 0.56, 0.035],
      twist: 0,
      flow: 0,
    });
  }
  const pin: Point = [s * 0.407, 0.244, 0.072];
  g.lock([pin, [s * 0.412, 0.174, 0.069], [s * 0.424, 0.083, 0.055]], 0.029, {
    color: ivy,
    widths: [0.67, 0.86, 1],
    depth: 0.35,
    steps: 5,
    flow: 0,
  });
  if (g.lod === 0) {
    g.lock([pin, [s * 0.444, 0.19, 0.065], [s * 0.459, 0.129, 0.04]], 0.024, {
      color: ivy,
      widths: [0.7, 0.87, 1],
      depth: 0.32,
      steps: 5,
      flow: 0,
    });
    g.lock([[s * 0.387, 0.289, 0.057], pin, [s * 0.462, 0.227, 0.057]], 0.033, {
      color: ivy,
      widths: [0.08, 1, 0.15],
      depth: 0.57,
      steps: 6,
      flow: 0,
    });
  }
  g.oval(pin, [0.042, 0.04, 0.045], { color: "#fff9ed", steps: 5 });
  if (g.lod === 0)
    for (const k of [-1, 1]) {
      g.oval([s * 0.41 + k * 0.019, 0.247 + k * 0.008, 0.087], [0.023, 0.032, 0.029], {
        color: "#fffdf4",
        steps: 4,
      });
    }
}

export function forestLocks(g: Groom) {
  for (const s of [-1, 1]) {
    if (!g.hat) sideRoll(g, s);
    g.lock(
      [
        [s * 0.245, 0.298, 0.18],
        [s * 0.293, 0.174, 0.223],
        [s * 0.32, 0.036, 0.209],
        [s * 0.296, -0.089, 0.205],
        [s * 0.229, -0.159, 0.193],
      ],
      0.049,
      {
        depth: 0.61,
        out: [s * 0.58, 0, 0.76],
        widths: [0.36, 0.943, 1, 0.759, 0.321, 0.015],
        flow: 0.184,
        twist: -s * 0.28,
        taper: 0.71,
        steps: 12,
      },
    );
  }
  // One lock passes in front of the shoulder, separate from the short
  // face-framing wisp on that side. Its free end follows the chin.
  g.lock(
    [
      [0.314, 0.163, 0.142],
      [0.341, 0.009, 0.133],
      [0.316, -0.106, 0.111],
      [0.276, -0.201, 0.128],
      [0.233, -0.271, 0.162],
      [0.178, -0.361, 0.205],
      [0.202, -0.456, 0.215],
      [0.154, -0.518, 0.166],
    ],
    0.061,
    {
      flow: 0.36,
      twist: 0.83,
      steps: 21,
      widths: [0.68, 0.841, 1, 0.82, 0.78, 0.56, 0.02],
      depth: 0.84,
      taper: 0.58,
    },
  );
  if (!g.lod)
    g.lock(
      [
        [0.211, -0.294, 0.183],
        [0.231, -0.332, 0.198],
        [0.258, -0.394, 0.191],
        [0.234, -0.472, 0.164],
      ],
      0.025,
      { flow: 0.251, steps: 10, widths: [1, 0.976, 0.71, 0.02], depth: 0.52, taper: 0.72 },
    );
  // A loop on the left and a lifted tip on the right break the symmetry
  // of the long section without extending the skirt-facing hem.
  g.lock(
    g.lod === 2
      ? [
          [-0.325, 0.106, -0.136],
          [-0.473, -0.326, -0.156],
          [-0.644, -0.599, -0.196],
          [-0.491, -0.682, -0.161],
        ]
      : [
          [-0.325, 0.106, -0.136],
          [-0.397, -0.124, -0.138],
          [-0.438, -0.288, -0.166],
          [-0.573, -0.431, -0.181],
          [-0.642, -0.573, -0.214],
          [-0.605, -0.681, -0.208],
          [-0.523, -0.707, -0.194],
          [-0.484, -0.653, -0.181],
          [-0.514, -0.604, -0.161],
        ],
    0.088,
    {
      flow: 0.88,
      steps: 28,
      widths: [0.79, 0.98, 1, 0.78, 0.636, 0.501, 0.329, 0.196, 0.022],
      depth: 1.08,
      twist: -0.44,
      taper: 0.39,
    },
  );
  g.lock(
    [
      [0.31, 0.108, -0.148],
      [0.388, -0.116, -0.141],
      [0.474, -0.293, -0.202],
      [0.589, -0.378, -0.217],
      [0.691, -0.418, -0.207],
      [0.766, -0.411, -0.201],
    ],
    0.089,
    {
      flow: 0.787,
      steps: 18,
      depth: 1.13,
      twist: 0.35,
      widths: [0.634, 1, 0.841, 0.642, 0.39, 0.026],
      taper: 0.507,
    },
  );
  g.lock(
    [
      [0.319, 0.07, -0.145],
      [0.396, -0.184, -0.125],
      [0.503, -0.428, -0.149],
      [0.49, -0.574, -0.164],
      [0.496, -0.662, -0.168],
      [0.572, -0.696, -0.155],
    ],
    0.105,
    {
      flow: 0.873,
      steps: 21,
      depth: 1.22,
      twist: 0.59,
      widths: [0.61, 0.72, 1, 0.86, 0.58, 0.02],
      taper: 0.412,
    },
  );
}
