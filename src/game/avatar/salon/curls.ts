import { scalpPoint } from "./plume.ts";
import { MathUtils } from "three";
import type { Groom, Point } from "./groom.ts";
const { sin, cos, abs, PI, min, max } = Math;
const { lerp, smoothstep } = MathUtils;
const tau = 2 * PI;

// Center small ringlets on staggered latitude bands. In the local tangent
// plane a curved ridge turns down into a dark, recessed core. All tiers
// share these coordinates so distance changes never move a curl.
const coils = [1, 7, 11, 15, 15, 14, 10, 6].flatMap((count, row) =>
  Array.from({ length: count }, (_, i) => {
    const seed = 31.67 * row + 67.39 * i;
    const a = ((i + (row % 2) * 0.45) * tau) / count + 0.04 * sin(seed * 2.8);
    const theta = 0.046 + 0.385 * row + 0.03 * sin(seed);
    const r = sin(theta),
      n = cos(theta),
      w = sin(a),
      d = cos(a);
    return {
      x: r * w,
      y: n,
      z: r * d,
      c: d,
      s: w,
      r,
      offset: 3.39 * sin(3.51 * seed),
      turn: (i + row) % 2 === 1 ? 1 : -1,
      width: 0.279 + 0.017 * cos(17 * seed),
      height: 0.272 + 0.018 * cos(4.22 * seed),
    };
  }),
);
function coil(x: number, y: number, z: number, detail: number) {
  let lift = 0,
    light = 0;
  for (const f of coils) {
    if (f.x * x + f.y * y + f.z * z < 0.916) continue;
    const u = (x * f.c - z * f.s) / f.width,
      v = (y * f.r - (x * f.s + z * f.c) * f.y) / f.height;
    const d = Math.sqrt(u * u + v * v);
    if (d > 1.13) continue;
    const t = Math.atan2(v, u) * f.turn - 7.43 * d + f.offset;
    const fold = 0.5 + 0.5 * cos(t);
    const mask = 1 - smoothstep(d, 0.413, 1.033);
    const h = mask * (0.042 + detail * (0.035 * fold - 0.021 * (1 - smoothstep(d, 0, 0.45))));
    lift += h * h;
    const vlight = mask * (0.38 + detail * (1.23 * fold - 0.48 * (1 - smoothstep(d, 0, 0.38))));
    light = max(light, vlight);
  }
  return { lift: Math.sqrt(lift), tint: 0.43 + 0.482 * light };
}

function looseWaves(g: Groom) {
  const lock = (path: Point[], size: number, out: Point, flow = 0.097) =>
    g.lock(path, size, {
      extrude: true,
      out,
      steps: 17,
      depth: 0.735,
      twist: 0.159,
      flow,
      repeat: 1.18,
      taper: 0.64,
      widths: [0.066, 0.66, 0.93, 1, 0.88, 0.42, 0.009],
      tint: (t, u) => 0.85 + 0.14 * sin(t * PI) + 0.1 * cos(tau * u),
    });
  // One longer wave hangs over the left eyebrow. The other side rolls
  // straight back, leaving a natural, slightly offset widow's peak.
  lock(
    [
      [0.132, 0.389, 0.173],
      [0.083, 0.418, 0.286],
      [0.011, 0.381, 0.325],
      [-0.021, 0.297, 0.387],
      [-0.038, 0.198, 0.398],
      [-0.093, 0.156, 0.369],
      [-0.154, 0.179, 0.341],
    ],
    0.084,
    [0, 0.22, 1],
    0.17,
  );
  lock(
    [
      [0.112, 0.399, 0.11],
      [0.016, 0.501, 0.255],
      [-0.115, 0.477, 0.308],
      [-0.192, 0.381, 0.316],
      [-0.302, 0.331, 0.273],
      [-0.361, 0.348, 0.229],
      [-0.381, 0.391, 0.17],
    ],
    0.103,
    [-0.48, 0.41, 0.81],
  );
  lock(
    [
      [0.101, 0.332, 0.17],
      [0.146, 0.402, 0.29],
      [0.219, 0.38, 0.318],
      [0.264, 0.262, 0.309],
      [0.328, 0.201, 0.259],
      [0.41, 0.223, 0.223],
      [0.443, 0.291, 0.164],
    ],
    0.094,
    [0.54, 0.24, 0.86],
  );
  lock(
    [
      [0.09, 0.465, 0.025],
      [0.078, 0.541, 0.146],
      [-0.031, 0.586, 0.181],
      [-0.167, 0.553, 0.175],
      [-0.255, 0.483, 0.162],
      [-0.336, 0.474, 0.129],
      [-0.379, 0.542, 0.138],
    ],
    0.104,
    [0, 0.87, 0.51],
  );
  for (const s of [-1, 1]) {
    const sweep = (pts: Point[], w: number, out: Point) =>
      lock(
        pts.map(([x, y, z], j) => [s * x, y + 0.025 * s * sin(0.79 * j), z]),
        w,
        [s * out[0], out[1], out[2]],
      );
    sweep(
      [
        [0.221, 0.31, 0.107],
        [0.251, 0.324, 0.237],
        [0.265, 0.239, 0.288],
        [0.319, 0.153, 0.239],
        [0.403, 0.127, 0.163],
        [0.461, 0.154, 0.104],
        [0.464, 0.218, 0.061],
      ],
      0.083,
      [0.78, 0.02, 0.69],
    );
    sweep(
      [
        [0.231, 0.264, -0.012],
        [0.359, 0.232, 0.15],
        [0.414, 0.165, 0.111],
        [0.434, 0.099, 0.033],
        [0.409, 0.043, 0.018],
        [0.43, 0.016, 0.035],
        [0.466, 0.048, 0.107],
      ],
      0.078,
      [0.94, 0.16, 0.38],
    );
    sweep(
      [
        [0.111, 0.351, -0.184],
        [0.17, 0.353, -0.353],
        [0.17, 0.215, -0.377],
        [0.082, 0.116, -0.432],
        [0.073, 0.009, -0.411],
        [0.091, -0.093, -0.321],
        [0.145, -0.179, -0.271],
      ],
      0.127,
      [0.23, 0.073, -0.941],
    );
    if (g.lod === 2) continue;
    sweep(
      [
        [0.054, 0.441, 0.003],
        [0.179, 0.506, 0.113],
        [0.294, 0.437, 0.151],
        [0.354, 0.321, 0.047],
        [0.414, 0.271, -0.09],
        [0.461, 0.308, -0.161],
        [0.446, 0.387, -0.215],
      ],
      0.102,
      [0.89, 0.45, 0.19],
    );
    sweep(
      [
        [0.251, 0.316, -0.111],
        [0.328, 0.324, -0.104],
        [0.413, 0.3, -0.12],
        [0.439, 0.189, -0.155],
        [0.413, 0.12, -0.249],
        [0.381, 0.133, -0.322],
        [0.392, 0.187, -0.353],
      ],
      0.091,
      [0.91, 0.193, -0.47],
    );
    sweep(
      [
        [0.331, 0.141, -0.088],
        [0.362, 0.178, -0.214],
        [0.369, 0.054, -0.221],
        [0.324, 0.002, -0.229],
        [0.294, -0.087, -0.182],
        [0.327, -0.109, -0.16],
        [0.355, -0.098, -0.092],
      ],
      0.097,
      [0.81, 0, -0.531],
    );
    sweep(
      [
        [0.052, 0.46, -0.066],
        [0.102, 0.527, -0.181],
        [0.193, 0.457, -0.273],
        [0.235, 0.353, -0.315],
        [0.31, 0.27, -0.308],
        [0.364, 0.294, -0.259],
        [0.391, 0.358, -0.213],
      ],
      0.104,
      [0.51, 0.69, -0.672],
    );
  }
  if (g.lod === 2) return;
  lock(
    [
      [0.058, 0.464, -0.072],
      [0.074, 0.52, -0.204],
      [0.039, 0.459, -0.312],
      [-0.037, 0.362, -0.397],
      [-0.049, 0.262, -0.421],
      [0.019, 0.202, -0.43],
      [0.117, 0.198, -0.413],
    ],
    0.116,
    [0.025, 0.491, -0.872],
  );
  lock(
    [
      [-0.283, 0.187, 0.123],
      [-0.299, 0.17, 0.233],
      [-0.314, 0.081, 0.239],
      [-0.311, 0.009, 0.187],
      [-0.264, -0.052, 0.166],
    ],
    0.047,
    [-0.84, 0.039, 0.62],
  );
  lock(
    [
      [0.048, 0.49, 0.071],
      [-0.062, 0.592, 0.076],
      [-0.172, 0.605, 0.072],
      [-0.249, 0.528, 0.066],
      [-0.287, 0.411, -0.01],
    ],
    0.029,
    [0, 0.863, 0.511],
  );
}

function edge(a: number, hat: boolean) {
  const front = cos(a);
  const ear = smoothstep(abs(front), 0.035, 0.44);
  const side = hat ? 0.11 - 0.046 * ear : 0.043 - 0.069 * ear;
  const brow = hat ? 0.151 : 0.286 + 0.015 * sin(6 * a) + 0.016 * sin(4 * a + 0.94);
  const line = lerp(side, brow, smoothstep(front, 0.262, 0.855));
  return lerp(line, -0.251 + 0.012 * sin(9 * a), smoothstep(-front, 0.015, 0.677));
}

export function curls(g: Groom, loose: boolean) {
  const { lod, hat } = g;
  const rows = (hat ? [16, 12, 9] : loose ? [15, 10, 7] : [19, 13, 9])[lod]!;
  const cols = (hat ? [52, 36, 26] : loose ? [39, 29, 21] : [59, 39, 25])[lod]!;
  const shoulder = 1 - (loose || hat ? (lod === 2 ? 1 : 2) : [3, 2, 2][lod]!) / rows;
  const lift = hat ? 0.442 : loose ? 0.441 : 0.449;
  const width = hat ? 0.389 : loose ? 0.392 : 0.432;
  const depth = hat ? 0.369 : loose ? 0.36 : 0.385;
  let tint = 1;
  g.surface(
    rows,
    cols,
    {
      openHem: true,
      repeat: loose ? 5 : 7,
      density: (t, u) =>
        1 -
        ((loose ? 0.21 : 0.14) + 0.075 * cos(tau * (u - 0.5))) * smoothstep(t, shoulder - 0.08, 1),
      tint: (t, u) =>
        loose ? 0.76 + 0.12 * cos(9 * tau * u + 0.87 * sin(9 * t)) + 0.12 * sin(PI * t) : tint,
      weight: (t) => 0.034 * smoothstep(t, 0.12, shoulder) * (1 - smoothstep(t, shoulder, 1)),
    },
    (t, u) => {
      const p = ((u === 1 ? 0 : u) - 0.5) * tau + 0.012;
      const v = min(1, t / shoulder);
      const roll = max(0, (t - shoulder) / (1 - shoulder));
      const a = p + sin(PI * v) * (0.112 * sin(3 * p + v * 4.73) + 0.048 * cos(4 * p - v * 5.9));
      const side = smoothstep(abs(a), 0.85, 1.51);
      const neckline = smoothstep(abs(a), 1.27, 2.038);
      const rim = 0.009 * cos(13 * a + 0.98 * sin(4 * a));
      const curlEdge = lerp(0.249 - 0.024 * sin(5 * a) + rim, -0.008 + rim, side);
      const hem =
        loose || hat ? edge(a, hat) : lerp(curlEdge, -0.22 + 0.006 * cos(9 * a), neckline);
      const theta = lerp(0.005, Math.acos((hem + (loose || hat ? 0.024 : 0.06) - 0.134) / lift), v);
      const r = sin(theta),
        n = cos(theta);
      const x = r * sin(a),
        z = r * cos(a);
      const scallop = cos(11 * p + 0.84 * sin(9 * theta)) * sin(9 * theta - 0.62 * cos(6 * p));
      const relief =
        (lod === 2 ? 0.019 : 0.016) * scallop * r + 0.011 * cos(x * 7 + 3.71 * n) * sin(z * 6);
      const arc = theta + roll * 0.281;
      const plume = loose
        ? null
        : coil(sin(arc) * sin(a), cos(arc), sin(arc) * cos(a), [1, 0.69, 0.43][lod]!);
      tint = plume?.tint ?? 1;
      const bulge = loose
        ? relief + (!hat && lod === 2 ? 0.038 : 0.003)
        : (plume?.lift ?? 0) * (0.97 - 0.36 * roll) + relief * 0.474;
      const taper = smoothstep(-n, 0.398, 0.82) * neckline;
      const radius =
        r ** 0.914 *
        (1 - 0.227 * taper) *
        (1 - (loose || hat ? 0.217 : 0.366) * (1 - cos(roll * PI * 0.5)));
      const y = 0.134 + (lift + bulge) * n - (loose || hat ? 0.03 : 0.068) * sin(roll * PI * 0.5);
      const front = 1 - smoothstep(abs(a), 0.85, loose ? 1.62 : 1.34);
      const fit = front * smoothstep(t, shoulder - (loose ? 0.13 : 0.033), shoulder + 0.082);
      const skin = scalpPoint(y, a, [0.01, 0.016, 0.03][lod]! - 0.017 * roll ** 2);
      const xx = (width + bulge) * sin(a) * radius;
      const zz = -0.014 + (depth + bulge) * cos(a) * radius;
      return [lerp(xx, skin[0], fit), y, lerp(zz, skin[2], fit)];
    },
  );
  if (hat) return;
  if (loose) looseWaves(g);
  else if (lod !== 2) ringlets(g);
}

// Only the curls that break the silhouette need a real winding tip.
// The smaller coils between them use the same relief at every distance.
function ringlets(g: Groom) {
  const ring = (a: number, theta: number, radius: number, phase: number, spin: number) => {
    const ca = cos(a),
      sa = sin(a),
      ct = cos(theta),
      st = sin(theta);
    const axis: Point = [sa * st, ct, ca * st];
    const path = Array.from({ length: 11 }, (_, i): Point => {
      const t = i / 10,
        angle = phase + spin * t * PI * 1.76,
        radiusAt = radius * (1 - 0.871 * t ** 1.7);
      const u = radiusAt * cos(angle),
        v = radiusAt * sin(angle);
      const surface = 0.006 + 0.047 * sin(t * PI * 0.875);
      return [
        (0.427 + surface) * axis[0] + ca * u - ct * sa * v,
        0.134 + (0.445 + surface) * axis[1] + st * v,
        -0.014 + (0.385 + surface) * axis[2] - sa * u - ct * ca * v,
      ];
    });
    g.lock(path, radius * 0.622, {
      out: axis,
      steps: 14,
      depth: 1.04,
      taper: 0.417,
      flow: 0.038,
      twist: 0,
      extrude: true,
      repeat: 1.33,
      widths: [0.35, 0.87, 1, 0.84, 0.57, 0.013],
      tint: (t, u) =>
        0.78 + 0.21 * sin(t * PI) + 0.1 * cos(tau * u) - 0.353 * smoothstep(t, 0.75, 1),
    });
  };
  ring(0.057, 1.108, 0.093, 0.42, 1);
  for (const s of [-1, 1]) {
    ring(s * 0.583, 1.111, 0.096, 0.532 + s * 0.89, -s);
    ring(s * 1.073, 1.366, 0.098, 2.05 + s * 0.58, s);
    ring(s * 2.677, 1.09, 0.097, 1.27 + s * 0.26, -s);
    if (g.lod) continue;
    ring(s * 0.36, 0.681, 0.107, 3.44 + s * 0.76, s);
    ring(s * 1.117, 0.959, 0.106, 2.31 + s * 0.53, -s);
    ring(s * 1.548, 1.462, 0.114, 1.44 - s * 0.28, s);
    ring(s * 1.916, 1.856, 0.102, 1.07 + s * 0.39, -s);
    ring(s * 2.714, 1.72, 0.097, 1.11 - s * 0.53, s);
  }
  if (!g.lod) ring(3.121, 0.507, 0.093, 2.31, -1);
}
