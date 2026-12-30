import { frameLocks } from "./sweeps.ts";
import { MathUtils } from "three";
import type { Groom, Point } from "./groom.ts";
import { hairlines } from "./hairlines.ts";

const { smoothstep, lerp } = MathUtils;
const { abs, sin, cos, PI, tanh, exp, min, max } = Math;
const gauss = (v: number) => exp(-v * v);

type Drape = {
  part: number;
  length: number;
  opening: number;
  wave: number;
  flare: number;
  lift: number;
  width: number;
  ridges: number;
};
// The opening controls where the fringe becomes a full-length section.
// Positive flare turns the hem out. Wave sets lateral travel along the back.
const cuts: Record<string, Drape> = {
  bubble: {
    part: 0,
    length: 0.248,
    opening: 1.127,
    wave: 0.01,
    flare: 0.031,
    lift: 0.044,
    width: 0.405,
    ridges: 11,
  },
  rose: {
    part: 0.113,
    length: 0.427,
    opening: 1.815,
    wave: 0.05,
    flare: 0.002,
    lift: 0.037,
    width: 0.431,
    ridges: 10,
  },
  lilac: {
    part: 0.155,
    length: 0.356,
    opening: 1.768,
    wave: 0.038,
    flare: 0.018,
    lift: 0.059,
    width: 0.411,
    ridges: 11,
  },
  veil: {
    part: 0.41,
    length: 0.25,
    opening: 1.275,
    wave: 0.014,
    flare: -0.102,
    lift: 0.025,
    width: 0.423,
    ridges: 13,
  },
  violet: {
    part: 0,
    length: 0.412,
    opening: 1.763,
    wave: 0.009,
    flare: 0.009,
    lift: 0.016,
    width: 0.417,
    ridges: 16,
  },
  clip: {
    part: -0.01,
    length: 0.276,
    opening: 1.719,
    wave: 0.019,
    flare: -0.053,
    lift: 0.041,
    width: 0.422,
    ridges: 12,
  },
  ruby: {
    part: 0.226,
    length: 0.539,
    opening: 1.795,
    wave: 0.056,
    flare: -0.003,
    lift: 0.054,
    width: 0.441,
    ridges: 10,
  },
  maple: {
    part: 0.085,
    length: 0.26,
    opening: 1.785,
    wave: 0.023,
    flare: -0.018,
    lift: 0.022,
    width: 0.425,
    ridges: 13,
  },
};

function drape(g: Groom, id: string, style: Drape) {
  const { part, length, opening, wave, flare, lift, width, ridges } = style;
  const { lod } = g;
  const compact = id === "rose";
  const waveCut = compact || id === "lilac" || id === "ruby";
  const rows = (waveCut ? [22, 14, 9] : [24, 15, 9])[lod]!;
  const sides = (compact ? [54, 32, 16] : waveCut ? [66, 39, 22] : [72, 42, 22])[lod]!;
  const border = [4, 3, 2][lod]!;
  const finish = (rows - border) / rows;
  const straight = id === "violet",
    fringe = straight || id === "maple";
  const blonde = id === "veil",
    flick = id === "bubble";

  const line = hairlines[id]!;
  const gap = lod === 2 ? 0.019 : lod ? 0.005 : 0;
  const columns = Array.from({ length: sides }, (_, i) => {
    const u = i / sides,
      theta = (u - 0.5) * 2 * PI;
    const a = theta - 0.18 * sin(theta);
    const d = a - part,
      side = abs(a),
      sign = tanh(6 * d),
      facing = 1 - smoothstep(side, 0.73, 1.72);
    // A swept bob is tucked on the exposed side alone. Full bobs wrap
    // below both ears while the temple lock stops ahead of each ear.
    const cutAt = blonde && a > 0 ? 1.743 : opening;
    const tail = smoothstep(side, cutAt - 0.15, cutAt + 0.17);
    const f =
      ridges * a + 0.78 * sin(3 * a + part) + 0.511 * sin(5 * a - 0.44) + 0.207 * sin(8 * a + part);
    const split = fringe ? 0 : gauss(d / 0.12) * facing;
    const ear = smoothstep(side, 0.942, 1.296);
    const partRise = (flick ? 0.031 : id === "clip" ? 0.01 : 0) * gauss((side - 0.159) / 0.208);
    const eyebrow = fringe ? (straight ? 0.027 : 0.014) * gauss((cos(f + 0.2) - 0.87) / 0.36) : 0;
    const front = lerp(
      line(a) +
        0.004 * sin(17 * a + part) +
        0.003 * sin(23 * a) +
        partRise +
        eyebrow +
        (waveCut ? 0.028 * gauss((side - 0.52) / 0.501) : 0) -
        (id === "lilac" ? 0.067 * gauss((a - 0.451) / 0.221) : 0) -
        (id === "ruby" ? 0.049 * gauss((a + 0.215) / 0.316) : 0) -
        (id === "clip" ? 0.021 : flick || blonde ? 0 : 0.031) * gauss((side - 1.073) / 0.137),
      0.089 - 0.082 * gauss((side - 1.172) / 0.099) + 0.014 * gauss((side - 1.524) / 0.191),
      ear,
    );
    const up = flick ? 0.062 * gauss((side - 1.52) / 0.507) : 0;
    const lobe = 0.5 + 0.5 * cos(f + 0.16);
    const bottom =
      -length +
      up +
      (waveCut ? 0.051 : straight ? 0.013 : 0.022) * lobe ** 2 -
      0.011 +
      (blonde ? 0.029 * cos(a) : 0) +
      (waveCut ? 0.027 * cos(a * 7 - 0.47) : 0.006 * sin(7 * a + part));
    const end = lerp(front, bottom, tail);
    const drop = end + 0.033;
    const stop = drop > 0.112 ? Math.acos((drop - 0.112) / 0.467) : PI / 2 + (0.112 - drop) / 0.467;
    return { a, side, d, sign, tail, split, facing, f, stop, end };
  });
  const section = (u: number) => columns[Math.round(u * sides) % sides]!;
  const profile = (u: number, t: number) => {
    const { f, a } = section(u);
    const bend = waveCut ? 1.14 : straight ? 0.41 : 0.894;
    const fold = f + bend * sin(5.1 * t + 2 * a) + 0.241 * sin(7 * t - 4 * a);
    return 0.824 * cos(fold) - 0.179 * cos(2 * fold + 0.64);
  };
  const at = (t: number, u: number): Point => {
    const { a, side, d, sign, tail, split, facing, stop, end } = section(u);
    const v = min(1, t / finish);
    const lip = (max(0, (t - finish) / (1 - finish)) * PI) / 2;
    const path = lerp(0.005, stop, v),
      arc = min(PI / 2, path),
      radial = sin(arc);
    const h = 0.112 + 0.467 * (cos(arc) - path + arc);
    const backTurn = smoothstep(path, 0.52, 2.74) * tail;
    const coat = smoothstep(path, 0.017, 0.89);
    const brush = sin(PI * smoothstep(path, 0.02, 1.76));
    const sweep = blonde
      ? 0.628 * (1 - smoothstep(path, 0.08, 2.18))
      : fringe
        ? (straight ? 0 : 0.373) * (1 - smoothstep(path, 0.26, 1.47))
        : -sign * (0.117 * brush + 0.092 * (1 - coat));
    const sway = sin(
      (waveCut ? 6.12 : 4.55) * path + 0.18 * cos(4 * a) + (id === "lilac" ? -0.29 : 0.32),
    );
    const angle =
      a +
      facing * sweep +
      (id === "clip" ? 0.288 : 0.148) * sin(2 * a) * brush +
      0.043 * sin(3 * a + part) * sin(PI * v) +
      tail *
        (0.067 * sin(2 * a) * sin(3.5 * path) +
          wave *
            (waveCut ? 1.63 : 0.97) *
            (waveCut ? 0.88 * tanh(4 * sin(a)) + 0.16 : cos(4 * a + 0.44)) *
            sway *
            coat);
    const folds = profile(u, t);
    const depth = (straight ? 0.011 : waveCut ? 0.033 : 0.018) * folds;
    const rise =
      lift *
      (fringe ? 1 : 1 - split) *
      facing *
      brush *
      (1 - 0.36 * sign) *
      gauss((d + 0.114) / 0.964);
    const parting =
      (split * 0.027 + 0.006 * gauss(d / 0.28) * facing) * sin(PI * min(1, path / 1.62));
    // Keep the established shoulder width and length. Bring the roots
    // inward above the ears, then open individual waves below the jaw.
    const anchor = smoothstep(v, 0.21, 0.76) * (1 - smoothstep(-h, 0.016, 0.212));
    const liftAway = sin(PI * v) * gauss((abs(d) - 0.39) / 0.31) * facing;
    const openBrow = waveCut || flick || id === "clip";
    const settle =
      anchor *
      (0.014 + 0.011 * (1 - tail)) *
      (blonde ? 0.58 : 1) *
      (1 - 0.72 * gauss((side - 1.146) / 0.246));
    const bulge =
      (depth * (0.41 + 0.59 * coat) +
        rise -
        parting +
        (openBrow ? 0.017 : 0.004) * liftAway -
        settle) *
      radial;
    const curl = smoothstep(v, 0.742, 1) * tail;
    const endBend =
      flare * curl -
      (straight ? 0.043 : flick ? 0.028 : 0.054) * curl ** 4 +
      (waveCut ? 0.039 : 0.022) * sin(v * PI) * backTurn +
      (straight ? 0.037 : 0.031) * gauss((v - 0.852) / 0.123) * tail;
    const roll = flick ? 0.072 * gauss((v - 0.933) / 0.104) * tail : 0;
    const r = radial ** 0.918;
    let y = h + cos(arc) * bulge + rise * 0.55;
    let rx = (width + gap + bulge + endBend + roll) * r;
    let rz = (0.379 + gap + bulge + 0.7 * endBend) * r;
    // Taper along the scalp ahead of each ear. A thin return under
    // the bangs keeps the tips readable from a true side view.
    const temple = gauss((side - 1.429) / 0.318) * smoothstep(v, 0.52, 1) * (1 - tail);
    // Individual troughs must close against the skull before turning
    // under. A deep wave may otherwise expose skin above the ear.
    const close = smoothstep(side, 0.82, 1.09) * (1 - tail) * smoothstep(v, 0.47, 0.89);
    const seat = (0.354 + gap) * r;
    rx = lerp(rx - 0.027 * temple, max(seat, rx - 0.031 * temple), close);
    rx = lerp(rx, seat + 0.007 * folds, 0.784 * close);
    rz -= 0.018 * temple;
    const returnToBrow = (1 - tail) * smoothstep(v, 0.67, 1);
    rz -= (waveCut ? 0.026 : 0.015) * returnToBrow;
    const root = gauss(d / 0.54) * (1 - tail);
    if (id === "clip" || flick) {
      // Fold the parted curtain into the same surface as the underside.
      // Keep the barrette anchored to its actual meridian at every LOD.
      const swoop = gauss((abs(d) - 0.39) / 0.25) * gauss((v - 0.67) / 0.34);
      const fold = gauss((abs(d) - 0.695) / 0.176) * gauss((v - 0.76) / 0.22);
      rx += 0.025 * swoop - 0.012 * fold;
      rz += 0.027 * swoop - 0.021 * fold;
      y += 0.021 * swoop - 0.023 * fold;
    }
    if (waveCut || flick || id === "clip") {
      const ridge = gauss((abs(d) - 0.295) / 0.173) * gauss((v - 0.685) / 0.278);
      y += ridge * (id === "ruby" ? 0.033 : 0.038);
      rz += root * ridge * 0.018;
    }
    // The underside shares the outer hem's tangent and turns back onto
    // the head. Fold both faces together when the head turns.
    const tuck = 1 - cos(lip);
    if (lip > 0) {
      y = lerp(y, end, sin(lip)) + 0.017 * tuck + tail * 0.117 * tuck ** 3;
      const under = max(0.18, 1 - ((y - 0.113) / 0.425) ** 2) ** 0.5;
      rx = lerp(rx, lerp(0.286 * under, 0.225, tail), tuck);
      rz = lerp(rz, lerp(0.246 * under, 0.23, tail), tuck);
    }
    const rollIn = (1 - tuck) * tail;
    const unroll = waveCut ? (1 - tuck) * tail * smoothstep(v, 0.42, 1) : 0;
    const back = smoothstep(side, 1.76, 2.82);
    const spiral = sin(8.72 * v + sin(3 * a) * 0.5 + 0.35);
    const x =
      rx *
        sin(angle) *
        (1 - (blonde ? 0.208 : 0) * smoothstep(v, 0.74, 1) * gauss((a + 0.727) / 0.49)) +
      part * 0.215 * (1 - v) ** 2 +
      wave * sway * backTurn * (waveCut ? 0.78 : 0.58) * sin(a) * rollIn +
      unroll * (0.046 * back * spiral + 0.024 * sin(3 * a) * folds * curl);
    const z =
      rz * cos(angle) -
      0.018 -
      0.026 * tail * coat +
      0.013 * (1 - radial) +
      wave * cos((waveCut ? 5.6 : 4.7) * path + sin(5 * a)) * backTurn * rollIn -
      unroll * 0.016 * back * folds;
    return [x, y, z];
  };
  const bands = new Set(
    [0.103, 0.253, 0.412, 0.621, 0.747, 0.897].map((t) => Math.round(sides * t)),
  );
  const streaks =
    id === "lilac"
      ? { color: "#fff0fc", at: (_t: number, c: number) => bands.has(c) }
      : blonde
        ? {
            color: "#ef95ab",
            at: (t: number, c: number) => t > finish && c / sides > 0.206 && c / sides < 0.501,
          }
        : undefined;
  g.surface(
    rows,
    sides,
    {
      repeat: 6,
      density: (t, u) => {
        const { tail, side } = section(u);
        // Only the edge turning onto skin softens. Keep hanging bangs
        // and free ends saturated, including fixed-color tips.
        const scalp = fringe || blonde ? smoothstep(side, 0.83, 1.2) : 1;
        return 1 - (1 - tail) * scalp * smoothstep(t, finish - 0.019, finish + 0.129);
      },
      openHem: true,
      ...(streaks ? { streaks } : {}),
      comb: (t, u) =>
        u + 0.023 * sin(2 * PI * u) * sin(4 * t) * sin(PI * t) + 0.006 * sin(6 * PI * u + 4 * t),
      fiber: (t) => min(1, t / (finish + 0.09)),
      tint: (t, u) => {
        const { split, facing } = section(u);
        const edge = 1 - smoothstep(t, 0.005, 0.16);
        const depth = (straight ? 0.096 : 0.237) * profile(u, t);
        return (
          (0.956 +
            depth * (1 - edge) -
            0.16 * split * sin(PI * t) -
            0.08 * edge -
            0.06 * facing * edge) *
          (1 - 0.22 * smoothstep(t, finish - 0.03, 1))
        );
      },
      weight: (_t, _u, y) =>
        length * 0.88 * smoothstep((id === "clip" ? 0.139 : 0.181) - y, 0, length + 0.168),
    },
    at,
  );
  // Place both ends of the barrette on its own section of the fringe.
  if (id === "clip" && !g.hat) {
    // Sample the two neighboring columns at the same height. Matching by
    // row number instead would put the clip on the cheek at low detail.
    const point = (offset: number): Point => {
      const column = (0.613 + 0.092 * offset) * sides;
      const i = Math.floor(column);
      const y = 0.164 + 0.129 * offset;
      const anchor = (c: number) => {
        const u = c / sides;
        const t = (Math.acos((y - 0.112) / 0.467) * finish) / section(u).stop;
        return at(Math.min(finish, t), u);
      };
      const left = anchor(i),
        right = anchor(i + 1);
      return [
        1.024 * lerp(left[0], right[0], column - i),
        y,
        1.034 * lerp(left[2], right[2], column - i),
      ];
    };
    g.lock([point(0), point(0.333), point(0.667), point(1)], 0.03, {
      depth: 0.67,
      out: [0.62, 0.28, 0.71],
      color: "#d8182a",
      widths: [0.52, 1, 1, 1, 1, 1, 0.52],
      flow: 0,
      steps: 10,
    });
  }
}
export function drapedCut(g: Groom, id: string): boolean {
  const style = cuts[id];
  if (!style) return false;
  frameLocks(g, id);
  drape(g, id, style);
  return true;
}
