import { scalpPoint } from "./plume.ts";
import { MathUtils } from "three";
import type { Groom, Point } from "./groom.ts";
import { curls } from "./curls.ts";

const { sin, cos, abs, exp, PI, min, max } = Math;
const { lerp, smoothstep } = MathUtils;
const bell = (a: number, span: number) => exp(-((a / span) ** 2));

// Leave the crown exposed. The hairline curves down behind the occiput,
// while the fibers fan out from each temple and meet at the neckline.
function recede(g: Groom) {
  g.surface(
    [18, 13, 9][g.lod]!,
    [68, 42, 26][g.lod]!,
    {
      flow: 0,
      repeat: 5,
      density: (t, u) => 0.08 + 0.92 * smoothstep(min(t, 1 - t, 1.6 * u, 1.6 * (1 - u)), 0, 0.145),
      tint: (t, u) => 0.89 + 0.09 * cos(30 * PI * u + t * 0.81) + 0.09 * sin(t * PI),
    },
    (t, u) => {
      const s = 2 * u - 1;
      const v = t * 0.63 + 0.37 * smoothstep(t, 0, 1);
      const a =
        PI +
        s * (2.165 - 0.491 * v) -
        0.192 * sin(PI * s) * sin(v * PI) +
        0.059 * sin(2 * PI * s) * sin(v * PI);
      const edge = min(t, 1 - t, u, 1 - u);
      const rib = 0.011 * cos(13 * PI * s + t * 1.24) + 0.003 * cos(27 * PI * s - t * 1.5);
      const brow =
        0.224 + 0.111 * smoothstep(abs(s), 0.037, 0.79) - 0.053 * smoothstep(abs(s), 0.74, 1);
      const nape =
        0.051 - 0.254 * smoothstep(-cos(a), 0.121, 0.89) - 0.056 * bell(abs(s) - 0.97, 0.095);
      const y = lerp(brow + rib * 0.46, nape + rib * 0.32, v);
      const mass = smoothstep(edge, 0, 0.122);
      return scalpPoint(
        y,
        a,
        [0.002, 0.006, 0.015][g.lod]! + mass * (0.013 + rib + 0.026 * sin(PI * t)),
      );
    },
    false,
  );
}

type Wave = "center" | "gold" | "layer" | "fairy";
const sides = [-1, 1];
function foundation(g: Groom, id: Wave) {
  const parted = id === "gold" || id === "center",
    short = id === "center",
    side = id === "fairy";
  const rows = (g.hat ? [18, 12, 9] : [15, 10, 7])[g.lod]!;
  const cols = (g.hat ? [61, 40, 25] : short ? [54, 37, 22] : [52, 32, 18])[g.lod]!;
  const lipStart = 1 - (g.lod === 2 ? 1 : 2) / rows;
  const part = parted ? 0 : 0.365;
  g.surface(
    rows,
    cols,
    {
      openHem: true,
      weight: (t) => 0.028 * sin(PI * t) ** 2,
      density: (t, u) =>
        1 - (0.24 + 0.18 * cos((u - 0.5) * PI * 2)) * smoothstep(t, lipStart - 0.083, 1),
      repeat: 5,
      tint: (t, u) => 0.82 + 0.116 * sin(t * PI) + 0.063 * cos(24 * PI * u + 0.74 * sin(t * 6)),
    },
    (t, u) => {
      const p = ((u === 1 ? 0 : u) - 0.5) * 2 * PI + 0.017;
      const v = min(1, t / lipStart);
      const lip = max(0, (t - lipStart) / (1 - lipStart));
      const bend = 0.249 * sin(4.12 * v + 0.218 * sin(4 * p)) * sin(p);
      const a =
        p + bend + part * (1 - v * v) * (1 + cos(p)) * 0.5 + 0.118 * sin(PI * v) * sin(3 * p);
      const d = abs(p);
      const rear = smoothstep(d, 1.56, 2.54);
      const temple = parted
        ? 0.05 - 0.062 * bell(d - 1.244, 0.122)
        : 0.054 - 0.119 * bell(d - 1.252, 0.151);
      const brow = parted ? 0.302 - 0.039 * bell(d, 0.194) : 0.281 + 0.05 * sin(p);
      const fringe = lerp(temple, brow, 1 - smoothstep(d, 0.49, 1.235));
      // Carry the diagonal fringe to its roots in profile, below the free tip.
      const support = parted || g.hat ? 0 : bell(p + 0.741, 0.461);
      const hem =
        lerp(fringe, short ? -0.218 : -0.231, rear) +
        0.013 * sin(12 * p) * smoothstep(d, 0.61, 1.45) -
        0.114 * support;
      const q = lerp(0.004, Math.acos((hem + 0.024 - 0.117) / 0.453), v);
      const shoulder = sin(q),
        n = cos(q);
      const roll = lip * PI * 0.5;
      const groove = 0.016 * cos(11 * p + sin(3 * p) + v * 1.23) + 0.005 * sin(19 * p + v * 1.5);
      const lobe = 0.036 * bell(abs(p) - 0.63, 0.43) * sin(v * PI);
      const plume = (short ? 0.013 : side ? 0.025 : 0.022) + 0.006 * (g.lod === 2 ? 1 : 0);
      const mass =
        plume + shoulder * (groove + lobe + 0.003 * rear) + 0.016 * (1 - cos(2 * p)) * sin(v * PI);
      const templeFill = parted ? 0.068 * bell(d - 0.64, 0.48) * sin(v * PI) : 0;
      const width =
        shoulder ** 0.79 *
        (1 - 0.266 * (1 - cos(roll))) *
        (1 - 0.311 * smoothstep(-n, 0.398, 0.881) * rear);
      const seam = 0.013 * bell(p, 0.184) * sin(v * PI);
      const y =
        0.117 + (0.453 + mass - seam) * n + (parted ? 0.018 * (1 - v) ** 2 : 0) - 0.027 * sin(roll);
      const taper = 1 - (short ? 0.25 : 0.19) * smoothstep(-n, 0.24, 0.713) * rear;
      const x = (0.374 + mass) * width * sin(a) * taper + 0.095 * (1 - v) ** 3 * (parted ? 0 : 1);
      const z =
        -0.014 +
        (0.343 + mass - seam + templeFill) * width * cos(a) +
        0.074 * support * bell(v - 0.769, 0.204);
      // Follow skin across the opening. Keep the turned nape behind long waves.
      const fit = smoothstep(v, 0.81 + 0.089 * support, 1) * (1 - smoothstep(d, 1.23, 1.92));
      const edge = scalpPoint(y, a, [0.012, 0.019, 0.03][g.lod]! - 0.016 * lip * lip);
      return [lerp(x, edge[0], fit), y, lerp(z, edge[2], fit)];
    },
  );
}

function partedLocks(g: Groom, gold: boolean) {
  for (const s of sides) {
    const curl = gold ? 0.048 : 0;
    const lock = (path: Point[], size: number, out: Point, flow: number, steps = 17) =>
      g.lock(
        path.map(([x, y, z]) => [
          s * x * (z < -0.12 ? 0.941 : 1),
          y + (s === 1 ? 0 : 0.008) * sin(y * 11),
          z * (z < 0 ? 0.86 : 1) - (g.lod === 2 && z > 0 ? 0.008 * smoothstep(y, 0.263, 0.412) : 0),
        ]),
        size * (gold ? 1 : 0.973),
        {
          depth: g.lod === 2 ? 0.85 : 0.77,
          extrude: true,
          out: [out[0] * s, out[1], out[2]],
          steps,
          flow,
          widths: [0.09, 0.64, 0.94, 1, 0.897, 0.62, 0.302, 0.01],
          twist: 0.188 * s,
          taper: 0.49,
          repeat: 1.3,
        },
      );
    // The front ribbons share a recessed root and open as they clear the brow.
    lock(
      [
        [0.006, 0.301, 0.272],
        [0.034, 0.381, 0.285],
        [0.111, 0.407, 0.297],
        [0.179, 0.354, 0.289],
        [0.215, 0.254, 0.273],
        [0.269, 0.185, 0.241],
        [0.337, 0.143, 0.171],
        [0.383 + curl * 0.78, 0.154, 0.088],
        [0.397 + curl * 0.98, 0.21, 0.031],
      ],
      0.089,
      [0.218, 0.324, 1],
      0.092,
    );
    lock(
      [
        [0.002, 0.412, 0.197],
        [0.041, 0.468, 0.242],
        [0.13, 0.461, 0.225],
        [0.212, 0.388, 0.205],
        [0.279, 0.318, 0.172],
        [0.352, 0.266, 0.096],
        [0.391, 0.237, 0.035],
        [0.414 + curl * 0.58, 0.228, -0.02],
        [0.388 + curl * 0.76, 0.281, -0.094],
      ],
      0.117,
      [0.59, 0.46, 0.73],
      0.107,
    );
    if (g.lod !== 2) {
      lock(
        [
          [0.088, 0.334, 0.266],
          [0.123, 0.298, 0.319],
          [0.133, 0.247, 0.314],
          [0.125, 0.214, 0.299],
          [0.108, 0.178, 0.298],
          [0.099, 0.154, 0.301],
          [0.109, 0.134, 0.299],
        ],
        gold ? 0.023 : 0.012,
        [0, 0, 1],
        0.148,
      );
      lock(
        [
          [0.001, 0.48, 0.066],
          [0.055, 0.528, 0.159],
          [0.169, 0.485, 0.108],
          [0.268, 0.431, 0.061],
          [0.368, 0.355, -0.037],
          [0.391, 0.28, -0.123],
          [0.379, 0.258, -0.201],
          [0.321, 0.234, -0.236],
        ],
        0.111,
        [0.86, 0.46, -0.34],
        0.062,
      );
    }
    if (gold) {
      if (g.lod !== 2)
        lock(
          [
            [0.258, 0.305, 0.112],
            [0.337, 0.19, 0.186],
            [0.353, 0.052, 0.144],
            [0.35, -0.027, 0.129],
            [0.304, -0.085, 0.168],
          ],
          0.046,
          [0.87, 0, 0.56],
          0.152,
        );
      lock(
        [
          [0.263, 0.32, -0.044],
          [0.34, 0.244, -0.129],
          [0.376, 0.148, -0.164],
          [0.389, 0.064, -0.163],
          [0.347, -0.036, -0.164],
          [0.297, -0.101, -0.119],
          [0.299, -0.163, -0.068],
          [0.357, -0.134, -0.057],
        ],
        0.087,
        [0.9, 0.04, -0.37],
        0.123,
        g.lod === 2 ? 10 : 17,
      );
    }
    if (g.lod === 2) continue;
    // Continue the side rolls around the ear into an S sweep at the nape.
    lock(
      [
        [0.069, 0.427, -0.146],
        [0.201, 0.402, -0.286],
        [0.294, 0.308, -0.291],
        [0.315, 0.193, -0.281],
        [0.291, 0.083, -0.309],
        [0.188, 0.019, -0.361],
        [0.09, -0.028, -0.374],
        [0.049, -0.14, -0.304],
      ],
      0.128,
      [0.46, 0.077, -0.81],
      0.064,
    );
    lock(
      [
        [0.03, 0.521, -0.034],
        [0.066, 0.51, -0.212],
        [0.129, 0.395, -0.321],
        [0.121, 0.287, -0.385],
        [0.076, 0.159, -0.416],
        [0.03, 0.057, -0.412],
        [0.027, -0.021, -0.383],
        [0.056, -0.103, -0.321],
      ],
      0.105,
      [0.27, 0.442, -0.86],
      0.062,
    );
    if (gold)
      lock(
        [
          [0.286, 0.248, -0.109],
          [0.369, 0.163, -0.187],
          [0.378, 0.091, -0.235],
          [0.314, 0.023, -0.293],
          [0.222, -0.058, -0.345],
          [0.136, -0.113, -0.322],
          [0.117, -0.165, -0.286],
          [0.168, -0.186, -0.261],
        ],
        0.084,
        [0.5, 0.11, -0.87],
        0.071,
      );
  }
}

function angled(g: Groom, fairy: boolean) {
  const wave = (path: Point[], size: number, out: Point, flow = 0.1) => {
    g.lock(
      path.map(([x, y, z]) => [x * (z < -0.18 ? 0.942 : 1), y, z * (z < 0 ? 0.871 : 1)]),
      size,
      {
        extrude: true,
        depth: 0.69,
        steps: 17,
        flow,
        twist: 0.119,
        out,
        taper: 0.592,
        repeat: 1.49,
        widths: [0.11, 0.651, 0.966, 1, 0.844, 0.492, 0.012],
      },
    );
  };
  for (const s of sides) {
    wave(
      [
        [s * 0.25, 0.333, 0.087],
        [s * 0.337, 0.186, 0.167],
        [s * 0.353, 0.071, 0.159],
        [s * 0.348, -0.028, 0.158],
        [s * 0.313, -0.122, 0.168],
        [s * 0.274, -0.18, 0.191],
        [s * 0.235, fairy ? -0.238 : -0.207, 0.209],
      ],
      0.069,
      [s * 0.8, 0.04, 0.66],
      0.219,
    );
    if (g.lod !== 2 || !fairy)
      wave(
        [
          [0.116, 0.494, -0.038],
          [s * 0.119, 0.522, -0.143],
          [s * 0.253, 0.421, -0.248],
          [s * 0.307, 0.288, -0.292],
          [s * 0.298, 0.171, -0.321],
          [s * 0.23, 0.068, -0.36],
          [s * 0.129, -0.059, -0.351],
        ],
        0.107,
        [s * 0.52, 0.26, -0.77],
      );
    wave(
      [
        [0.106, 0.483, 0.077],
        [0.087 + s * 0.08, 0.527, 0.028],
        [s * 0.223, 0.459, 0.099],
        [s * 0.327, 0.36, 0.103],
        [s * 0.38, 0.259, 0.044],
        [s * 0.391, 0.194, -0.016],
        [s * 0.394, 0.146, -0.109],
        [s * (fairy ? 0.426 : 0.321), fairy ? 0.177 : 0.054, -0.218],
      ],
      0.099,
      [s * 0.8, 0.33, 0.5],
    );
    if (g.lod === 2) continue;
    wave(
      [
        [s * 0.245, 0.247, -0.133],
        [s * 0.359, 0.149, -0.149],
        [s * 0.373, 0.064, -0.178],
        [s * 0.34, -0.027, -0.193],
        [s * 0.261, -0.109, -0.228],
        [s * 0.244, -0.16, -0.18],
        [s * 0.215, -0.218, -0.134],
      ],
      0.085,
      [s * 0.81, 0, -0.62],
    );
    wave(
      [
        [0.084, 0.51, -0.043],
        [s * 0.051, 0.498, -0.213],
        [s * 0.125, 0.397, -0.327],
        [s * 0.118, 0.277, -0.388],
        [s * 0.071, 0.157, -0.411],
        [s * 0.025, 0.021, -0.399],
        [s * 0.052, -0.114, -0.312],
      ],
      0.098,
      [s * 0.26, 0.367, -0.81],
    );
  }
  // Broad diagonal fringe. Both brow openings stay clear.
  wave(
    [
      [0.102, 0.369, 0.17],
      [0.096, 0.423, 0.267],
      [0.036, 0.401, 0.321],
      [-0.05, 0.328, 0.364],
      [-0.165, 0.248, 0.349],
      [-0.265, 0.191, 0.303],
      [-0.326, 0.118, 0.228],
      [-0.374, 0.014, 0.132],
    ],
    0.107,
    [0, 0.251, 1],
  );
  wave(
    [
      [0.131, 0.481, 0.067],
      [0.041, 0.518, 0.103],
      [-0.046, 0.521, 0.166],
      [-0.155, 0.465, 0.225],
      [-0.261, 0.373, 0.234],
      [-0.327, 0.277, 0.214],
      [-0.36, 0.201, 0.145],
      [-0.398, fairy ? 0.21 : 0.066, 0.053],
    ],
    0.104,
    [-0.48, 0.286, 0.861],
  );
  wave(
    [
      [0.092, 0.362, 0.161],
      [0.143, 0.411, 0.244],
      [0.212, 0.417, 0.26],
      [0.263, 0.339, 0.242],
      [0.321, 0.24, 0.209],
      [0.366, 0.127, 0.142],
      [0.38, 0.027, 0.078],
      [0.37, -0.036, 0.041],
    ],
    0.082,
    [0.813, 0.146, 0.59],
  );
  if (fairy) {
    g.lock(
      [
        [0.103, 0.424, 0.246],
        [0.08, 0.389, 0.372],
        [0.034, 0.351, 0.417],
        [-0.044, 0.277, 0.438],
        [-0.148, 0.217, 0.416],
        [-0.237, 0.176, 0.37],
        [-0.304, 0.153, 0.302],
        [-0.353, 0.176, 0.222],
      ],
      0.031,
      {
        depth: 0.47,
        flow: 0.104,
        out: [0, 0, 1],
        steps: 19,
        widths: [0.14, 0.64, 0.91, 1, 0.81, 0.59, 0.01],
        color: "#c2df39",
      },
    );
    for (let i = 0; i < 5; i++) {
      const a = i * PI * 0.4;
      g.oval(
        [0.398 - 0.012 * sin(a), 0.25 + 0.037 * cos(a), 0.11 + 0.039 * sin(a)],
        [0.019, 0.03, 0.03],
        { color: "#ff86a0", steps: 4 },
      );
    }
    g.oval([0.414, 0.25, 0.117], [0.017, 0.017, 0.017], { color: "#a7efd2", steps: 4 });
  }
}

export function wavedCut(g: Groom, id: string): boolean {
  if (id === "afro" || id === "puff") curls(g, id === "afro");
  else if (id === "recede") recede(g);
  else if (id === "layer" || id === "center" || id === "gold" || id === "fairy") {
    foundation(g, id);
    if (!g.hat) {
      if (id === "center" || id === "gold") partedLocks(g, id === "gold");
      else angled(g, id === "fairy");
    }
  } else return false;
  return true;
}
