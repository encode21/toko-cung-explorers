import type { Groom, Point } from "./groom.ts";

// Columns follow the combed meridians of flowCut. A wave leaves the surface
// only after its root; a folded tip can turn out without stretching the nape.
type Form = {
  marks: number[];
  width: number;
  sweep: number;
  drop: number;
  wave: number;
  parted: number | undefined;
  ringlets?: boolean;
};
const brush = (
  marks: number[],
  width: number,
  sweep: number,
  drop: number,
  wave: number,
  parted?: number,
): Form => ({ marks, width, sweep, drop, wave, parted });
const perm = (part: number, sweep: number, drop: number, marks: number[]): Form => ({
  ...brush(marks, 0.081, sweep, drop, 0.054, part),
  ringlets: true,
});
const forms: Record<string, Form> = {
  "midnight-shag": brush(
    [-1.04, -0.76, -0.42, -0.15, 0.06, 0.32, 0.67, 1.02],
    0.074,
    -0.048,
    0.064,
    0.028,
  ),
  "chestnut-curtains": brush(
    [-0.92, -0.57, -0.27, 0.23, 0.51, 0.93],
    0.091,
    0.074,
    0.044,
    0.025,
    0.047,
  ),
  "silver-crop": brush([-0.81, -0.48, -0.29, 0.02, 0.29, 0.51, 0.74], 0.051, -0.027, 0.03, 0.013),
  "copper-wolf-cut": perm(-0.19, 0.074, 0.045, [-1.01, -0.75, -0.38, -0.11, 0.21, 0.51, 0.88]),
  "champagne-quiff": brush([-0.89, -0.57, -0.31, 0.01, 0.38, 0.61], 0.095, -0.103, -0.025, 0.033),
  ivy: brush([-0.94, -0.62, -0.26, 0.17, 0.64], 0.087, -0.068, -0.019, 0.007),
  wet: brush([-0.73, -0.37, -0.14, 0.14, 0.51], 0.043, 0.024, 0.068, 0.011, -0.14),
  bowl: brush([-0.83, -0.47, -0.22, 0.12, 0.49, 0.76], 0.05, 0.034, 0.024, 0.006),
  crop: brush([-0.84, -0.54, -0.18, 0.08, 0.4, 0.71], 0.045, -0.035, 0.021, 0.009),
  chestnut: brush([-0.93, -0.67, -0.31, 0.098, 0.32, 0.63, 0.88], 0.068, 0.041, 0.026, 0.008),
  baby: brush([-0.77, -0.58, -0.34, -0.09, 0.13, 0.38, 0.56, 0.81], 0.049, 0.022, 0.029, 0.006),
  smart: brush([-0.94, -0.58, -0.24, 0.22, 0.61], 0.085, -0.095, 0.006, 0.023, 0.15),
  part: brush([-0.94, -0.42, -0.07, 0.24, 0.59, 0.98], 0.088, 0.086, 0.027, 0.022, -0.51),
  neat: brush([-0.97, -0.69, -0.33, 0.08, 0.34, 0.89], 0.07, 0.07, 0.026, 0.022, -0.12),
  dandy: brush([-0.86, -0.49, -0.19, 0.27, 0.55, 0.91], 0.078, 0.088, 0.044, 0.011),
  asym: brush([-0.91, -0.65, -0.23, 0.18, 0.46, 0.78], 0.073, -0.097, 0.048, 0.026),
  "curtain-bowl": brush([-0.95, -0.72, -0.35, 0.12, 0.45, 0.85], 0.081, 0.061, 0.03, 0.033),
  ink: brush([-1.14, -0.76, -0.32, 0.28, 0.79, 1.067], 0.075, 0.046, 0.029, 0.023, -0.09),
  curtain: brush([-1.12, -0.82, -0.45, 0.39, 0.76, 1.096], 0.091, 0.067, 0.028, 0.04, 0),
  chic: brush([-1.12, -0.78, -0.51, -0.173, 0.31, 0.69, 1.04], 0.073, 0.048, 0.022, 0.025, -0.12),
  vanilla: brush([-1.08, -0.74, -0.42, -0.02, 0.54, 0.81, 1.09], 0.092, -0.076, 0.022, 0.037, 0.36),
  elite: perm(0.16, 0.094, 0.037, [-0.99, -0.67, -0.29, 0.085, 0.53, 0.96]),
  perm: perm(0.34, -0.076, 0.041, [-0.89, -0.47, -0.13, 0.28, 0.63, 0.97]),
  cherry: perm(0, 0.067, 0.03, [-0.97, -0.72, -0.31, 0.23, 0.52, 0.92]),
  breeze: perm(0.57, -0.09, 0.031, [-1.11, -0.8, -0.52, -0.19, 0.34, 0.79]),
  coral: perm(0.43, -0.062, 0.015, [-0.93, -0.61, -0.18, 0.156, 0.61, 0.94]),
  comet: perm(-0.06, 0.042, 0.026, [-1, -0.69, -0.24, 0.047, 0.39, 0.76]),
  swirl: perm(0.061, 0.063, 0.018, [-1, -0.67, -0.38, 0.43, 0.74, 1.05]),
};
const { sin, cos, PI, abs } = Math;
const unified = new Set([
  "midnight-shag",
  "chestnut-curtains",
  "silver-crop",
  "copper-wolf-cut",
  "champagne-quiff",
  "ivy",
  "wet",
  "bowl",
  "crop",
  "chestnut",
  "smart",
  "part",
  "neat",
  "dandy",
  "ink",
  "chic",
  "curtain",
  "cherry",
  "coral",
  "perm",
  "curtain-bowl",
]);
export function reserveTips(id: string, lod: number) {
  const form = forms[id];
  return !form || lod === 2 ? 0 : (form.marks.length + (form.ringlets ? 6 : 0)) * (lod ? 29 : 135);
}
export function combTips(
  g: Groom,
  id: string,
  sides: number,
  shoulder: number,
  at: (t: number, u: number) => Point,
) {
  const form = forms[id];
  if (!form || g.lod === 2 || g.hat) return;
  const { marks, width, sweep, drop, wave, parted, ringlets } = form;
  const extra = ringlets || ["curtain", "ink", "vanilla", "chic"].includes(id);
  const strokes = extra ? [...marks, -1.51, 1.55, -2.16, 2.09, -2.8, 2.76] : marks;
  for (const [i, mark] of strokes.entries()) {
    const rear = abs(mark) > 1.4;
    if (g.lod && (rear || i % 2 === 1)) continue;
    const dir = rear
      ? Math.sign(mark)
      : parted === undefined
        ? Math.sign(sweep)
        : Math.sign(mark - parted);
    let a = mark;
    for (let j = 0; j < 4; j++) a = mark + 0.314 * sin(a);
    const u = Math.round((0.5 + a / (2 * PI)) * sides) / sides;
    const variation = sin(2.63 * i + mark);
    const path: Point[] = [];
    const arc = rear ? 0.099 : abs(sweep) * (1 + 0.24 * variation);
    const length = drop * (0.8 + 0.43 * variation);
    const axis: Point = [sin(mark), 0, cos(mark)];
    for (let j = 0; j <= 7; j++) {
      const t = j / 7,
        fall = t ** 3,
        tilt = sin(PI * t),
        curl = sin((ringlets ? 2.46 : 1.72) * PI * t + 0.38 * variation);
      const start = (rear ? 0.41 : 0.156) + 0.068 * variation;
      const [x, y, z] = at(shoulder * (start + (1 - start) * t), u);
      const lateral =
        dir *
        (arc * (0.34 * tilt + fall * (rear ? 0.55 : 0.81)) +
          wave * curl * t +
          0.011 * sin(2 * PI * t + 0.31 * variation) * tilt);
      const fan =
        (rear && !ringlets ? -0.032 : 0.024 * variation + (ringlets ? 0.029 : 0.008)) * fall;
      const lift =
        (0.011 + 0.006 * variation) * tilt +
        (ringlets ? 0.013 : 0.004) * fall +
        0.005 * curl -
        (unified.has(id) ? 0.006 : 0.028) * (1 - t) ** 3;
      const angle = mark * (0.67 + 0.33 * t);
      const raise = id === "ivy" ? -0.009 * tilt : -0.018 * tilt;
      path.push([
        x + sin(angle) * (lift + fan) + cos(angle) * lateral,
        y +
          raise -
          (rear ? 0.043 : length) * fall +
          wave * fall * (0.54 + curl) +
          0.016 * variation * tilt,
        z + cos(angle) * lift - sin(angle) * lateral,
      ]);
    }
    // Smooth sampled ridge relief in the direction of combing. Keep the
    // rooted first ring and the characteristic curled tips at full length.
    const guide = path.map((p, j): Point => {
      if (!j || j === path.length - 1) return p;
      const before = path[j - 1]!,
        after = path[j + 1]!;
      return [0, 1, 2].map((k) => 0.35 * p[k]! + 0.325 * (before[k]! + after[k]!)) as Point;
    });
    g.lock(guide, width * (0.93 + 0.22 * variation), {
      extrude: unified.has(id),
      steps: rear ? 11 : 13,
      depth: ringlets ? 0.72 : 0.55,
      widths: [0.16, 0.62 + 0.15 * variation, 0.99, 0.88 - 0.12 * variation, 0.54, 0.21, 0.012],
      out: axis,
      twist: dir * (ringlets ? 0.94 : 0.47 + 0.21 * variation),
      flow: rear && id === "vanilla" ? 0.38 : ringlets ? 0.17 : 0.081,
    });
  }
}
