import { MathUtils } from "three";
import type { Groom, Point } from "./groom.ts";
import { addTies } from "./ties.ts";
import { scalpPoint } from "./plume.ts";

const { sin, cos, abs, exp, PI, min, max, tanh } = Math;
const { smoothstep: step, lerp } = MathUtils;
const bump = (d: number, width: number) => exp(-(d * d) / (width * width));
const sides = [-1, 1];

// Each swept edge is part of the main surface. Only curling tips emerge
// from it, so even the long, eye-length fringe has no second hairline.
type Pattern = { part: number; lift: number; brow: (a: number) => number };
const patterns: Record<string, Pattern> = {
  honey: {
    part: 0.02,
    lift: 0.051,
    brow: (a) => 0.284 + 0.022 * sin(4 * a) - 0.032 * bump(a, 0.12) - 0.048 * bump(a + 0.73, 0.2),
  },
  mint: {
    part: 0,
    lift: 0.048,
    brow: (a) => 0.281 - 0.032 * bump(a, 0.138) - 0.11 * step(abs(a), 0.29, 1),
  },
  plait: {
    part: 0.23,
    lift: 0.047,
    brow: (a) =>
      0.279 -
      0.02 * bump(a - 0.21, 0.14) -
      0.067 * bump(a + 0.82, 0.26) -
      0.028 * step(abs(a), 0.53, 1),
  },
  waterfall: {
    part: 0.01,
    lift: 0.029,
    brow: (a) => 0.291 - 0.013 * bump(a, 0.117) - 0.078 * step(abs(a), 0.352, 1),
  },
  peach: {
    part: 0.024,
    lift: 0.051,
    brow: (a) => 0.293 - 0.011 * bump(a - 0.024, 0.16) - 0.129 * step(abs(a), 0.328, 1.034),
  },
  sport: {
    part: 0.247,
    lift: 0.039,
    brow: (a) => 0.288 - 0.018 * bump(a - 0.22, 0.136) - 0.121 * step(abs(a - 0.127), 0.194, 1.14),
  },
  kitsch: {
    part: 0.017,
    lift: 0.031,
    brow: (a) => 0.189 - 0.062 * bump(a + 0.041, 0.158) - 0.075 * step(abs(a), 0.24, 0.743),
  },
  dumpling: {
    part: 0.049,
    lift: 0.027,
    brow: (a) => 0.144 + 0.018 * sin(21 * a) + 0.033 * bump(abs(a) - 0.36, 0.198),
  },
  iris: {
    part: 0.416,
    lift: 0.036,
    brow: (a) => 0.151 + 0.111 * step(a, -0.44, 0.341) - 0.148 * step(a, 0.415, 1),
  },
  vixen: {
    part: 0.31,
    lift: 0.054,
    brow: (a) => 0.149 + 0.12 * step(a, -0.34, 0.349) - 0.201 * step(a, 0.336, 1.126),
  },
  spiral: {
    part: 0.226,
    lift: 0.057,
    brow: (a) => 0.174 + 0.089 * step(a, -0.382, 0.255) - 0.1 * step(a, 0.297, 1.036),
  },
  ivory: {
    part: 0.012,
    lift: 0.064,
    brow: (a) => 0.294 - 0.021 * bump(a, 0.128) - 0.088 * step(abs(a), 0.295, 1),
  },
  blush: {
    part: 0,
    lift: 0.049,
    brow: (a) => 0.255 - 0.119 * step(abs(a), 0.262, 0.821),
  },
  citrus: {
    part: 0,
    lift: 0.033,
    brow: (a) => 0.146 + 0.017 * cos(a * 17),
  },
  ocean: {
    part: 0,
    lift: 0.043,
    brow: (a) => 0.157 + 0.041 * bump(abs(a) - 0.56, 0.15) + 0.012 * sin(a * 16),
  },
  aqua: {
    part: 0.36,
    lift: 0.048,
    brow: (a) => 0.144 + 0.149 * step(a, -0.32, 0.46) - 0.17 * step(a, 0.51, 1.12),
  },
  brush: {
    part: 0,
    lift: 0.037,
    brow: (a) => 0.295 - 0.014 * bump(a, 0.15) - 0.011 * sin(4 * a) ** 2,
  },
  plum: {
    part: 0,
    lift: 0.07,
    brow: (a) => 0.294 - 0.044 * bump(a, 0.149) - 0.105 * step(abs(a), 0.3, 1.12),
  },
  berry: {
    part: -0.48,
    lift: 0.052,
    brow: (a) => 0.305 - 0.397 * step(a, -0.52, 0.635) + 0.088 * step(a, 0.657, 1),
  },
  punk: {
    part: -0.4,
    lift: 0.045,
    brow: (a) => 0.295 - 0.351 * step(a, -0.37, 0.68) - 0.102 * bump(a - 0.881, 0.205),
  },
  samurai: { part: 0, lift: 0.046, brow: (a) => 0.293 - 0.018 * bump(a, 0.18) },
};

function crown(g: Groom, id: string, pattern: Pattern) {
  const { part, brow, lift } = pattern;
  const twoBlock = id === "samurai" || id === "hawk";
  const upsweep = ["peach", "sport", "plum", "waterfall", "brush"].includes(id);
  const shaved = twoBlock || id === "punk";
  const mini = id === "ocean" || id === "citrus";
  const twin = mini || ["aqua", "blush", "kitsch", "dumpling", "spiral"].includes(id);
  const drape = id === "berry" || id === "punk";
  const low = ["mint", "honey", "plait", "ivory"].includes(id);
  const parted = low || ["plum", "ivory", "blush", "peach", "waterfall", "sport"].includes(id);
  const { lod } = g;
  const rows = [17, 11, 7][lod]!,
    n = (id === "spiral" ? [54, 26, 18] : [54, 30, 18])[lod]!;
  const edge = (rows - (lod === 0 ? 3 : lod === 1 ? 2 : 1)) / rows;
  const sections = Array.from({ length: n }, (_, i) => {
    const a = (i / n - 0.5) * 2 * PI;
    const side = abs(a),
      rear = step(side, 1.28, 2.17),
      front = 1 - step(side, 0.84, 1.44);
    const ear =
      0.06 -
      (shaved ? 0.078 : 0.061) * bump(side - 1.167, 0.081) +
      (shaved ? 0.022 : 0.05) * bump(side - 1.59, 0.28);
    const hem = lerp(
      lerp(
        ear,
        !lod ? -0.222 : -0.239,
        step(side, 1.569, id === "berry" ? 2.209 : low ? 2.323 : 2.421),
      ),
      brow(a) + (upsweep ? 0 : 0.004 * sin(17 * a + part) + 0.002 * sin(29 * a + 0.51)),
      1 - step(side, shaved ? 0.61 : 0.51, 1.206),
    );
    const rolled = hem + (lod === 2 ? 0.029 : 0.022);
    const end = (rolled - 0.113) / 0.457;
    const stop = end > 0 ? Math.acos(end) : PI * 0.5 - end;
    const pull =
      id === "berry"
        ? 0.351
        : id === "punk"
          ? 0.509
          : id === "aqua" || id === "vixen" || id === "iris" || id === "spiral"
            ? -0.531
            : id === "ocean"
              ? -0.217
              : 0;

    return { a, side, rear, front, hem, stop, pull };
  });
  const section = (u: number) => sections[Math.round(u * n) % n]!;
  const fade = (y: number, u: number) => {
    const { a, side } = section(u);
    const temple =
      step(side, 0.49, 0.86) *
      (id === "punk" ? (1 - step(a, -0.23, 0.48)) * (1 - step(side, 1.72, 2.35)) : 1);
    const hairline = 0.283 - 0.069 * step(side, 1.42, 2.073) - 0.233 * step(side, 1.93, PI);
    return temple * (1 - step(y, hairline - 0.097, hairline + 0.027));
  };
  // The fold and its valley move together. The low knots narrow into the
  // nape. The high pair gathers over the ear from the central part.
  const comb = (u: number, v: number) => {
    const { a, side, stop, front } = section(u);
    // One continuous whorl around the high knot. The azimuth remains
    // monotone across the brow and nape, avoiding a mirrored chevron.
    if (upsweep)
      return (
        (u - 0.5) * 2 * PI + 0.051 * sin(3 * a + 2 * v) + 0.064 * sin(1.2 + 5 * v + a) * sin(PI * v)
      );
    const p = stop * v,
      arc = PI - side;
    const tuck = step(side, 0.683, 1.946);
    if (id === "berry")
      return (
        (u - 0.5) * 2 * PI + 0.513 * v - 0.124 * sin(5 * v + 2 * a) + 0.095 * sin(8 * v) * sin(a)
      );
    // Continuous UV field with separate central folds on the two sides.
    const down = twin ? 1.17 : twoBlock ? 0.686 : -0.311;
    const bend = sin(2.06 * p + 1.42 * arc) * sin(p * 1.21);
    const fromPart =
      PI -
      Math.hypot(a - part, 0.088) +
      (parted ? 0.404 : drape ? 0.627 : 0.154) * p +
      0.069 * bend;
    const align = step(arc, 0.119, 1.156);
    const rise = twin ? lerp(0.63, 0.92, align) : lerp(0.232, 0.796, align);
    const toTie = low
      ? arc * (0.634 + 0.274 * step(p, 0.51, 2.02)) + 0.443 * p + 0.109 * bend
      : arc + 0.128 * bend + down * p * rise;
    const follow = twin || low ? tuck : step(side, 0.812, 2.32);
    const root = lerp(fromPart, toTie, follow);
    return root + 0.038 * sin(3 * a + 5 * v) * sin(PI * v) * front;
  };
  const relief = (v: number, u: number) => {
    if (upsweep) {
      const az = comb(u, v);
      const roll = 13 * az - 0.33 * cos(5 * az) + 0.55 * sin(2 * az);
      return 0.81 * cos(roll) - 0.164 * cos(2 * roll + 0.38);
    }
    const a = comb(u, v) * (low || twin ? 7 : 9);
    return 0.812 * cos(a) - 0.195 * cos(2 * a + 0.52);
  };
  const valley = (a: number, v: number) => {
    const line = bump(PI - abs(a), 0.106);
    return (twin || low ? line : 0) * step(v, 0.02, 0.19);
  };
  const at = (t: number, u: number): Point => {
    const { a, rear, front, hem, stop, pull } = section(u);
    const v = min(1, t / edge),
      lip = max(0, (t - edge) / (1 - edge));
    // Concentrate the last few samples at the sharp turn above the
    // neckline. Coarse distant chords otherwise cut through the neck.
    const drapeAtTemple = upsweep ? 0.088 * bump(abs(a) - 0.78, 0.512) * step(v, 0.28, 0.804) : 0;
    const p =
        stop * (v + ((lod === 2 ? 0.099 : lod ? 0.032 : 0) * rear + drapeAtTemple) * sin(v * PI)),
      h = sin(min(PI * 0.5, p)),
      arch = sin(v * PI);
    const parting = tanh((a - part) * 5.3);
    const tuck = 1 - cos(lip * PI * 0.5);
    const follow = step(p, 0.07, 1.79);
    const sweep = -pull * (1 - follow) * lerp(0.189, 1, front);
    const fan = parted ? -0.081 * parting * sin(PI * step(p, 0.1, 1.63)) : 0;
    // Rear V parting leads towards the two high ties. The low braids
    // gather from the inverse direction, curving down behind each ear.
    const sweepBack = twin
      ? 0.294 * sin(2 * a) * sin(PI * step(p, 0.03, 2.33))
      : low
        ? -0.169 * sin(2 * a) * sin(PI * step(p, 0.06, 2.36))
        : id === "berry"
          ? -0.167 * sin(a - 2.47) * step(p, 0.06, 2)
          : 0.285 * sin(a) * arch;
    const zigzag =
      id === "citrus" && !lod
        ? 0.079 * bump(PI - abs(a), 0.159) * (Math.round(14 * v) % 2 === 0 ? 1 : -1)
        : 0;
    const angle = upsweep
      ? a +
        (0.603 * sin(a) + 0.152 * sin(2 * a) + 0.044 * sin(3 * a - 0.85)) *
          arch *
          (1 - 0.86 * bump(abs(a) - 1.413, 0.27) * step(v, 0.8, 1))
      : a +
        sweep +
        lerp(fan, sweepBack, 1 - front) +
        0.056 * sin(2 * PI * v) * sin(a * 3 + part) +
        zigzag;
    const ruffle = relief(v, u);
    const dark = shaved ? fade(0.113 + 0.456 * cos(p), u) : 0;
    const roll = upsweep
      ? lift * front * arch * (1.07 + 0.31 * cos(4 * a))
      : lift * front * (1 - (parted ? 0.85 : 0) * bump(a - part, 0.169)) * arch * h;
    const reliefSize = upsweep
      ? arch * (0.013 + 0.026 * ruffle) +
        roll +
        (lod === 2 ? 0.024 * bump(abs(a) - 0.89, 0.27) * bump(v - 0.804, 0.22) : 0)
      : (0.011 + 0.026 * ruffle) * arch + roll - 0.011 * valley(a, v);
    const ease = lod === 2 ? 0.021 : lod ? 0.007 : 0;
    const earNotch = bump(abs(a) - 1.568, 0.261) * step(v, 0.753, 1);
    const cheek = step(v, 0.61, 1) * bump(abs(a) - 1.165, 0.451);
    const mass = 0.021 + ease + reliefSize * (1 - dark) - 0.004 * earNotch - 0.004 * cheek;
    const y0 = 0.113 + 0.457 * (cos(min(PI * 0.5, p)) - max(0, p - PI * 0.5));
    let y = y0 + max(0, cos(p)) * (mass - 0.038) + 0.008 * front * arch;
    let rx = (0.355 + mass) * h ** 0.885,
      rz = (0.33 + mass) * h ** 0.885;
    if (drape) {
      const temple = step(v, 0.43, 0.97) * front;
      rz -= 0.024 * temple;
    }
    if (y < 0.096) {
      const curve = step(-y, -0.096, 0.08) * (drape && a > 0 ? 1 - front : 1);
      const under = Math.sqrt(max(0.095, 1 - ((y - 0.095) / 0.336) ** 2));
      const clearance = rear * (lod === 2 ? 0.024 : lod === 1 ? 0.008 : 0);
      rx = lerp(rx, 0.376 * under + 0.026 + clearance, curve);
      rz = lerp(rz, 0.35 * under + 0.017 + clearance, curve);
    }
    if (lip) {
      y = lerp(y, hem, sin(lip * PI * 0.5)) + 0.013 * tuck * tuck;
      const inner = max(0.04, 1 - ((y - 0.11) / 0.43) ** 2) ** 0.44 * (1 - 0.67 * rear);
      rx = lerp(rx, 0.286 * inner, tuck);
      rz = lerp(rz, 0.272 * inner, tuck);
    }
    const origin = (1 - v) ** 2;
    const x = rx * sin(angle) + part * 0.217 * origin;
    const z = -0.014 + rz * cos(angle) - (low ? 0.019 : twin ? 0.065 : 0.098) * origin;
    if (!dark) return [x, y, z];
    // Hug the same head-local meridians as the crop. Carry a little
    // length behind a two-block cut, then taper under the occiput.
    const thickness = [0.004, 0.009, 0.019][lod]! + 0.009 * (1 - dark) + 0.018 * rear;
    const near = scalpPoint(y, angle, thickness);
    const sit = dark * (1 - tuck);
    return [lerp(x, near[0], sit), y, lerp(z, near[2], sit)];
  };
  const density = (t: number, u: number) => {
    const { a, side, stop, hem } = section(u);
    const edgeFade = 1 - step(t, edge - (twoBlock && side < 0.73 ? 0.031 : 0.049), edge + 0.093);
    if (id === "citrus" && side > PI - 0.04) return edgeFade * (1 - 0.71 * step(t, 0.055, 0.159));
    if (!shaved) return edgeFade;
    const p = stop * min(1, t / edge);
    const y = 0.113 + 0.457 * (cos(min(PI * 0.5, p)) - max(0, p - PI * 0.5));
    const close = 0.56 * fade(y, u) + 0.24 * fade(y - 0.076, u) + 0.2 * fade(y + 0.074, u);
    const length = step(y, hem + 0.015, 0.297 - 0.176 * step(abs(a), 1.49, PI));
    const buzz = id === "punk" ? 0.308 : id === "hawk" ? 0.5 : 0.673;
    return edgeFade * lerp(1, buzz + 0.184 * length, close);
  };
  g.surface(
    rows,
    n,
    {
      repeat: (shaved ? 10 : 6) / (2 * PI),
      density,
      openHem: true,
      comb: (t, u) => comb(u, min(1, t / edge)),
      fiber: (t) => min(1, t / (edge + 0.09)),
      weight: (t, u) => (drape ? 0.098 : 0.044) * section(u).front * step(t, 0.48, edge) ** 2,
      tint: (t, u, y) => {
        const { a } = section(u),
          v = min(1, t / edge);
        const light =
          0.99 +
          0.227 * relief(v, u) * sin(PI * v) -
          0.079 * step(t, edge, 1) -
          0.197 * valley(a, v);
        return shaved ? lerp(light, 0.951 + 0.028 * sin(t * 23 + u * 136), fade(y, u)) : light;
      },
    },
    at,
  );

  if (!lod && !shaved) {
    // Small groups rooted directly in the rolled edge. Vary their lean
    // and length so the hairline breaks where the scalp turns, never in
    // a regular ring of teeth. Keep all stubble on the shared draw call.
    const wisp = (col: number, length: number, lean: number) => {
      const u = 0.5 + col / n;
      const { a } = section(u);
      const [x, y, z] = at(edge + 1 / rows, u);
      const point = (t: number): Point => [
        x + lean * t * cos(a) - 0.013 * t * t * sin(a),
        y - length * t,
        z - lean * t * sin(a) - 0.013 * t * t * cos(a),
      ];
      const [rx, ry, rz] = at(edge, u);
      const base: Point = [rx - 0.008 * sin(a), ry + 0.009, rz - 0.008 * cos(a)];
      g.lock([base, [rx, ry, rz], point(0), point(0.6), point(1)], 0.006, {
        steps: 5,
        fine: true,
        widths: [0.28, 0.94, 1, 0.469, 0.053],
        density: (t) => 1 - step(t, 0.32, 1.09),
        out: [sin(a), 0, cos(a)],
        depth: 0.58,
        twist: 0,
        flow: 0,
      });
    };
    if (!g.hat && (upsweep || low || id === "blush")) {
      wisp(-2, 0.017, 0.021);
      wisp(-1, 0.014, 0.019);
      wisp(1, 0.012, -0.016);
    }
    for (const s of sides) {
      wisp(s * 9, 0.022, s * 0.009);
      wisp(s * 10, 0.015, s * 0.008);
      wisp(s * 16, 0.012, s * 0.009);
    }
  }
  // Each racing stripe samples the actual edge of the shaved surface.
  // The endpoints turn under and the centre stays flush even on a fade.
  if (!g.hat && shaved && lod !== 2)
    for (const s of sides) {
      if (id === "punk" && s === 1) continue;
      for (const y of [0.136, 0.182]) {
        const path: Point[] = [];
        for (let c = Math.round(0.17 * n); c <= Math.ceil(0.299 * n); c++) {
          const u = 0.5 + (s * c) / n;
          let prev = at(0, u);
          for (let row = 1; row <= rows; row++) {
            const next = at(row / rows, u);
            if (next[1] < y) {
              const t = (y - prev[1]) / (next[1] - prev[1]);
              const tip = c === Math.round(0.17 * n) || c === Math.ceil(0.299 * n);
              path.push([
                lerp(prev[0], next[0], t) + s * (tip ? -0.002 : 0.0038),
                y,
                lerp(prev[2], next[2], t),
              ]);
              break;
            }
            prev = next;
          }
        }
        if (path.length >= 3)
          g.lock(path, 0.011, {
            out: [s, 0, 0.04],
            twist: 0,
            widths: [0.278, 1, 1, 0.953, 0.85, 0.54, 0.051],
            steps: 17,
            flow: 0,
            depth: 0.135,
            density: (t) => 0.153 + 0.263 * step(t, 0.5, 1),
          });
      }
    }
}

function fringe(g: Groom, id: string) {
  const stroke = (path: Point[], w: number, out: Point = [0, 0, 1], twist = 0.3, flow = 0.09) => {
    g.lock(path, w, {
      widths:
        w > 0.071
          ? [0.192, 0.723, 1, 0.959, 0.781, 0.522, 0.183, 0.013]
          : [0.25, 0.867, 1, 0.857, 0.68, 0.357, 0.017],
      out,
      twist,
      steps: 17,
      taper: 0.442,
      depth: w > 0.07 ? 0.682 : 0.765,
      bend: w * 0.117 * sin(9 * twist),
      flow,
      repeat: 1.34,
      tint: (t, u) => (0.919 + 0.101 * step(t, 0, 0.42)) * (0.931 + 0.088 * cos(2 * PI * u - PI)),
    });
  };
  if (id === "peach") {
    for (const s of sides) {
      const d = s * 0.009;
      // Distant temple volume is sculpted in the crown so that both
      // free cheek curls can still turn with the same number of rings.
      if (!g.hat && g.lod !== 2)
        g.lock(
          [
            [0.019 * s, 0.317, 0.282],
            [0.126 * s, 0.329 + d, 0.305],
            [0.225 * s, 0.293 + d, 0.254],
            [0.304 * s, 0.223, 0.185],
            [0.355 * s, 0.17, 0.086],
            [0.364 * s, 0.181, -0.056],
            [0.317 * s, 0.274, -0.142],
            [0.217 * s, 0.401, -0.196],
            [0.076 * s, 0.522, -0.183],
          ],
          0.073,
          {
            out: [s * 0.72, 0, 0.71],
            twist: -0.132 * s,
            widths: [0.17, 0.56, 0.82, 0.908, 1, 0.951, 0.677, 0.425, 0.062],
            depth: 0.535,
            steps: g.lod === 1 ? 12 : 17,
            flow: 0,
            repeat: 1.082,
          },
        );
      // A loose S-shaped temple curl grows from the side of the swept
      // forelock. Keep the root fixed while the end brushes the cheek.
      g.lock(
        g.lod === 2
          ? [
              [0.137 * s, 0.327, 0.238],
              [0.235 * s, 0.228, 0.27],
              [0.323 * s, 0.022, 0.186],
              [0.277 * s, -0.108 + d, 0.192],
              [0.342 * s, -0.214, 0.196],
              [0.304 * s, -0.285 + d, 0.188],
            ]
          : [
              [0.114 * s, 0.331, 0.285],
              [0.168 * s, 0.297 + d, 0.291],
              [0.241 * s, 0.231, 0.26],
              [0.274 * s, 0.117, 0.217],
              [0.318 * s, 0.014, 0.162],
              [(0.315 + d) * s, -0.053, 0.152],
              [0.286 * s, -0.113 + d, 0.173],
              [0.309 * s, -0.166, 0.181],
              [0.334 * s, -0.224, 0.19],
              [0.304 * s, -0.285 + d, 0.188],
            ],
        g.lod === 2 ? 0.034 : 0.026,
        {
          out: [s * 0.604, 0.03, 0.74],
          twist: -0.417 * s,
          widths: [0.35, 1, 0.82, 0.74, 0.572, 0.601, 0.467, 0.223, 0.018],
          depth: 0.79,
          steps: 22,
          taper: 0.26,
          flow: 0.143,
        },
      );
    }
  }
  if (["waterfall", "sport", "dumpling", "spiral", "kitsch", "iris", "vixen"].includes(id)) {
    const soft = id === "waterfall" || id === "sport";
    const long = id === "dumpling" || id === "iris";
    for (const s of sides) {
      if (id === "iris" && s > 0) continue;
      const drop = long ? 0.391 : id === "kitsch" ? 0.23 : 0.275;
      const ripple = long ? 0.041 : soft ? 0.027 : 0.009;
      stroke(
        [
          [s * 0.158, 0.346, 0.209],
          [s * 0.224, 0.231 + s * 0.008, 0.261],
          [s * 0.258, 0.114, 0.215],
          [s * (0.29 + ripple), -0.009, 0.173],
          [s * (0.291 - ripple), -drop * 0.457, 0.187],
          [s * (0.291 + ripple), -drop * 0.792, 0.184],
          [s * (long ? 0.278 : 0.252), -drop, 0.189],
        ],
        soft ? 0.019 : long ? 0.027 : 0.034,
        [s * 0.674, 0.03, 0.74],
        0.31 * s,
        long ? 0.27 : 0.117,
      );
      if (id === "dumpling" && !g.hat && !g.lod)
        stroke(
          [
            [s * 0.251, 0.243, 0.134],
            [s * 0.308, 0.076, 0.173],
            [s * 0.328, -0.093, 0.165],
            [s * 0.366, -0.241, 0.17],
            [s * 0.324, -0.356, 0.161],
          ],
          0.014,
          [s * 0.62, 0, 0.71],
          0.471 * s,
          0.266,
        );
    }
  }
  if (!g.hat && (id === "kitsch" || id === "dumpling") && g.lod !== 2) {
    const straight = id === "dumpling";
    const count = g.lod ? 1 : 2;
    for (let i = -count; i <= count; i++) {
      const lateral = 0.087 * i;
      const curl = straight ? 0.029 * cos(i * 3) : lateral * 0.49 + 0.021;
      stroke(
        [
          [0.03 + lateral * 0.39, 0.487, 0.159],
          [0.029 + lateral * 0.61, 0.414, 0.281],
          [lateral * 0.91, 0.293, 0.359 - 0.017 * i * i],
          [lateral, 0.188 + 0.017 * sin(i * 3.7), 0.368 - 0.015 * i * i],
          [
            lateral + curl,
            (straight ? 0.104 : 0.083) + 0.015 * abs(i) + 0.014 * sin(i * 2.02),
            0.334 - 0.023 * i * i,
          ],
        ],
        straight ? 0.052 : 0.069,
        [0.29 * i, 0.242, 0.971],
        0.431 * i,
      );
    }
  }
  if (!g.hat && id === "sport") {
    stroke(
      [
        [0.102, 0.321, 0.214],
        [0.016, 0.395, 0.319],
        [-0.106, 0.352, 0.349],
        [-0.214, 0.257, 0.287],
        [-0.311, 0.152, 0.169],
        [-0.342, 0.131, 0.044],
        [-0.261, 0.142, -0.151],
      ],
      0.095,
      [-0.62, 0.31, 0.748],
      -0.563,
    );
  }
  if (["mint", "plum", "honey", "plait", "ivory", "blush"].includes(id)) {
    // These curtains follow a single C arc into the temples, with the
    // return strand buried in the swept-back crown instead of three rails.
    for (const s of sides) {
      if ((id === "honey" || id === "plait") && s === 1) continue;
      const center = id === "plait" ? 0.077 : 0;
      const level = id === "plait" ? 0.058 : id === "plum" ? 0.035 : id === "blush" ? -0.046 : 0;
      const high = id === "plum";
      const full = high || id === "ivory" || id === "blush";
      const last: Point = high ? [s * 0.112, 0.409, -0.172] : [s * 0.223, 0.171, -0.149];
      stroke(
        [
          [center, 0.283 + level, 0.241],
          [center + s * 0.034, 0.334 + level, 0.307],
          [s * 0.126, 0.367 + level, 0.321],
          [s * 0.219, 0.294 + level, 0.302],
          [s * 0.294, 0.217 + level, 0.227],
          [s * 0.341, 0.193 + level, 0.125],
          [s * 0.293, high ? 0.276 : 0.197, -0.019],
          last,
        ],
        full ? 0.109 : 0.096,
        [s * 0.39, 0.51, 0.818],
        0.56 * s,
      );
      if (!g.lod && id !== "blush")
        stroke(
          [
            [center, 0.334 + level, 0.209],
            [center + s * 0.062, 0.411 + level, 0.29],
            [s * 0.162, 0.419 + level, 0.264],
            [s * 0.261, 0.338 + level, 0.214],
            [s * 0.316, 0.284 + level, 0.082],
            [s * 0.267, 0.283 + level, -0.061],
            last,
          ],
          0.082,
          [s * 0.54, 0.531, 0.677],
          0.57 * s,
        );
    }
    if (id === "honey") {
      stroke(
        [
          [0.069, 0.326, 0.203],
          [0.013, 0.327, 0.311],
          [-0.08, 0.351, 0.367],
          [-0.139, 0.302, 0.389],
          [-0.167, 0.231, 0.379],
          [-0.201, 0.183, 0.391],
          [-0.249, 0.156, 0.409],
        ],
        0.049,
        [-0.36, 0.11, 1],
        0.61,
        0.249,
      );
    }
  }
  if (["plum", "aqua", "ocean", "berry", "citrus", "ivory", "blush"].includes(id))
    for (const s of sides) {
      if (id === "berry" && s > 0) continue;
      const curl = id === "plum" || id === "ivory";
      const loose = id === "aqua" || id === "berry";
      stroke(
        [
          [s * 0.197, 0.317, 0.163],
          [s * 0.241, 0.237, 0.249],
          [s * 0.276, 0.096, 0.235],
          [s * (curl ? 0.261 : 0.287), -0.021, 0.217],
          [s * (curl ? 0.305 : 0.259), -0.112, 0.195],
          [s * (curl ? 0.28 : 0.233), -0.185, 0.181],
          [s * (curl ? 0.269 : loose ? 0.246 : 0.204), -0.245, 0.178],
        ],
        curl ? 0.021 : loose ? 0.044 : 0.027,
        [s * 0.71, 0, 1],
        0.52 * s,
        0.266,
      );
    }
  if (g.hat) return;
  if (["aqua", "vixen", "iris", "spiral"].includes(id)) {
    for (let i = 0; i < (g.lod ? 1 : 2); i++) {
      const h = i * 0.046 + (id === "spiral" ? 0.036 : id === "iris" ? 0.024 : 0);
      stroke(
        [
          [0.126, 0.329, 0.148],
          [0.111, 0.381, 0.232],
          [0.081 - h * 0.57, 0.35 + h * 0.714, 0.313 - h * 0.41],
          [0.011 - h, 0.238 + h * 0.894, 0.368 - h * 0.33],
          [-0.123 - h, 0.16 + h * 0.925, 0.366 - h * 0.59],
          [-0.247 - h, 0.136 + h * 0.811, 0.291 - h],
          [-0.326 - h * 0.61, 0.183 + h * 0.782, 0.205 - h],
        ],
        0.106,
        [0, 0.31, 0.936],
        -0.58,
      );
    }
  }
  if (id === "iris" && !g.hat) {
    stroke(
      [
        [0.119, 0.457, 0.132],
        [0.13, 0.369, 0.327],
        [0.08, 0.222, 0.378],
        [-0.06, 0.098, 0.344],
      ],
      0.058,
      [0.07, 0.159, 0.92],
      -0.58,
    );
  }
  if (id === "ocean") {
    for (let i = -1; i <= 1; i++) {
      const x = i * 0.113;
      stroke(
        [
          [0, 0.488, 0.075],
          [x * 0.58, 0.473, 0.238],
          [x * 0.87 + 0.024, 0.372, 0.343],
          [x + 0.032, 0.254, 0.388 - 0.036 * i * i],
          [x, 0.17, 0.373 - 0.035 * i * i],
          [x - 0.042, 0.122 + 0.019 * i * i - 0.011 * i, 0.326 - 0.019 * i * i],
        ],
        0.089,
        [0, 0.21, 1],
        -0.457,
      );
    }
  }
  if (id === "berry" || id === "punk") {
    const red = id === "punk";
    for (let j = 0; j < (g.lod === 2 ? 1 : 2); j++) {
      const h = j * 0.064;
      stroke(
        [
          [-0.16, 0.309, 0.221],
          [-0.13, 0.359, 0.293 - h * 0.74],
          [-0.033, 0.333 + h, 0.348 - 0.47 * h],
          [0.047 + h, 0.229 + 1.22 * h, 0.352 - 0.76 * h],
          [0.165 + h, (red ? 0.161 : 0.095) + 1.73 * h, 0.328 - 1.01 * h],
          [0.253 + h, (red ? 0.064 : 0.019) + 1.98 * h, 0.258 - h],
          [0.29 + h * 0.44, (red ? -0.026 : -0.043) + 1.91 * h, 0.206 - 1.09 * h],
          red
            ? [0.25 + h, -0.209 + 2.226 * h, 0.198 - 1.27 * h]
            : [0.313 + h * 0.24, -0.043 + 2.384 * h, 0.094 - h],
        ],
        0.105,
        [0.198, 0.123, 0.968],
        0.481,
        0.163,
      );
    }
  }
  if (id === "samurai") {
    // The front fan grows above the stripes. Set the roots back into
    // the forehead, then sweep each shoulder toward the small top tie.
    stroke(
      [
        [-0.167, 0.308, 0.181],
        [-0.226, 0.349, 0.249],
        [-0.27, 0.403, 0.212],
        [-0.297, 0.451, 0.109],
        [-0.252, 0.472, 0.013],
        [-0.158, 0.466, -0.129],
      ],
      0.092,
      [-0.643, 0.463, 0.602],
      -0.254,
    );
    stroke(
      [
        [-0.093, 0.306, 0.218],
        [-0.141, 0.368, 0.279],
        [-0.188, 0.46, 0.248],
        [-0.172, 0.531, 0.183],
        [-0.098, 0.583, 0.071],
        [-0.017, 0.61, -0.016],
      ],
      0.091,
      [-0.42, 0.52, 0.74],
      -0.108,
    );
    stroke(
      [
        [-0.052, 0.309, 0.221],
        [-0.084, 0.372, 0.286],
        [-0.061, 0.473, 0.307],
        [0.014, 0.56, 0.219],
        [0.101, 0.593, 0.113],
        [0.089, 0.603, 0.022],
        [0.119, 0.647, -0.04],
      ],
      0.111,
      [-0.147, 0.511, 0.796],
      -0.144,
    );
    stroke(
      [
        [0.003, 0.312, 0.231],
        [0.012, 0.374, 0.293],
        [0.087, 0.447, 0.311],
        [0.187, 0.481, 0.23],
        [0.236, 0.492, 0.103],
        [0.186, 0.505, 0.015],
        [0.148, 0.525, -0.084],
        [0.112, 0.577, -0.15],
      ],
      0.104,
      [0.367, 0.62, 0.673],
      -0.237,
    );
    stroke(
      [
        [0.037, 0.324, 0.216],
        [0.092, 0.364, 0.289],
        [0.186, 0.405, 0.27],
        [0.271, 0.403, 0.193],
        [0.306, 0.395, 0.073],
        [0.291, 0.413, -0.039],
        [0.237, 0.466, -0.149],
        [0.116, 0.509, -0.194],
      ],
      0.094,
      [0.581, 0.639, 0.61],
      -0.194,
    );
    if (g.lod !== 2)
      stroke(
        [
          [0.122, 0.302, 0.196],
          [0.181, 0.341, 0.226],
          [0.253, 0.343, 0.221],
          [0.318, 0.317, 0.153],
          [0.354, 0.29, 0.049],
          [0.335, 0.314, -0.052],
          [0.258, 0.367, -0.172],
          [0.134, 0.43, -0.209],
        ],
        0.076,
        [0.824, 0.471, 0.411],
        -0.21,
      );
  }
  if (id === "berry") {
    stroke(
      [
        [-0.031, 0.351, 0.159],
        [-0.119, 0.371, 0.262],
        [-0.206, 0.304, 0.279],
        [-0.285, 0.208, 0.236],
        [-0.304, 0.127, 0.179],
        [-0.306, 0.052, 0.162],
        [-0.271, 0.002, 0.179],
      ],
      0.089,
      [-0.67, 0.026, 0.756],
      -0.718,
    );
  }
  if (id === "ocean" && g.lod !== 2)
    for (const s of sides) {
      stroke(
        [
          [s * 0.064, 0.414, 0.14],
          [s * 0.124, 0.411, 0.266],
          [s * 0.216, 0.306, 0.3],
          [s * 0.278, 0.191, 0.232],
          [s * 0.329, 0.133, 0.17],
          [s * 0.363, 0.137, 0.101],
        ],
        0.072,
        [s * 0.611, 0.319, 0.781],
        s * 0.442,
      );
    }
  if (id === "brush")
    stroke(
      [
        [-0.026, 0.338, 0.239],
        [-0.089, 0.321, 0.327],
        [-0.144, 0.292, 0.351],
        [-0.154, 0.244, 0.376],
        [-0.137, 0.196, 0.365],
      ],
      0.026,
    );
}

export function gatheredCut(g: Groom, id: string) {
  const pattern = patterns[id === "hawk" ? "samurai" : id];
  if (!pattern) return false;
  crown(g, id, pattern);
  if (!g.hat || ["honey", "mint", "plait", "berry", "ivory", "blush", "waterfall"].includes(id))
    addTies(g, id);
  fringe(g, id === "hawk" ? "samurai" : id);
  return true;
}
