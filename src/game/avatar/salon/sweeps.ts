import type { Groom, Point } from "./groom.ts";
const { cos, sin, PI } = Math;
// Side buns roll along their own tilted axes and sit in the crown.
function coil(g: Groom, s: number) {
  const axis = [0.559 * s, 0.659, -0.504];
  const [rows, sides] = [
    [10, 16],
    [6, 10],
    [4, 6],
  ][g.lod]!;
  g.surface(
    rows!,
    sides!,
    { flow: 0, repeat: 2, tint: (t, u) => 0.861 + 0.221 * cos(6 * PI * u + 1.72 * t) },
    (t, u) => {
      const a = PI * (0.99 * t + 0.005),
        b = s * (u * 2 * PI - 3.58 * t);
      const rim =
        0.149 *
        sin(a) ** 0.947 *
        (1 + 0.093 * cos(6 * PI * u + 1.72 * t) + 0.021 * sin(10 * PI * u - t));
      const r = 0.156 * (cos(a) - 0.214 * (1 - t) ** 8 + 0.052 * sin(6 * PI * u) * sin(a));
      const x = cos(b) * rim,
        y = sin(b) * rim;
      return [
        s * 0.329 + r * axis[0]! + 0.763 * x - 0.333 * s * y,
        0.472 + r * axis[1]! - 0.647 * s * x - 0.38 * y,
        -0.13 + r * axis[2]! - 0.864 * y,
      ];
    },
  );
}
export function frameLocks(g: Groom, id: string) {
  if (id === "violet" && !g.hat) {
    g.lock(
      [
        [0, 0.524, -0.04],
        [-0.034, 0.619, -0.01],
        [-0.004, 0.663, 0.032],
        [0.073, 0.655, 0.054],
        [0.105, 0.618, 0.04],
      ],
      0.022,
      { widths: [1, 0.9, 0.67, 0.48, 0.015], taper: 0.82, depth: 0.91, flow: 0.14 },
    );
  }
  if (id === "rose" && !g.hat) {
    for (const s of [-1, 1]) coil(g, s);
    g.lock(
      [
        [0.021, 0.521, 0.132],
        [0.065, 0.366, 0.353],
        [0.073, 0.252, 0.387],
        [0.027, 0.121, 0.374],
      ],
      0.019,
      { widths: [0.45, 1, 0.81, 0.022], taper: 0.72, depth: 0.7, flow: 0.079 },
    );
  }
  for (const side of [-1, 1]) {
    const tip = (
      path: Point[],
      width: number,
      depth: number,
      flow: number,
      fine = false,
      ivoryStreak = false,
    ) => {
      const points = path.map(([x, y, z], i): Point => {
        // Keep the root and free end at their own landmarks. Offset
        // the two shoulders of an S bend by different amounts.
        const v = i / (path.length - 1);
        const turn = sin(PI * v) * width;
        return [
          (x + 0.17 * turn * sin(5 * v + side)) * side,
          y + turn * 0.116 * side,
          z + 0.148 * turn * cos(4 * v + side),
        ];
      });
      g.lock(points, width, {
        widths: [0.326, 0.791, 1, 0.886, 0.625, 0.308, 0.018],
        depth,
        steps: 17,
        twist: side * (width > 0.08 ? 0.391 : 0.211),
        taper: 0.472,
        flow,
        fine,
        // Carry the highlight in the same cross section as the lock.
        ...(ivoryStreak
          ? {
              pigment: {
                color: "#fff0fc",
                blend: (_y: number, u: number) => Math.exp(-(((u - 0.548) / 0.112) ** 2)),
              },
            }
          : {}),
        out: [side * 0.35, 0.09, 0.93],
      });
    };
    if (["rose", "lilac", "ruby"].includes(id)) {
      if (!g.hat) {
        const left = side < 0;
        const root = left ? -0.062 : 0.043;
        const level = left ? 0.145 : 0.113;
        const path: Point[] = [
          [root, 0.479, 0.138],
          [root + 0.02, 0.47, 0.269],
          [0.102, 0.371, 0.322],
          [0.173, level + 0.123, 0.306],
          [0.279, level + 0.036, 0.246],
          [0.371, level + 0.014, 0.184],
          [0.448, level + 0.055, 0.086],
        ];
        if (id === "ruby") {
          path[1] = [root + 0.05, left ? 0.476 : 0.431, 0.286];
          path[2] = [0.141, left ? 0.414 : 0.376, 0.332];
          path[3] = [0.235, left ? 0.311 : 0.267, 0.293];
          path[4] = [0.324, 0.218, 0.239];
          path[5] = [0.387, 0.121, 0.119];
          path[6] = [0.377, 0.039, -0.087];
        }
        if (id === "rose") {
          // A single curved cheek sweep. Both ends merge into the scalp,
          // then the lower edge flicks away just above the ear.
          path[1] = [root + 0.027, 0.458, 0.27];
          path[2] = [0.11, 0.372, 0.339];
          path[3] = [0.18, level + 0.113, 0.341];
          path[4] = [0.269, level + 0.042, 0.277];
          path[5] = [0.391, level + 0.023, 0.176];
          path[6] = [0.463, level + 0.074, 0.067];
        }
        tip(path, left ? 0.103 : 0.093, 0.672, 0.072, false, id === "lilac");
      }
      const h = id === "ruby" ? -0.468 : id === "rose" ? -0.309 : -0.254;
      tip(
        [
          [0.306, 0.258, -0.095],
          [0.361, 0.135, -0.119],
          [0.417, 0.012, -0.116],
          [0.374, h * 0.46, -0.104],
          [0.401, h * 0.844, -0.082],
          [0.467, h, -0.063],
          [0.518, h + 0.038, -0.069],
        ],
        0.103,
        1.13,
        0.368,
      );
      if (!g.lod)
        tip(
          [
            [0.319, 0.2, -0.19],
            [0.361, 0.048, -0.133],
            [0.358, h * 0.38, -0.064],
            [0.339, h * 0.784, -0.004],
            [0.382, h - 0.068, -0.008],
            [0.335, h - 0.109, 0.014],
          ],
          0.085,
          1.31,
          0.35,
        );
      if (id === "rose" && !g.lod) {
        // A spiral at the centre softens the waves across the shoulder.
        tip(
          [
            [0.097, 0.18, -0.354],
            [0.127, 0.029, -0.404],
            [0.145, -0.087, -0.399],
            [0.072, -0.251, -0.429],
            [0.059, -0.375, -0.394],
            [0.102, -0.445, -0.325],
          ],
          0.076,
          0.97,
          0.372,
        );
      }
      if (id === "ruby")
        tip(
          [
            [0.242, 0.273, 0.182],
            [0.31, 0.141, 0.193],
            [0.31, 0.021, 0.188],
            [0.26, -0.117, 0.202],
            [0.288, -0.197, 0.2],
            [0.268, -0.247, 0.223],
          ],
          0.033,
          0.84,
          0.127,
        );
    }
    if (id === "maple" || id === "violet") {
      const straight = id === "violet";
      tip(
        [
          [0.229, 0.366, 0.18],
          [0.302, 0.217, 0.214],
          [0.326, 0.034, 0.204],
          [0.315, -0.123, 0.2],
          [0.278, straight ? -0.236 : -0.171, 0.213],
          [straight ? 0.237 : 0.205, straight ? -0.294 : -0.166, 0.209],
        ],
        straight ? 0.029 : 0.061,
        0.88,
        0.12,
      );
    }
    if (id === "maple" && !g.hat) {
      if (side < 0) {
        const count = g.lod === 0 ? 3 : g.lod === 1 ? 2 : 1;
        for (let j = 0; j < count; j++) {
          const shift = 0.069 * j;
          tip(
            [
              [-0.077, 0.449, 0.173],
              [-0.147 + shift, 0.34, 0.312],
              [-0.142 + shift, 0.248, 0.359],
              [-0.104 + shift, 0.161 + 0.021 * j, 0.369 - 0.013 * j],
              [-0.022 + shift, 0.11 + 0.011 * j, 0.336 - 0.017 * j],
            ],
            0.045,
            0.796,
            0.076,
          );
        }
      }
      tip(
        [
          [0.201, 0.427, 0.127],
          [0.301, 0.277, 0.165],
          [0.367, 0.078, -0.053],
          [0.447, -0.061, -0.12],
          [0.452, -0.151, -0.1],
          [0.385, -0.224, -0.082],
          [0.344, -0.216, -0.08],
        ],
        0.044,
        0.8,
        0.132,
      );
    }
    if (id === "bubble")
      tip(
        [
          [0.08, 0.398, 0.164],
          [0.238, 0.296, 0.26],
          [0.302, 0.134, 0.262],
          [0.354, -0.016, 0.194],
          [0.431, -0.089, 0.121],
          [0.509, -0.09, 0.023],
          [0.553, -0.06, -0.05],
        ],
        0.092,
        0.93,
        0.103,
      );
  }
}
