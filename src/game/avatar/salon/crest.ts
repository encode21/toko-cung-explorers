import { scalpPoint } from "./plume.ts";
import { MathUtils } from "three";
import type { Groom, Point } from "./groom.ts";

const { cos, PI } = Math;
const { smoothstep } = MathUtils;

// Guides in thousandths of a Head unit. Guide axes point out of the
// hairstyle, so the broad face rolls round the temple into the crown.
export function strokes(g: Groom, motion: number, extrude = false) {
  return (out: Point, width: number, path: Point[], depth = 0.88, twist = 0) => {
    g.lock(
      path.map(([x, y, z]): Point => [x / 1000, y / 1000, z / 1000]),
      (width / 1000) * (g.lod === 2 ? 1.16 : 1),
      {
        out,
        twist,
        depth: g.lod === 2 ? depth * 1.16 : depth,
        flow: motion,
        taper: 0.56,
        extrude,
        widths: [0.1, 0.65, 0.96, 1, 0.93, 0.74, 0.43, 0.008],
        steps: 18,
        repeat: 0.94,
        tint: (t, u) =>
          (0.87 + 0.16 * smoothstep(t, 0, 0.34)) * (0.75 + 0.25 * Math.abs(cos(2 * PI * u))),
      },
    );
  };
}

export type Roll = "crest" | "quiff" | "bat" | "sun";

// Sweep a single hairline across the top and both temples to an off-centre
// whorl above the occiput. A guide never ends halfway down the back.
// The last two rings turn inwards through the temples, above each ear.
export function brushedCrest(g: Groom, id: Roll) {
  const { sin, abs, acos, exp, max, min, sqrt } = Math;
  const bell = (x: number) => exp(-x * x);
  const quiff = id === "quiff",
    bat = id === "bat",
    sun = id === "sun";
  const gain = quiff ? 0.06 : bat ? 0.02 : sun ? 0.065 : -0.034;
  const reach = quiff ? 0.114 : sun ? 0.064 : 0.09;
  const rows = [19, 12, 8][g.lod]!,
    sides = [64, 33, 19][g.lod]!,
    lipStart = (rows - (g.lod === 2 ? 1 : 2)) / rows;
  const shape = (a: number, f: number, lip = 0): Point => {
    const d = abs(a);
    const brim = 1 - smoothstep(d, 0.594, 1.164);
    const rear = smoothstep(d, 1.589, 2.314);
    const temple = 0.05 + 0.008 * bell((d - 1.53) / 0.163) - 0.064 * bell((d - 1.207) / 0.141);
    const brow = 0.242 + 0.018 * bell((d - 0.46) / 0.31) - (bat ? 0.043 : 0.002) * bell(d / 0.181);
    const hem =
      (temple * (1 - rear) - 0.214 * rear) * (1 - brim) +
      brow * brim +
      0.0028 * sin(27 * a) +
      0.0017 * sin(43 * a + 0.23);
    const y0 = (hem + 0.013 - 0.113) / 0.447;
    const r0 = sqrt(1 - y0 * y0);
    const x0 = r0 * sin(a),
      z0 = r0 * cos(a);
    const wx = bat ? 0.286 : quiff ? 0.113 : 0.212,
      wz = -0.623,
      wy = sqrt(1 - wx * wx - wz * wz);
    const arc = acos(x0 * wx + y0 * wy + z0 * wz),
      norm = 1 / sin(arc);
    const w = sin(arc * f) * norm,
      h = sin(arc * (1 - f)) * norm;
    const dx = x0 * h + wx * w,
      dy = y0 * h + wy * w,
      dz = z0 * h + wz * w;
    const front = 1 - smoothstep(d, 0.16, 1.91);
    const atSide = sin(d);
    const roll = sin(PI * f);
    const twist = roll * front;
    const raise = smoothstep(f, 0, 0.238) * (1 - smoothstep(f, 0.51, 0.956));
    const arcLift = smoothstep(f, 0.026, 0.39) * (1 - smoothstep(f, 0.59, 0.959));
    const ridge = cos(a * 12 + 0.76 * sin(4 * a) + 1.08 * sin(4.36 * f));
    const rib = cos(a * 21 + 1.41 * sin(3 * a + 1.56 * f) + 0.53 * cos(10 * f));
    const rearSweep = sin(3.3 * f + 0.17) * rear;
    const volume = (0.006 + (0.028 + 0.032 * ridge + 0.006 * rib) * roll) * (0.87 + 0.13 * front);
    const drop = smoothstep(-dy, 0.221, 0.735);
    const rim = 0.065 * drop;
    const width =
      0.361 + volume - rim + (g.lod === 2 ? 0.021 : g.lod ? 0.007 : 0) * smoothstep(d, 0.815, 1.8);
    const bend = 0.083 * sin(5.72 * f - 2.67) + 0.024;
    // The diagonal comb direction bends into a shallow S beneath the whorl.
    const y =
      0.113 +
      (0.446 + volume - 0.013 * drop) * dy +
      (0.046 + gain) * arcLift * front -
      0.021 * sin(lip * PI * 0.5) +
      (0.058 + 0.015 * cos(5 * a + 2.1)) * roll * atSide +
      0.018 * roll * rear;
    const x =
      dx * width +
      bend * twist +
      0.009 * sin(2 * a) * roll +
      sin(a) * (0.018 * roll + 0.021 * front * raise) +
      0.068 * sin(5.2 * f + 0.44) * rearSweep;
    const z =
      -0.014 +
      (0.356 + volume - rim + 0.055 * drop + (g.lod === 2 ? 0.032 : g.lod ? 0.012 : 0) * rear) *
        dz +
      (reach * (1 - smoothstep(f, 0.238, 0.613)) + 0.039 * roll) * raise * front -
      0.041 * roll * atSide * atSide +
      0.018 * roll * rear;
    const edge = 1 - smoothstep(f, 0.013, 0.075 + 0.204 * (1 - brim));
    const point = scalpPoint(
      y,
      Math.atan2(x, z + 0.014),
      [0.007 + 0.024 * rear, 0.016 + 0.033 * rear, 0.031 + 0.041 * rear][g.lod]! -
        (0.015 + 0.046 * rear) * lip * lip,
    );
    return [x + (point[0] - x) * edge, y, z + (point[2] - z) * edge];
  };
  const angle = (u: number) => {
    const q = 2 * PI * ((u === 1 ? 0 : u) - 0.5);
    return q - 0.127 * sin(q);
  };
  g.surface(
    rows,
    sides,
    {
      openHem: true,
      reverse: true,
      repeat: 6,
      density: (t, u) =>
        1 -
        (0.39 - 0.31 * smoothstep(abs(angle(u)), 0.52, 1.4)) * smoothstep(t, lipStart - 0.063, 1),
      tint: (t, u) => {
        const a = angle(u),
          f = 1 - t / lipStart;
        return (
          0.842 +
          0.089 * cos(11 * a + 0.67 * sin(4 * a) + 0.74 * sin(4.61 * f)) +
          0.072 * cos(21 * a + 0.34 * sin(3 * a + 1.56 * f) + 0.53 * cos(10 * f))
        );
      },
    },
    (t, u) =>
      shape(
        angle(u),
        max(0.003, 1 - min(1, t / lipStart)),
        max(0, (t - lipStart) / (1 - lipStart)),
      ),
  );
  const stroke = strokes(g, 0.072, true);
  function curl(
    a: number,
    from: number,
    to: number,
    wide: number,
    axis: Point,
    peel: Point,
    offset: number,
  ) {
    const points = Array.from({ length: 10 }, (_, i): Point => {
      const t = i / 9;
      const h = smoothstep(t, 0.572, 1),
        s = sin(PI * t);
      const p =
        a +
        offset * s -
        0.08 * sin(PI * 2 * t) * s +
        (a > 0 && a < 1.3 ? 0.57 + 0.152 * sin(t * PI) : 0) * smoothstep(t, -0.04, 0.77);
      const [x, y, z] = shape(p, from + (to - from) * t);
      return [
        x * 1000 + peel[0] * h,
        y * 1000 + peel[1] * h * h + (a > 0 && a < 0.7 ? 14 * sin(PI * 2 * t - 0.5) : 0) * s,
        z * 1000 + peel[2] * h,
      ];
    });
    stroke(axis, wide, points, 0.595, 0.13 * sin(a * 4));
  }
  if (quiff || id === "crest") {
    // Two related pompadours: a rounded high roll and a short closer
    // brush-up. The second crest crosses behind the first at the part.
    const lift = quiff ? 93 : 0,
      depth = quiff ? 48 : 0;
    stroke(
      [-0.14, 0.24, 1],
      112,
      [
        [-77, 269, 266],
        [-144, 354, 321 + depth],
        [-148, 458 + lift * 0.4, 336 + depth],
        [-89, 552 + lift * 0.68, 267 + depth],
        [-13, 604 + lift * 0.79, 159 + depth],
        [62, 637 + lift, 73],
        [94, 690 + lift, 7],
      ],
      0.84,
      0.13,
    );
    stroke(
      [0.26, 0.2, 1],
      106,
      [
        [-31, 264, 282],
        [-27, 369, 341 + depth],
        [58, 459 + lift * 0.5, 365 + depth],
        [173, 477 + lift * 0.59, 318 + depth],
        [262, 469 + lift * 0.64, 245],
        [315, 507 + lift * 0.69, 166],
        [327, 569 + lift * 0.81, 88],
      ],
      0.81,
      -0.19,
    );
    stroke(
      [0.45, 0.13, 1],
      84,
      [
        [21, 257, 271],
        [91, 334, 339 + depth],
        [181, 368 + lift * 0.16, 342 + depth],
        [278, 346 + lift * 0.16, 279],
        [357, 361 + lift * 0.22, 179],
        [389, 421 + lift * 0.39, 97],
      ],
      0.83,
      0.18,
    );
    if (g.lod !== 2) {
      stroke(
        [-0.72, 0.15, 0.74],
        74,
        [
          [-123, 277, 251],
          [-228, 324, 251],
          [-303, 386, 176],
          [-335, 436 + lift * 0.31, 59],
          [-296, 481 + lift * 0.44, -44],
        ],
        0.67,
        -0.13,
      );
      stroke(
        [0.87, 0.28, 0.48],
        73,
        [
          [141, 277, 209],
          [238, 297, 234],
          [331, 271, 123],
          [384, 256, 0],
          [379, 298, -127],
        ],
        0.65,
        0.08,
      );
    }
    return;
  }
  curl(-0.267, 0.006, 0.63, 108, [0.012, 0.81, 0.49], [bat ? 78 : 127, bat ? 145 : 96, 21], -0.159);
  if (bat) {
    stroke(
      [0.69, 0.65, 0.42],
      135,
      [
        [88, 284, 281],
        [145, 383, 294],
        [194, 471, 251],
        [256, 538, 145],
        [315, 542, 24],
        [367, 527, -125],
        [408, 552, -253],
        [427, 614, -337],
        [448, 716, -364],
      ],
      0.99,
      -0.33,
    );
  } else curl(0.03, 0.004, 0.695, 113, [0.65, 0.71, 0.26], [201, 61, -8], 0.038);
  if (g.lod !== 2 && !bat) curl(0.302, 0.007, 0.612, 81, [0.83, 0.47, 0.42], [181, 51, -53], 0.031);
  if (g.lod !== 2)
    curl(
      -0.795,
      0.051,
      0.639,
      61,
      [-0.78, 0.48, 0.56],
      [sun ? -61 : -28, sun ? 91 : 48, -25],
      -0.067,
    );
  if (!g.lod) {
    curl(0.606, 0.063, 0.809, 58, [0.86, 0.4, 0.16], [0, 11, -38], 0.151);
    curl(-1.26, 0.147, 0.776, 61, [-0.83, 0.3, -0.43], [0, 17, -12], -0.147);
  }
  if (sun)
    for (const s of [-1, 1]) {
      curl(s * 1.067, 0.088, 0.504, 101, [s * 0.85, 0.31, 0.56], [s * 129, 132, -35], s * 0.037);
      if (g.lod !== 2) {
        curl(s * 1.66, 0.081, 0.571, 93, [s * 0.9, 0.21, -0.31], [s * 134, 85, -28], s * 0.223);
        curl(s * 2.746, 0.129, 0.675, 87, [s * 0.49, 0.17, -0.79], [s * 149, 126, -19], -s * 0.538);
      }
    }
}
