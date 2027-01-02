import { MathUtils } from "three";

const { abs, sin, cos, tanh, exp, PI } = Math;
const { smoothstep } = MathUtils;
const mound = (distance: number, width: number) => exp(-((distance / width) ** 2));

type Guide = {
  turn: number;
  height: number;
  // Azimuths of the visible locks at the brow, in growth order.
  locks: number[];
  tie?: "twins" | "high" | "low";
  wave?: number;
  tight?: boolean;
};

// Follow the landmarks of the fringe. The spaces between adjacent locks
// set their widths, so a broad roll can end beside a narrow wispy lock.
const fringe = (turn: number, height: number, ...locks: number[]): Guide => ({
  turn,
  height,
  locks,
});
const crop = (turn: number, height: number, ...locks: number[]): Guide => ({
  ...fringe(turn, height, ...locks),
  tight: true,
});
const gather = (
  tie: NonNullable<Guide["tie"]>,
  turn: number,
  height: number,
  ...locks: number[]
): Guide => ({ ...fringe(turn, height, ...locks), tie });
const bob = (wave: number, turn: number, height: number, ...locks: number[]): Guide => ({
  ...fringe(turn, height, ...locks),
  wave,
});

const guides: Record<string, Guide> = {
  // Parted, cropped and swept fringes.
  surya: fringe(-0.15, 0.046, -1.077, -0.765, -0.475, -0.319, 0.123, 0.332, 0.64, 1.052),
  "bara-pendek": fringe(0.15, 0.035, -1.105, -0.807, -0.63, -0.34, -0.15, 0.346, 0.681, 1.04),
  wet: fringe(0.16, 0.038, -0.91, -0.55, -0.239, 0.215, 0.578, 0.91),
  bowl: fringe(-0.058, 0.027, -0.87, -0.484, -0.096, 0.263, 0.68, 0.958),
  swirl: fringe(-0.14, 0.036, -0.827, -0.395, 0.451, 0.819),
  coral: fringe(-0.91, 0.058, -0.834, -0.371, 0.213, 0.689),
  smart: fringe(0.67, 0.067, -0.964, -0.558, -0.14, 0.37, 0.789),
  part: fringe(0.33, 0.05, -0.846, -0.342, 0.066, 0.406, 0.813),
  chic: fringe(-0.18, 0.052, -0.885, -0.481, 0.104, 0.471, 0.822),
  neat: fringe(0.226, 0.051, -0.864, -0.213, 0.103, 0.638),
  elite: fringe(0.38, 0.061, -0.787, -0.351, 0.062, 0.631, 1.024),
  baby: fringe(0.088, 0.037, -0.94, -0.627, -0.338, 0.122, 0.449, 0.811),
  comet: fringe(-0.39, 0.064, -0.864, -0.54, -0.055, 0.49, 0.837),
  breeze: fringe(-1.03, 0.062, -0.884, -0.437, 0.028, 0.392, 0.844),
  dandy: fringe(0.906, 0.058, -0.928, -0.418, 0.07, 0.537, 0.841),
  chestnut: fringe(-0.089, 0.041, -0.965, -0.663, -0.365, 0.043, 0.441, 0.73, 0.976),
  perm: fringe(0.435, 0.056, -0.81, -0.268, 0.205, 0.707, 1.114),
  crop: crop(0.399, 0.029, -0.93, -0.57, -0.25, 0.021, 0.379, 0.661, 0.917),
  asym: fringe(-1.014, 0.061, -0.824, -0.369, 0.097, 0.501, 0.846),
  "curtain-bowl": fringe(-0.155, 0.034, -0.775, -0.291, 0.091, 0.395, 0.773),
  cherry: fringe(0.217, 0.068, -1.032, -0.641, -0.114, 0.303, 0.855),
  sprout: fringe(0.146, 0.048, -0.865, -0.531, -0.136, 0.306, 0.613, 0.901),
  gloomy: fringe(0.718, 0.059, -0.974, -0.702, -0.18, 0.121, 0.515, 0.798),

  // Bob and shoulder-length cuts. Positive wave bends the ends inward.
  ink: bob(0.022, 0.143, 0.036, -0.969, -0.506, -0.058, 0.293, 0.672),
  curtain: bob(-0.037, -0.084, 0.046, -0.842, -0.379, 0.341, 0.747),
  forest: bob(0.028, 0.068, 0.026, -0.931, -0.621, -0.364, -0.12, 0.178, 0.511, 0.853),
  vanilla: bob(0.082, 0.981, 0.063, -0.817, -0.285, 0.247, 0.69, 0.988),
  onyx: bob(0.012, 0.067, 0.027, -0.828, -0.507, -0.094, 0.328, 0.697),

  // Keep the comb direction leading into the actual fastener.
  cornrows: gather("low", -0.021, 0.004, -0.777, -0.449, 0, 0.422, 0.841),
  bow: gather("low", -0.893, 0.052, -0.863, -0.359, 0.15, 0.587, 0.866),
  antenna: gather("high", 0.059, 0.011, -0.832, -0.364, 0.239, 0.735),
  cocoa: gather("low", -0.399, 0.041, -0.865, -0.446, -0.082, 0.278, 0.779),
  oasis: gather("twins", -0.059, 0.023, -0.896, -0.366, 0.362, 0.805),

  // Raised crests, short fades and sculpted peaks.
  ivy: crop(-0.629, 0.038, -0.846, -0.439, 0.107, 0.426, 0.751),
  silver: crop(0.191, 0.008, -0.816, -0.493, -0.143, 0.167, 0.526, 0.799),
};

// Sample once per meridian. The envelope, bend and relief share the
// same longitudinal guide, including at the seam behind the head.
export function contour(id: string, a: number, part: number | null, phase: number) {
  const guide = guides[id];
  if (!guide) return;
  const { turn, height, locks, tie, wave = 0, tight } = guide;
  const side = abs(a);
  const front = 1 - smoothstep(side, 0.83, 1.65);
  const rear = smoothstep(side, 1.24, 2.04);
  const ear = mound(side - 1.371, 0.423);
  const shadow = id === "cornrows";
  const parting = part === null ? 0 : tanh((a - part) * 5.6);
  const spread = part === null ? 1 : 1 - 0.87 * mound(a - part, 0.165);
  const soft = id === "oasis" ? 0.35 : 1;
  const width = tight || shadow ? 0.23 : 1;
  let crest = 0;
  for (const [i, center] of locks.entries()) {
    const left = locks[i - 1] ?? center - 0.434;
    const right = locks[i + 1] ?? center + 0.434;
    const radius = (a < center ? center - left : right - center) * 0.433;
    crest += mound(a - center, radius) * (0.86 + 0.14 * cos(center * 4.9 + phase));
  }
  // Large waves start together, then part at different heights. Reduce
  // their relief near a short fade or under a tight knot.
  const scale = height * crest * spread;
  const lead =
    id === "comet" || id === "chic" || id === "gloomy" ? 0.019 : tight || wave ? 0.007 : 0.012;
  const start = 0.51 + 0.084 * sin(a * 4 + phase);
  const fold = (tight ? 14 : 10) * a + 0.771 * cos(3 * a + phase) + 0.56 * sin(5 * a);
  const drift = sin(a * 4 + phase) * 0.21;
  const temple = 0.205 * ear * tanh(4 * a);
  const tieBend = tie === "twins" ? 0.381 * sin(2 * a) : (tie === "low" ? 0.483 : 0.317) * sin(a);
  return {
    shade: (crest - 0.52) * front * spread,
    tip: lead * (crest - 0.435) * front,
    // The shoulder and rolled underside share the same offset. The
    // sideburn tips and ends keep their own original height landmarks.
    edge: (0.46 + 0.54 * cos(fold)) * Math.min(0.018, abs(wave) * 0.58),
    at(path: number, v: number, tail: number) {
      const lift = sin(PI * smoothstep(path, 0.03, 1.598));
      const bend = sin(PI * v);
      const pathRoll = sin(PI * smoothstep(path, 0.036, 1.837));
      // Sweep the forelock from its own part rather than turning the
      // nape around the same axis. At the edge the original azimuth wins.
      const arc =
        part === null
          ? -turn * (1 - smoothstep(path, 0.168, 1.541))
          : (0.368 * parting - turn * 0.456) * lift;
      const turnOut = 0.073 * sin(PI * 2 * v) * sin(3 * a - phase);
      const growth = tie
        ? tieBend * (tie === "high" ? lift : pathRoll)
        : sin(path * 3.124 + drift) * (0.124 + 0.63 * wave);
      const edge = smoothstep(v, 0.782, 1);
      const curve = wave * 1.473 * tail * sin(7.26 * v + 2.109 * sin(a) + phase);
      const angle =
        front * arc + soft * (width * (temple * lift + turnOut) + rear * growth + curve);
      const brow = scale * (0.24 * bend + 1.103 * mound(v - start, 0.338)) * (1 - 0.883 * edge);
      const grooves = cos(fold + drift * path + 0.344 * sin(path * 2.17));
      const folds = (0.021 + 0.027 * grooves) * sin(PI * v * 0.918);
      const flanks = 0.026 * ear * pathRoll + folds;
      const curl =
        tail *
        (abs(wave) * (0.67 * mound(v - 0.819, 0.153) - 0.47 * edge) +
          0.018 * cos(fold + 1.562) * smoothstep(v, 0.628, 1));
      const partLift = parting * parting * 0.012 * pathRoll * front;
      const relief = brow * front + soft * (width * (1 - front) * flanks + partLift) + curl;
      return { angle, relief };
    },
  };
}
