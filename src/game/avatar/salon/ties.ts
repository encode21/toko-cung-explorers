import { Vector3 } from "three";
import type { Brush, Groom, Point } from "./groom.ts";

const { PI, cos, sin, abs } = Math;
const sides = [-1, 1];
const gold = "#ffbd36";

// The twist of a compact double knot differs from the looped chignon.
// Use one winding for its body, folds and loose end at every distance.
function bun(g: Groom, center: Point, r: number, height = 1, turns = 2.15) {
  const [x, y, z] = center;

  const direction = x < 0 ? -1 : 1;
  const axis = new Vector3(0.71 * x, y - 0.17, z + 0.015).normalize();
  const right = new Vector3(1, 0, 0).addScaledVector(axis, -axis.x).normalize();
  const front = right.clone().cross(axis);
  function roll(t: number, a: number): Point {
    const p = PI * (0.994 - 0.988 * t),
      theta = a + direction * (turns * t + 0.41 * sin(PI * t));
    const fold = 0.095 * sin(3 * a + 0.41 * t) + 0.044 * cos(5 * a + t);
    const belly = sin(p) ** 0.931 * (0.987 + fold);
    const rise = height * (0.991 * cos(p) - 0.22 * t ** 9 + 0.083 * sin(theta * 2 + 0.51) * sin(p));
    const width = belly * sin(theta) + 0.091 * t;
    const length = belly * cos(theta) * 0.945;
    return [0, 1, 2].map(
      (i) =>
        center[i]! +
        r *
          (right.getComponent(i) * width +
            axis.getComponent(i) * rise +
            front.getComponent(i) * length),
    ) as Point;
  }
  g.surface(
    [14, 7, 4][g.lod]!,
    [20, 10, 6][g.lod]!,
    { repeat: 2, flow: 0, tint: (t, u) => 0.953 + 0.219 * sin(-6 * PI * u + 0.41 * t) },
    (t, u) => roll(t, -u * 2 * PI),
  );
}

// The main lock carries the mass of the ponytail. The overlapping sheets
// spiral around it with separately curving tips and a constant root location.
function tail(g: Groom, path: Point[], width: number, widths: number[], flow = 0.7) {
  const [x, , z] = path[0]!;
  const side = Math.sign(x) || 1;
  const drop = path[0]![1] - path[path.length - 1]![1];
  const long = drop > 0.82;
  // Shoulder-length front waves need two smooth turns close together.
  const draped = path[path.length - 1]![2] > 0.16;
  const arch = abs(x) < 0.1 && drop > 0.5;
  const bend = (long ? 0.032 : 0.016) * sin(24 * z + side * 1.7);
  const base = path.map(([x, y, z], i): Point => {
    const t = i / (path.length - 1);
    return [
      x +
        bend * sin(t * PI * 2) * t +
        width * 0.17 * sin(t * PI) * side +
        width * 0.078 * sin(3 * PI * t) * t,
      y + 0.014 * side * t * t + 0.014 * sin(PI * t) * cos(t * PI + side),
      z + (long ? 0.061 : 0.027) * cos(PI * t) * sin(PI * t),
    ];
  });
  const out: Point = abs(x) < 0.1 ? [0.9, 0, 0.16] : [side * 0.27, 0.1, 1];
  g.lock(base, width, {
    widths,
    out,
    depth: 0.963,
    flow,
    steps: draped ? 33 : long ? 26 : 20,
    twist: (arch ? 0.51 : long ? 0.9 : 0.72) * side,
    taper: 0.39,
    repeat: 1.64,
  });
  if (g.lod === 2) return;
  const count = g.lod === 1 ? 1 : 2;
  for (let i = 0; i < count; i++) {
    const angle = i * PI + 0.24;
    const path = base.map(([px, py, pz], j): Point => {
      const t = j / (base.length - 1);
      const a = angle + side * ((long ? 1.58 : 1.21) * t - 0.49 * sin(PI * t));
      const spread =
        (draped ? 0.64 : 1) *
        width *
        (widths[j]! * Math.min(0.74, t * 2.31) + t ** 4 * (0.57 + 0.31 * cos(i * 4)));
      return [
        px + spread * cos(a),
        py + width * (0.18 + 0.58 * sin(i * 2 + side)) * t ** 4,
        pz + spread * sin(a),
      ];
    });
    g.lock(path, width * (i === 1 ? 0.64 : 0.52), {
      out: [cos(angle), 0.031, sin(angle)],
      widths: widths.map((w, j) =>
        j === widths.length - 1 ? 0.024 : w * (0.93 + 0.074 * cos(j + 2 * i)),
      ),
      depth: 0.62,
      flow: flow * (1 + 0.041 * sin(i * 2)),
      steps: draped ? 27 : long ? 21 : 17,
      taper: 0.69,
      twist: side * (0.95 + 0.26 * cos(i * 2)),
      layer: width * (draped ? 0.028 : 0.08),
      bend: width * 0.12 * sin(2 * i + side),
      shade: 1 + 0.079 * cos(i * 4.8),
    });
  }
}

function band(g: Groom, center: Point, axis: Point, width: number, color: string) {
  const mid = new Vector3(...center);
  const dir = new Vector3(...axis).setLength(width * 0.34);
  g.lock(
    [-1, 0, 1].map((k) => mid.clone().addScaledVector(dir, k).toArray()),
    width,
    { widths: [0.91, 1, 0.89], depth: 1, color, flow: 0, steps: 4 },
  );
}

// Narrow cuts follow the shaved temple and disappear under the hair at both ends.
function cornrowStripes(g: Groom, s: number) {
  if (g.lod === 2) return;
  // The thicker side parts flare further than the buzzed undercut. Embed
  // both tips, accounting for the wider medium-distance shell as well.
  const offset = g.lod * 0.006;
  const ridge = 0.349;
  const temple = 0.34;
  const ear = 0.352;
  for (const y of [0.118, 0.159]) {
    g.lock(
      [
        [s * (temple - 0.023), y + 0.031, 0.098],
        [s * (temple + offset), y + 0.019, 0.076],
        [s * (ridge + offset), y + 0.002, 0.018],
        [s * (ear + offset), y - 0.014, -0.028],
        [s * (ear - 0.024), y - 0.026, -0.055],
      ],
      0.0115,
      {
        density: (t) => 0.052 + 0.092 * t,
        out: [s, 0, 0.1],
        depth: 0.583,
        widths: [0.16, 0.8, 1, 0.72, 0.11],
        flow: 0,
        steps: 8,
      },
    );
  }
}

// Five braided lanes gather above the nape. The rear fan starts inside a
// single elastic, with the shorn sides openly visible between the lanes.
function cornrows(g: Groom) {
  for (let lane = -2; lane <= 2; lane++) {
    // Keep the weave pressed into the scalp and narrow into the band.
    // Ridges alternate across the oval section, without detached rails.
    g.surface([22, 9, 5][g.lod]!, [7, 5, 4][g.lod]!, { repeat: 1, flow: 0 }, (t, u) => {
      const a = 1.114 - 2.338 * t;
      const wrap = 2 * PI * u;
      const weave = PI * 13 * t + 0.44 * lane;
      const twist = g.lod ? 0 : 0.017 * sin(weave);
      const split = lane * (0.432 + 0.034 * sin(PI * t)) * (1 - 0.978 * t ** 4) + twist;
      const arc =
        split -
        (0.239 + 0.007 * sin(weave + wrap)) *
          sin(wrap) *
          (0.897 + 0.103 * sin(PI * t) - 0.302 * (1 - t) ** 16);
      const height = cos(a) * cos(arc);
      const narrow = (1 - 0.17 * t ** 5) * (1 - 0.33 * (1 - t) ** 12);
      const ridge = g.lod ? 0 : 0.011 * cos(weave + sin(wrap) * 2.3);
      // Pin the underside inside the shaved scalp up to the last
      // quarter turn. The five lanes only lift as they enter the band.
      const lift =
        -0.006 -
        0.021 * (1 - t) ** 13 +
        (0.054 + ridge) * cos(wrap) * narrow -
        0.031 * sin(PI * t) * Math.max(0, -cos(wrap));
      const radius = Math.max(0.002, 1 - height * height) ** -0.081;
      return [
        (0.357 + lift) * radius * sin(arc),
        0.113 + (0.416 + lift) * height,
        -0.014 + (0.329 + lift) * radius * sin(a) * cos(arc) - 0.042 * t ** 16,
      ];
    });
  }
  for (const s of sides) cornrowStripes(g, s);
  band(g, [0, 0.263, -0.39], [0, 0, -1], 0.096, "#241e1d");
  const n = g.lod === 2 ? 3 : 5;
  for (let i = 0; i < n; i++) {
    const a = (2 * PI * i) / n;
    g.lock(
      [
        [0.037 * cos(a), 0.258 + 0.044 * sin(a), -0.372],
        [0.061 * cos(a), 0.263 + 0.066 * sin(a), -0.437],
        [0.104 * cos(a + 0.17), 0.241 + 0.084 * sin(a), -0.546 + 0.015 * sin(i * 3)],
        [0.124 * cos(a + 0.32), 0.185 + 0.102 * sin(a), -0.602 + 0.026 * sin(2 * i)],
        [0.112 * cos(a + 0.44), 0.151 + 0.108 * sin(a), -0.618 + 0.032 * sin(2 * i)],
      ],
      0.041,
      { depth: 1.07, flow: 0.21, twist: 0.74, widths: [0.761, 1, 0.936, 0.813, 0.283], steps: 11 },
    );
  }
}

// These are bubble braids. Each expanding section pinches into the next,
// sharing its rings, so the necks stay connected throughout the swing.
function bubbles(g: Groom, start: Point, end: Point, r: number) {
  const lobes = 6;
  const a = new Vector3(...start);
  const axis = new Vector3(...end).sub(a);
  const width = new Vector3(0, 0, 1).cross(axis).normalize();
  const depth = axis.clone().cross(width).normalize();
  const flow = 0.046;
  function core(t: number) {
    const p = a.clone().addScaledVector(axis, t);
    p.x += 0.064 * sin(PI * t);
    p.z -= 0.023 * sin(PI * t);
    return p;
  }
  if (g.lod === 2) {
    g.lock([start, core(0.55).toArray(), end], r, {
      depth: 1.17,
      widths: [0.81, 1, 0.87, 0.74],
      flow,
      steps: 14,
    });
    return;
  }
  g.surface(
    lobes * (g.lod ? 4 : 7),
    g.lod ? 6 : 9,
    { flow, repeat: 2, tint: (t) => 0.8 + 0.2 * abs(sin(t * PI * lobes)) ** 0.38 },
    (t, u) => {
      const f = abs(sin(t * PI * lobes));
      const edge = 1 - 0.117 * t;
      const theta = 2 * PI * u + 1.6 * t;
      const weave = sin(theta * 2 + PI * lobes * t);
      const radius = r * edge * (0.63 + 0.37 * f ** 0.68) * (1 + 0.106 * weave);
      return core(t)
        .addScaledVector(width, radius * sin(theta))
        .addScaledVector(depth, radius * cos(theta))
        .toArray();
    },
  );
}

function ringlet(g: Groom, s: number) {
  const tie: Point = [s * 0.226, 0.306, -0.051];
  if (g.lod === 2) {
    g.lock(
      [
        tie,
        [s * 0.441, 0.342, -0.094],
        [s * 0.501, 0.222, -0.168],
        [s * 0.537, 0.007, -0.054],
        [s * 0.545, -0.184, -0.126],
        [s * 0.489, -0.36, -0.106],
      ],
      0.142,
      {
        widths: [0.52, 1, 0.94, 1, 0.76, 0.87, 0.46, 0.12],
        depth: 1.12,
        twist: 3.4 * s,
        steps: 16,
        flow: 0.48,
      },
    );
    return;
  }
  g.lock(
    [tie, [s * 0.375, 0.296, -0.067], [s * 0.477, 0.289, -0.104], [s * 0.526, 0.255, -0.106]],
    0.109,
    { depth: 1.14, widths: [0.81, 1, 0.96, 0.16], flow: 0, steps: 9 },
  );
  // A wide ribbon coils around a narrowing axis. Flattened outside faces
  // and rounded lips preserve the four distinct, overlapping steps.
  g.surface(g.lod ? 29 : 46, g.lod ? 6 : 9, { repeat: 1.4, flow: 0.5 }, (t, u) => {
    const a = PI - 7.62 * PI * t + 0.12 * s + 0.32 * sin(PI * t);
    const coil = u * 2 * PI;
    const scale = (1 - 0.26 * t - 0.61 * t * t) * (1 - 0.91 * t ** 13);
    const outer = Math.sign(cos(coil)) * abs(cos(coil)) ** 0.64;
    const vertical = Math.sign(sin(coil)) * abs(sin(coil)) ** 0.56;
    const rr = 0.009 + scale * (0.078 + 0.061 * outer);
    const x = 0.469 + 0.113 * t - 0.115 * t ** 6 + 0.026 * sin(PI * t);
    return [
      s * (x + rr * cos(a)),
      0.34 - 0.723 * (1.306 * t - 0.306 * t * t) + s * scale * 0.111 * vertical,
      -0.116 + rr * sin(a) + 0.056 * t * t,
    ];
  });
}

function ribbon(g: Groom) {
  // The hair is folded vertically, held in the middle by a double claw.
  // Each hinge has a ring visible both in profile and from behind.
  const clamp: Brush = { color: gold, flow: 0, depth: 1, steps: 9 };
  for (const s of sides) {
    g.lock(
      [
        [0, 0.128, -0.288],
        [0, 0.122 + s * 0.106, -0.385],
        [0.009 * s, 0.135 + s * 0.198, -0.446],
        [0.012 * s, 0.139 + s * 0.199, -0.329],
        [0, 0.148 + s * 0.097, -0.336],
      ],
      0.127,
      {
        out: [0, 0, 1],
        depth: 0.98,
        twist: s * 0.43,
        flow: 0,
        widths: [0.59, 0.79, 1.09, 0.77, 0.39],
        steps: 14,
      },
    );
    if (g.lod === 0) {
      g.lock(
        [
          [-0.036, 0.157, -0.372],
          [-0.07, 0.129 + s * 0.137, -0.47],
          [-0.046, 0.143 + s * 0.193, -0.493],
          [0.036, 0.135 + s * 0.244, -0.415],
          [0.049, 0.131 + s * 0.197, -0.363],
        ],
        0.046,
        {
          out: [0, 0, 1],
          depth: 0.52,
          twist: s * 0.39,
          flow: 0,
          steps: 11,
          fine: true,
          shade: 1.1,
        },
      );
    }
    const x = 0.118 * s;
    g.lock(
      [
        [x * 0.73, 0.294, -0.302],
        [x, 0.222, -0.384],
        [x, 0.133, -0.453],
        [x, 0.047, -0.385],
        [x * 0.81, -0.043, -0.307],
      ],
      0.015,
      { ...clamp, widths: [0.67, 1, 1, 1, 0.73] },
    );
    g.surface([16, 10, 7][g.lod]!, g.lod ? 4 : 5, clamp, (t, u) => {
      const a = t * 2 * PI;
      const r = 0.05 + 0.015 * cos(u * 2 * PI);
      const offset = 0.015 * sin(2 * PI * u);
      return [
        x + 0.67 * s * (0.046 - r * cos(a)) + 0.74 * offset,
        0.133 + r * sin(a),
        -0.445 - 0.74 * (0.046 - r * cos(a)) + 0.67 * s * offset,
      ];
    });
  }
  g.lock(
    [
      [0, 0.127, -0.285],
      [0, 0.127, -0.378],
      [0, 0.125, -0.467],
    ],
    0.123,
    { flow: 0, out: [1, 0, 0], depth: 1.26, widths: [1, 1, 0.81], shade: 0.9 },
  );
  if (!g.lod)
    g.lock(
      [
        [0, 0.223, -0.372],
        [0.018, 0.33, -0.401],
        [-0.014, 0.398, -0.369],
        [-0.088, 0.433, -0.347],
      ],
      0.036,
      { flow: 0.09, fine: true },
    );
}

function antenna(g: Groom) {
  const root: Point = [0, 0.552, -0.099],
    bend: Point = [-0.074, 0.993, -0.108];
  band(g, root, [0, 1, 0], 0.076, "#251813");
  bubbles(g, [0, 0.509, -0.099], bend, 0.068);
  for (const j of [-1, 0, 1]) {
    g.lock(
      [
        [-0.062, 0.967, -0.105],
        [-0.109, 1.043, -0.116 + 0.029 * j],
        [-0.186 + 0.026 * j, 1.044 + 0.019 * j, -0.115 + 0.03 * j],
        [-0.218 + 0.04 * j, 0.995, -0.1 + 0.032 * j],
        [-0.194 + 0.035 * j, 0.947, -0.098 + 0.043 * j],
      ],
      0.036,
      { flow: 0.12, depth: 0.81, steps: 12, twist: j * 0.5, shade: 1 + 0.047 * j },
    );
  }
}

function waterfall(g: Groom) {
  // One over-the-shoulder S wave, beginning at the high loop. The capped
  // variant keeps its lower run while hiding the arch above the brim.
  const wave: Point[] = [
    g.hat ? [0.146, 0.141, -0.218] : [0.248, 0.116, -0.381],
    g.hat ? [0.301, -0.055, -0.217] : [0.323, -0.069, -0.272],
    [0.426, -0.156, -0.121],
    [0.397, -0.225, 0.084],
    [0.268, -0.337, 0.231],
    [0.307, -0.429, 0.257],
    [0.386, -0.516, 0.225],
    [0.339, -0.611, 0.227],
    [0.244, -0.628, 0.224],
  ];
  if (!g.hat) {
    wave.unshift(
      [0.004, 0.472, -0.131],
      [0.026, 0.576, -0.236],
      [0.096, 0.591, -0.39],
      [0.125, 0.351, -0.47],
    );
    band(g, [0.016, 0.528, -0.177], [0.08, 0.68, -0.83], 0.106, "#36232c");
  }
  tail(
    g,
    wave,
    0.112,
    g.hat
      ? [0.77, 0.95, 1, 0.93, 0.91, 0.92, 0.83, 0.52, 0.03]
      : [0.69, 0.87, 1, 0.93, 0.88, 0.94, 1, 0.93, 0.91, 0.92, 0.83, 0.52, 0.03],
    0.64,
  );
}

function peach(g: Groom) {
  // The petals are folds on the same surface. Their valleys meet in
  // the crown of the knot without an overlapping sheath.
  g.surface(
    [12, 7, 5][g.lod]!,
    [22, 12, 8][g.lod]!,
    {
      repeat: 3,
      flow: 0,
      tint: (t, u) => 0.938 + 0.202 * cos(10 * PI * u + 1.34 * t),
    },
    (t, u) => {
      const p = PI * (0.008 + 0.984 * t);
      const a = 2 * PI * u;
      const q = a + 2.46 * t + 0.32 * sin(p);
      const fold = 0.103 * cos(5 * a + 1.34 * t) + 0.051 * sin(3 * a + 0.793);
      const r = sin(p) ** 0.87 * (1 + fold);
      const height =
        0.139 * (cos(p) - 0.264 * (1 - t) ** 7 + sin(p) * (0.12 * cos(3 * a) + 0.044 * sin(q)));
      return [
        0.008 + 0.164 * r * sin(q) + 0.024 * cos(p),
        0.619 + height + 0.041 * r * cos(q),
        -0.179 + 0.147 * r * cos(q) - 0.437 * height,
      ];
    },
  );
  // The rolled end follows a diagonal around the knot, then relaxes
  // into a single curl that can move independently of the fastening.
  g.lock(
    [
      [-0.031, 0.537, -0.143],
      [-0.129, 0.571, -0.196],
      [-0.072, 0.572, -0.293],
      [0.032, 0.586, -0.315],
      [0.128, 0.647, -0.322],
      [0.204, 0.625, -0.362],
      [0.254, 0.566, -0.413],
      [0.276, 0.541, -0.461],
      [0.289, 0.585, -0.486],
    ],
    0.049,
    {
      out: [0, 0, -1],
      widths: [0.71, 1, 0.914, 1, 0.682, 0.448, 0.317, 0.148, 0.014],
      steps: 16,
      depth: 0.867,
      twist: 0.76,
      weight: (t) => 0.13 * Math.max(0, (t - 0.58) / 0.42) ** 2,
    },
  );
  if (g.lod === 2) return;
  for (const sign of sides) {
    const d = sign * 0.017;
    g.lock(
      [
        [0.061 * sign, 0.602, -0.141],
        [0.132 * sign, 0.593 + d, -0.117],
        [0.188 * sign, 0.65 + d, -0.146],
        [0.176 * sign, 0.71 + d, -0.181],
        [0.109 * sign, 0.751 + d, -0.217],
        [0.041 * sign, 0.676, -0.231],
      ],
      0.023,
      {
        out: [0, 0, 1],
        widths: [0.45, 0.782, 0.563, 0.414, 0.562, 0.107],
        depth: 0.89,
        twist: sign * 0.867,
        flow: 0,
        steps: 12,
      },
    );
  }
}

// Both low braids and the two bulbous ties emerge just behind each ear.
const nape = (s: number): Point => [s * 0.202, -0.033, -0.166];

// The three ribbons trade places on the outside of each braid. Their
// flattened figure-eight cross-section stays together as the ends swing.
function braids(g: Groom, mint: boolean) {
  const { lod } = g;
  for (const s of sides) {
    const start = new Vector3(...nape(s));
    const axis = new Vector3(s * 0.187, -0.36, mint ? 0.024 : 0.041);
    const across = new Vector3(0, 0, 1).cross(axis).normalize();
    const sway = (t: number) => 0.412 * t * t;
    const anchor = (t: number) => {
      const p = start.clone().addScaledVector(axis, t);
      p.z -= 0.019 * sin(PI * t);
      p.x += s * 0.026 * sin(PI * t);
      return p;
    };
    const r = mint ? 0.098 : 0.097;
    if (lod === 2) {
      g.lock([start.toArray(), anchor(0.5).toArray(), anchor(1).toArray()], r, {
        steps: 16,
        widths: [1, 1, 0.818, 0.76, 0.582],
        depth: 1.18,
        flow: sway(1),
      });
    } else {
      for (let j = 0; j < 3; j++) {
        const phase = (2 * PI * j) / 3;
        const strand = (t: number) => {
          const a = PI * 2.464 * t + phase;
          const f = r * (1 - 0.414 * t);
          const q = anchor(t).addScaledVector(across, f * 0.537 * sin(a));
          q.z += s * 0.319 * f * sin(2 * a);
          return q;
        };
        g.surface(
          lod ? 10 : 18,
          lod ? 4 : 6,
          { weight: sway, repeat: 0.76, shade: 1 - 0.038 * j },
          (t, u) => {
            const q = strand(t);
            const tangent = strand(t + 0.003)
              .sub(strand(t - 0.003))
              .normalize();
            const right = new Vector3(0, 0, 1).cross(tangent).normalize();
            const up = tangent.cross(right);
            const a = u * 2 * PI;
            const radius = r * (0.608 - 0.296 * t);
            return q
              .addScaledVector(right, sin(a) * radius)
              .addScaledVector(up, cos(a) * radius)
              .toArray();
          },
        );
      }
    }
    const end = anchor(1);
    g.lock([anchor(0.908).toArray(), end.toArray(), anchor(1.084).toArray()], 0.063, {
      color: "#fff2ce",
      widths: [0.8, 1, 0.76],
      depth: 1,
      steps: 5,
      fiber: (t) => 0.76 + 0.06 * t,
      weight: (t) => sway(0.908 + 0.176 * t),
    });
    g.lock(
      [
        anchor(1).toArray(),
        anchor(1.142).toArray(),
        anchor(1.244).toArray(),
        anchor(1.318).toArray(),
      ],
      0.061,
      {
        widths: [0.529, 1, 0.922, 0.223],
        depth: 1.195,
        steps: 10,
        twist: 0.73 * s,
        weight: (t) => sway(1 + 0.321 * t),
        fiber: (t) => 0.77 + 0.23 * t,
      },
    );
  }
}

function doubleBubbles(g: Groom) {
  for (const s of sides) {
    const start: Point = [0.29 * s, -0.121, -0.139],
      mid: Point = [0.397 * s, -0.327, -0.162];
    const end: Point = [0.414 * s, -0.536, -0.146];
    g.lock([nape(s), start], 0.072, {
      flow: 0,
      depth: 1.12,
      widths: [1, 0.59],
    });
    band(g, start, [s * 0.65, -1, -0.2], 0.065, "#24223d");
    g.lock(
      [
        start,
        [s * 0.318, -0.176, -0.148],
        [s * 0.341, -0.224, -0.158],
        [s * 0.368, -0.279, -0.164],
        mid,
        [s * 0.409, -0.378, -0.176],
        [s * 0.439, -0.425, -0.183],
        [s * 0.438, -0.493, -0.163],
        end,
      ],
      0.107,
      {
        widths: [0.366, 0.845, 0.961, 0.798, 0.322, 0.75, 0.885, 0.642, 0.031],
        taper: 0.253,
        depth: 1.214,
        twist: 0.63 * s,
        steps: 23,
        flow: 0.587,
      },
    );
    g.lock([[0.391 * s, -0.312, -0.162], mid, [0.403 * s, -0.341, -0.166]], 0.062, {
      color: "#272341",
      depth: 1,
      widths: [0.864, 1, 0.903],
      steps: 4,
      weight: (t) => 0.587 * (0.468 + 0.064 * t) ** 2,
      fiber: (t) => 0.436 + 0.082 * t,
    });
  }
}

function aqua(g: Groom) {
  for (const s of sides) {
    const bandRoot: Point = [s * 0.321, 0.417, -0.18];
    band(g, bandRoot, [s, 0.624, -0.2], 0.086, "#932a89");
    const wave: Point[] = [
      [s * 0.283, 0.371, -0.163],
      [s * 0.381, 0.474, -0.228],
      [s * 0.496, 0.433, -0.277],
      [s * 0.527, 0.309, -0.304],
      [s * 0.466, 0.084, -0.296],
      [s * 0.511, -0.088, -0.329],
      [s * 0.524, -0.247, -0.344],
      [s * 0.445, -0.389, -0.317],
      [s * 0.349, -0.372, -0.275],
    ];
    g.lock(wave, 0.121, {
      widths: [0.267, 0.735, 0.914, 0.883, 0.827, 1, 0.849, 0.446, 0.03],
      depth: 1.238,
      steps: 34,
      flow: 0.851,
      twist: 0.707 * s,
      repeat: 1.86,
      taper: 0.126,
    });
    if (g.lod) continue;
    const sheet = wave.map(([x, y, z], i): Point => {
      const t = i / 8;
      return [x + 0.025 * s * sin(t * PI * 2), y - 0.021 * t * t, z + 0.084 * sin(PI * t)];
    });
    g.lock(sheet, 0.086, {
      widths: [0.22, 0.78, 0.94, 0.861, 0.964, 1, 0.72, 0.402, 0.01],
      depth: 0.613,
      twist: -s * 0.55,
      flow: 0.851,
      steps: 26,
      shade: 1.047,
      taper: 0.5,
    });
    g.lock(
      [
        [s * 0.506, 0.238, -0.29],
        [s * 0.536, 0.05, -0.295],
        [s * 0.604, -0.066, -0.332],
        [s * 0.64, -0.029, -0.346],
      ],
      0.059,
      {
        widths: [0.51, 0.97, 0.45, 0.012],
        depth: 0.88,
        twist: 0.82,
        steps: 12,
        taper: 0.87,
        weight: (t) => 0.851 * (0.331 + 0.28 * t) ** 2,
        fiber: (t) => 0.331 + 0.28 * t,
      },
    );
  }
}

function berry(g: Groom) {
  const tie: Point = [0.298, -0.152, -0.102];
  g.lock([[0.142, 0.049, -0.21], [0.236, -0.071, -0.162], tie], 0.104, {
    widths: [1, 1, 0.55],
    depth: 1.16,
    flow: 0,
  });
  band(g, tie, [0.53, -1, 0], 0.072, gold);
  for (const i of g.lod === 2 ? [0] : [-1, 0, 1]) {
    const lock: Point[] = [
      tie,
      [0.332 + 0.036 * i, -0.221, -0.129 + 0.038 * i],
      [0.373 + 0.043 * i, -0.339, -0.102 + 0.052 * i],
      [0.438 + 0.011 * i, -0.425 - 0.023 * i, -0.073 + 0.039 * i],
      [0.522 - 0.018 * i, -0.362 - 0.031 * i, -0.033 + 0.047 * i],
    ];
    g.lock(lock, i ? 0.077 : 0.117, {
      widths: [0.38, 0.957, 1, 0.604, 0.042],
      depth: 1.053,
      steps: 23,
      twist: 0.852 + 0.263 * i,
      taper: 0.409,
      flow: 0.696,
    });
  }
}

// Arch out of a shared elastic, then turn under into individual locks.
function highLocs(g: Groom) {
  const base: Point = [0, 0.561, -0.178];
  band(g, base, [0, 0.818, -0.64], 0.146, "#df1827");
  const n = [13, 9, 6][g.lod]!;
  for (let i = 0; i < n; i++) {
    const a = ((i + (g.lod === 2 ? 0.091 : 0.5)) / n) * 2 * PI;
    const x = sin(a),
      z = cos(a),
      offset = 0.044 * cos(3 * a + 0.2);
    const radius = 0.472 - 0.023 * z + 0.686 * offset;
    g.lock(
      [
        [x * 0.032, 0.517 + 0.03 * z, -0.166 + 0.039 * z],
        [x * 0.077, 0.619 + 0.044 * z, -0.228 + 0.076 * z],
        [x * 0.229 + 0.023 * cos(3 * a), 0.71 + 0.126 * z, -0.317 + 0.168 * z],
        [x * 0.393, 0.627 + 0.162 * z, -0.423 + 0.205 * z],
        [x * radius, 0.509 + 0.199 * z, -0.502 + 0.176 * z],
        [x * (radius - 0.009), 0.373 + 0.185 * z + offset, -0.49 + 0.153 * z],
        [
          x * (radius - 0.047) + 0.036 * sin(4 * a),
          0.28 + 0.198 * z + 0.049 * sin(6 * a),
          -0.469 + 0.133 * z,
        ],
      ],
      (g.lod === 2 ? 0.091 : g.lod ? 0.069 : 0.056) + 0.005 * sin(4 * a),
      {
        depth: 1.394,
        steps: 21,
        twist: 1.27 * x,
        flow: 0.307,
        shade: 0.95 + 0.081 * cos(5 * a),
        widths: [0.654, 0.906, 1, 0.961, 0.987, 0.952, 0.859, 0.652, 0.148],
        tint: (t, u) =>
          0.978 + 0.058 * sin(17 * t + 24 * PI * u) + 0.045 * sin(52 * t - 8 * PI * u),
      },
    );
  }
}

function topKnot(g: Groom) {
  const base: Point = [0.013, 0.512, -0.212];
  band(g, base, [0, 0.72, -1], 0.096, "#8d2831");
  for (const i of g.lod === 2 ? [-1, 1] : [-1, 0, 1]) {
    const raise = i * 0.022;
    g.lock(
      [
        [base[0], 0.472, -0.186],
        [0.02 + 0.031 * i, 0.547 + raise, -0.261],
        [0.037 + 0.058 * i, 0.636 + raise, -0.321],
        [0.069 + 0.077 * i, 0.642 + raise, -0.397],
        [0.082 + 0.111 * i, 0.596 + raise, -0.438 + raise],
        [0.069 + 0.129 * i, 0.536 + raise, -0.452 + raise],
      ],
      0.068,
      {
        depth: 1.09,
        steps: 15,
        twist: i * 0.42,
        flow: 0.274,
        widths: [0.31, 0.82, 1, 0.877, 0.538, 0.022],
        taper: 0.64,
      },
    );
  }
}

function redTail(g: Groom) {
  band(g, [0.064, 0.544, -0.179], [0.11, 0.72, -0.79], 0.084, "#24181a");
  const wave: Point[] = [
    [0.066, 0.463, -0.166],
    [0.091, 0.623, -0.259],
    [0.123, 0.6, -0.366],
    [0.131, 0.379, -0.5],
    [0.117, 0.149, -0.55],
    [0.036, -0.111, -0.457],
    [0.102, -0.283, -0.377],
    [0.156, -0.425, -0.349],
    [0.132, -0.528, -0.405],
  ];
  const widths = [0.277, 0.674, 0.866, 0.992, 1, 0.755, 0.486, 0.256, 0.02];
  for (const j of g.lod === 2 ? [0] : [-1, 0, 1]) {
    const path = wave.map(([x, y, z], i): Point => [
      x + 0.061 * j * sin(i * 0.622),
      y - (0.039 * j * i * i) / 64,
      z + 0.113 * j * sin((PI * i) / 8) + 0.046 * j * (i / 8) ** 2,
    ]);
    g.lock(path, j ? 0.107 : 0.163, {
      widths,
      depth: 1.094,
      twist: 0.641 * j,
      steps: 30,
      flow: 0.812,
      taper: 0.35,
      repeat: 1.77,
    });
  }
}

function plum(g: Groom) {
  const base: Point = [0, 0.542, -0.177];
  band(g, base, [0, 0.641, -0.834], 0.097, "#a83155");
  for (const i of g.lod ? [-1, 0, 1] : [-2, -1, 0, 1, 2]) {
    const j = i / 2;
    g.lock(
      [
        base,
        [j * 0.074, 0.657 + 0.012 * j, -0.262],
        [j * 0.152, 0.692 - 0.039 * j * j, -0.37],
        [j * 0.217, 0.636 - 0.027 * j, -0.47],
        [j * 0.234, 0.542 - 0.054 * j, -0.497 + 0.009 * j],
        [j * 0.274, 0.479 - 0.065 * j, -0.461 + 0.035 * j],
      ],
      0.092,
      {
        widths: [0.334, 1, 0.979, 0.829, 0.464, 0.037],
        depth: 1.04,
        steps: 19,
        twist: 0.737 * j,
        taper: 0.712,
        flow: 0.444,
        shade: 0.93 + 0.07 * j,
      },
    );
  }
}

export function addTies(g: Groom, id: string) {
  switch (id) {
    case "waterfall":
      waterfall(g);
      break;
    case "ivory":
      // The dark band pinches the crown just below the occiput.
      band(g, [0, -0.123, -0.317], [0, -0.41, -1], 0.105, "#423327");
      bun(g, [0, -0.166, -0.397], 0.114, 1.034, 2.35);
      break;
    case "peach":
      peach(g);
      break;
    case "vixen":
      for (const s of sides) {
        g.lock(
          [
            [s * 0.189, 0.353, 0.009],
            [s * 0.231, 0.449, 0.021],
            [s * 0.269, 0.562, 0.009],
            [s * 0.314, 0.664, -0.028],
          ],
          0.156,
          {
            depth: 1.05,
            widths: [0.97, 0.86, 0.5, 0.042],
            twist: s * 0.24,
            flow: 0.018,
            taper: 0.6,
            steps: 10,
          },
        );
        g.lock(
          [
            [s * 0.187, 0.374, 0.092],
            [s * 0.236, 0.458, 0.106],
            [s * 0.265, 0.529, 0.077],
            [s * 0.294, 0.621, 0.015],
          ],
          0.081,
          {
            depth: 0.35,
            widths: [0.91, 0.93, 0.64, 0.07],
            twist: s * 0.2,
            flow: 0.018,
            shade: 0.47,
            taper: 0.72,
          },
        );
      }
      tail(
        g,
        [
          [0, 0.387, -0.183],
          [0, 0.583, -0.294],
          [0.019, 0.523, -0.437],
          [0.012, 0.196, -0.507],
          [0.071, -0.059, -0.454],
          [0.019, -0.277, -0.481],
          [-0.082, -0.584, -0.547],
        ],
        0.169,
        [0.73, 1, 0.91, 0.86, 0.899, 0.74, 0.045],
        0.81,
      );
      break;
    case "cornrows":
      cornrows(g);
      break;
    case "kitsch":
      for (const s of sides) {
        if (g.lod !== 2) band(g, [s * 0.291, 0.42, -0.19], [s, 0.681, -0.459], 0.082, "#bd3742");
        tail(
          g,
          [
            [s * 0.244, 0.368, -0.167],
            [s * 0.356, 0.469, -0.231],
            [s * 0.421, 0.351, -0.259],
            [s * 0.437, 0.118, -0.275],
            [s * 0.434, -0.146, -0.296],
            [s * 0.466, -0.413, -0.326],
            [s * 0.489, -0.588, -0.376],
            [s * 0.423, -0.682, -0.342],
            [s * 0.351, -0.706, -0.296],
          ],
          0.095,
          [0.41, 0.899, 1, 0.868, 0.816, 0.961, 0.866, 0.514, 0.044],
          0.91,
        );
        if (!g.lod)
          g.lock(
            [
              [s * 0.421, -0.185, -0.284],
              [s * 0.479, -0.381, -0.351],
              [s * 0.543, -0.509, -0.361],
              [s * 0.511, -0.636, -0.374],
            ],
            0.031,
            { flow: 0.84, twist: s * 0.46, depth: 0.81, steps: 9, fine: true },
          );
      }
      break;
    case "dumpling":
      for (const s of sides) {
        bun(g, [s * 0.316, 0.456, -0.119], 0.177, 1.06, 3.29);
        if (!g.lod)
          g.lock(
            [
              [s * 0.251, 0.498, -0.163],
              [s * 0.281, 0.602, -0.192],
              [s * 0.43, 0.621, -0.178],
              [s * 0.512, 0.541, -0.138],
              [s * 0.448, 0.391, -0.131],
            ],
            0.026,
            { flow: 0, depth: 1.1, steps: 17, widths: [0.51, 1, 0.68, 0.41, 0.057] },
          );
      }
      break;
    case "bow":
      ribbon(g);
      break;
    case "spiral":
      for (const s of sides) ringlet(g, s);
      break;
    case "sport":
      if (g.lod !== 2) band(g, [0.011, 0.509, -0.228], [0.03, 0.747, -0.836], 0.121, "#b52a32");
      tail(
        g,
        [
          [0.005, 0.437, -0.163],
          [0.016, 0.577, -0.31],
          [0.028, 0.509, -0.443],
          [0.017, 0.158, -0.455],
          [0.009, -0.147, -0.526],
          [0.039, -0.402, -0.535],
          [0.087, -0.549, -0.453],
        ],
        0.139,
        [0.457, 0.89, 1, 0.896, 0.753, 0.553, 0.052],
        0.86,
      );
      if (g.lod !== 2)
        g.lock(
          [
            [-0.014, 0.36, -0.393],
            [0.036, 0.163, -0.49],
            [0.059, -0.054, -0.568],
            [0.081, -0.238, -0.618],
            [0.074, -0.21, -0.686],
          ],
          0.058,
          {
            widths: [0.73, 1, 0.89, 0.54, 0.122],
            depth: 0.79,
            twist: -0.74,
            flow: 0.64,
            steps: 13,
          },
        );
      break;
    case "iris":
      band(g, [0.264, 0.456, -0.142], [0.69, 0.66, -0.26], 0.071, "#3d286c");
      tail(
        g,
        [
          [0.256, 0.369, -0.108],
          [0.339, 0.504, -0.206],
          [0.438, 0.413, -0.254],
          [0.411, 0.114, -0.274],
          [0.477, -0.089, -0.289],
          [0.483, -0.299, -0.253],
          [0.389, -0.421, -0.217],
          [0.338, -0.419, -0.173],
        ],
        0.117,
        [0.47, 0.84, 0.921, 0.86, 1, 0.92, 0.412, 0.033],
        0.84,
      );
      break;
    case "antenna":
      antenna(g);
      break;
    case "cocoa":
      bun(g, [0.016, 0.516, -0.229], 0.193, 1.072, 3.38);
      break;
    case "citrus":
    case "ocean":
      for (const s of sides)
        bun(g, [s * 0.332, 0.438, -0.123], id === "ocean" ? 0.143 : 0.118, 1.047, 3.074);
      break;
    case "blush":
      for (const s of sides) {
        band(g, [s * 0.348, 0.103, -0.134], [s, 0.4, -0.36], 0.073, "#db477a");
        tail(
          g,
          [
            [s * 0.278, 0.119, -0.104],
            [s * 0.351, 0.119, -0.145],
            [s * 0.421, 0.066, -0.183],
            [s * 0.455, -0.067, -0.197],
            [s * 0.457, -0.219, -0.221],
            [s * 0.508, -0.345, -0.21],
            [s * 0.593, -0.356, -0.203],
          ],
          0.125,
          [0.39, 0.53, 0.86, 0.99, 0.96, 0.63, 0.032],
          0.55,
        );
      }
      break;
    case "sprout":
      for (const s of sides) {
        for (let i = -1; i <= 1; i++) {
          g.lock(
            [
              [s * 0.182, 0.377, -0.099],
              [s * (0.219 + 0.036 * i), 0.483, -0.099 + 0.034 * i],
              [s * (0.299 + 0.073 * i), 0.649 - 0.039 * i * i, -0.141 + 0.048 * i],
              [
                s * (0.364 + 0.145 * i),
                0.722 - 0.103 * i * i - 0.054 * i + s * i * 0.012,
                -0.214 + 0.068 * i,
              ],
            ],
            0.081,
            {
              widths: [0.61, 1, 0.849, 0.346, 0.016],
              depth: 0.67,
              twist: s * (0.58 + i * 0.29),
              flow: 0.15,
            },
          );
          g.lock(
            [
              [s * 0.154, 0.013, -0.205],
              [s * (0.214 + 0.062 * i), -0.081, -0.313],
              [s * (0.301 + 0.053 * i), -0.269, -0.399 + 0.056 * i],
              [s * (0.365 + 0.107 * i), -0.291 + 0.053 * i * i + 0.084 * i, -0.496 + 0.085 * i],
            ],
            0.073,
            { depth: 0.78, flow: 0.26, twist: s * (0.86 + 0.24 * i), shade: 1 + i * 0.072 },
          );
        }
      }
      break;

    case "plait":
      doubleBubbles(g);
      break;
    case "honey":
    case "mint":
      braids(g, id === "mint");
      break;
    case "aqua":
      aqua(g);
      break;
    case "samurai":
    case "hawk":
      topKnot(g);
      break;
    case "punk":
      redTail(g);
      break;
    case "brush":
      highLocs(g);
      break;
    case "berry":
      berry(g);
      break;
    case "plum":
      plum(g);
      break;
  }
}
