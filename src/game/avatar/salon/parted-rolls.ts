import { MathUtils } from "three";
import type { Brush, Groom, Point } from "./groom.ts";

const { abs, sin, cos, exp, PI } = Math;
const { lerp, smoothstep } = MathUtils;
const bell = (x: number, w: number) => exp(-((x / w) ** 2));

// Meridians of the chibi-v4 head, in thousandths of a head unit.
// y, half width, half depth, depth centre.
const scalp = [
  [-207, 180, 194, 46],
  [-162, 261, 248, 20],
  [-108, 303, 282, 6],
  [-52, 330, 302, -6],
  [-14, 335, 302, -11],
  [35, 336, 304, -14],
  [101, 338, 316, -16],
  [190, 337, 312, -16],
  [273, 322, 298, -16],
  [354, 286, 265, -16],
  [420, 230, 218, -16],
  [470, 156, 151, -16],
  [499, 78, 73, -16],
  [505, 21, 20, -16],
] as const;
function profile(y: number): Point {
  let i = 1;
  while (i < scalp.length - 1 && scalp[i]![0] < y) i++;
  const a = scalp[i - 1]!,
    b = scalp[i]!,
    t = (y - a[0]) / (b[0] - a[0]);
  return [lerp(a[1], b[1], t), lerp(a[2], b[2], t), lerp(a[3], b[3], t)];
}
// Keep a vertex on the temple point even at the lowest detail.
function meridian(u: number) {
  const d = abs(2 * u - 1) * 9;
  return (
    Math.sign(u - 0.5) *
    (d < 2
      ? d * 0.35
      : d < 4
        ? 0.7 + (d - 2) * 0.26
        : d < 6
          ? 1.22 + (d - 4) * 0.32
          : 1.86 + ((d - 6) * (PI - 1.86)) / 3)
  );
}
function roots(g: Groom, part: boolean) {
  const margin = [0, 5, 16][g.lod]!;
  const at = (t: number, u: number): Point => {
    const a = meridian(u),
      d = abs(a);
    const brow =
      (part ? 286 + 19 * smoothstep(d, 0, 0.555) : 279) +
      14 * bell(d - 0.5, 0.39) +
      3 * sin(21 * a);
    const hem =
      lerp(brow, 50, smoothstep(d, 0.615, 1.18)) -
      64 * bell(d - 1.22, 0.126) -
      248 * smoothstep(d, 1.71, 2.89);
    const polar = lerp(0.007, Math.acos((hem - 113) / 392), t);
    const y = 113 + 392 * cos(polar);
    const [rx, rz, cz] = profile(y);
    const rise = smoothstep(y, -125, 378);
    const side = smoothstep(d, 0.77, 1.75);
    const sweep = 0.61 * smoothstep(d, 1.32, PI) * (part ? 1 : -1);
    const p =
      a + sweep * rise + (-0.58 * smoothstep(y, 50, 433) + 0.096 * sin(y * 0.014)) * sin(a) * side;
    const crown = smoothstep(y, 149, 505),
      pole = smoothstep(y, 361, 505);
    const front = smoothstep(cos(p), -0.4, 0.99);
    const az = lerp(a, p, 0.25);
    const wave = 13 * az + 0.68 * sin(3 * a) + 0.45 * cos(4 * a) + 0.41 * cos(y * 0.018);
    const ridge = 1 - Math.pow((1 - cos(wave)) * 0.5, 0.63);
    const blend = smoothstep(1 - t, 0, 0.243);
    const lift =
      (19 + margin + (18 + (0.53 + 0.47 * side) * 44 * ridge) * rise) * blend + 4 + margin * 0.19;
    // Coarse triangles cut across the convex occiput, particularly where
    // adjacent meridians leave the ear for the nape. Compensate only there.
    const chord = [4, 22, 63][g.lod]! * smoothstep(d, 1.68, 2.41) * smoothstep(t, 0.55, 0.96);
    const r = lift * sin(polar);
    const bulge = bell(y - 394, 116) * front * blend;
    const x = (rx + r + 0.45 * chord) * sin(p) + (part ? -42 : 45) * pole;
    const z = cz + (rz + r + chord) * cos(p) - 42 * pole + (part ? 104 : 173) * bulge;
    const height = y + lerp(lift, 75, pole) * crown + (part ? 26 : 51) * bulge;
    return [x * 0.001, height * 0.001, z * 0.001];
  };
  g.surface(
    [18, 11, 7][g.lod]!,
    [72, 36, 18][g.lod]!,
    {
      openHem: true,
      repeat: 5,
      density: (t, u) => {
        const a = abs(meridian(u));
        const fade = smoothstep(a, 0.71, 1.24);
        return (
          1 -
          (0.32 + (part ? 0.3 : -0.235) * fade) *
            smoothstep(t, 0.9 - (part ? 0.14 : -0.02) * fade, 1)
        );
      },
      tint: (t, u) => 0.88 + 0.054 * sin(t * PI) + 0.045 * cos(9 * meridian(u) + 3 * t),
    },
    at,
  );
  if (g.lod) return;
  // Feather the hairline only on exposed sections, following the roots.
  for (const [u, dv, length] of [
    [0.348, -0.009, 0.028],
    [0.372, -0.008, 0.034],
    [0.619, 0.011, 0.029],
    [0.645, 0.009, 0.027],
    [0.479, -0.01, 0.046],
    [0.497, -0.009, 0.032],
    [0.555, 0.007, 0.031],
  ] as const) {
    const guide = [-0.092, -0.047, -0.009, length].map((dt, i) => {
      const [x, y, z] = at(1 + dt, u + dv * (i / 3) ** 1.3);
      return [x * 1.007, y, z * 1.007] as Point;
    });
    g.lock(guide, 0.0058, {
      extrude: true,
      fine: true,
      steps: 5,
      flow: 0.008,
      widths: [0.32, 1, 0.73, 0.004],
      depth: 0.39,
      taper: 0.75,
      density: (t) => 1 - 0.53 * t * t,
    });
  }
}

function plume(g: Groom, path: Point[], radius: number, brush: Brush = {}) {
  g.lock(
    path.map(([x, y, z]) => [x * 0.001, y * 0.001, z * 0.001]),
    radius * 0.001 * (g.lod === 2 ? 1.09 : 1),
    {
      extrude: true,
      depth: 0.75,
      flow: 0.09,
      twist: 0.13,
      steps: 17,
      taper: 0.64,
      widths: [0.16, 0.71, 1, 0.96, 0.72, 0.41, 0.01],
      ...brush,
    },
  );
}

function partCut(g: Groom) {
  // Asymmetric root lift. The face-framing lock changes direction twice
  // before returning to the cheek. Only its free tail moves appreciably.
  plume(
    g,
    [
      [-105, 331, 252],
      [-86, 418, 322],
      [23, 489, 335],
      [161, 445, 307],
      [237, 318, 261],
      [252, 157, 226],
      [329, 47, 209],
      [338, -75, 212],
      [259, -166, 246],
    ],
    84,
    {
      depth: 0.98,
      widths: [0.38, 0.97, 1, 0.85, 0.68, 0.7, 0.67, 0.45, 0.015],
      steps: 28,
      twist: -0.24,
      taper: 0.32,
      weight: (t) => 0.08 * t * t + 0.32 * smoothstep(t, 0.53, 1),
    },
  );
  plume(
    g,
    [
      [-137, 348, 212],
      [-79, 470, 265],
      [66, 514, 242],
      [229, 426, 216],
      [309, 251, 171],
      [332, 134, 111],
      [317, 57, 32],
    ],
    115,
    { out: [0.55, 0.3, 1], steps: 22, depth: 0.83 },
  );
  plume(
    g,
    [
      [-139, 402, 110],
      [-42, 514, 142],
      [119, 507, 76],
      [274, 390, 15],
      [345, 241, -47],
      [322, 67, -92],
    ],
    115,
    { out: [0.55, 0.7, 0.56] },
  );
  plume(
    g,
    [
      [-116, 333, 248],
      [-211, 355, 252],
      [-302, 304, 183],
      [-331, 245, 122],
      [-359, 189, -5],
      [-298, 126, -130],
    ],
    74,
    {
      out: [-1, 0.18, 0.83],
      twist: -0.19,
      depth: 0.7,
      steps: 20,
      widths: [0.12, 0.89, 1, 0.83, 0.54, 0.26, 0.02],
    },
  );
  if (g.lod === 2) return;
  plume(
    g,
    [
      [-117, 376, 182],
      [-229, 417, 168],
      [-307, 339, 59],
      [-349, 247, -51],
      [-293, 131, -167],
    ],
    101,
    { out: [-1, 0.5, 0.22], depth: 0.45 },
  );
}
function quiff(g: Groom) {
  // Vary the crests in height, setback and lean. Their tips curl back,
  // while the lower sections overlap where they leave the hairline.
  plume(
    g,
    [
      [12, 291, 271],
      [67, 352, 383],
      [167, 392, 406],
      [278, 364, 331],
      [349, 383, 211],
      [372, 461, 117],
    ],
    102,
    { depth: 0.9, twist: -0.24, steps: 20 },
  );
  plume(
    g,
    [
      [-31, 283, 274],
      [-38, 366, 379],
      [55, 451, 419],
      [163, 485, 391],
      [265, 486, 293],
      [321, 514, 195],
      [317, 574, 132],
    ],
    111,
    { depth: 0.87, steps: 23, twist: 0.18, widths: [0.26, 0.8, 1, 0.96, 0.77, 0.47, 0.012] },
  );
  plume(
    g,
    [
      [-81, 285, 253],
      [-131, 358, 344],
      [-148, 468, 362],
      [-86, 565, 309],
      [4, 627, 199],
      [65, 692, 112],
    ],
    121,
    { depth: 0.91, steps: 20 },
  );
  plume(
    g,
    [
      [-113, 281, 245],
      [-245, 339, 282],
      [-327, 388, 223],
      [-343, 451, 147],
      [-321, 528, 105],
    ],
    86,
    { out: [-0.76, 0.09, 0.85], twist: -0.16 },
  );
  if (g.lod === 2) return;
  plume(
    g,
    [
      [-158, 302, 239],
      [-271, 323, 287],
      [-358, 371, 221],
      [-373, 423, 168],
      [-359, 479, 114],
    ],
    13,
    { fine: true, steps: 14 },
  );
  plume(
    g,
    [
      [-54, 322, 292],
      [-146, 480, 262],
      [-103, 536, 162],
      [35, 542, 116],
      [186, 470, 61],
      [260, 378, -22],
      [318, 256, -89],
    ],
    98,
    { out: [0.32, 0.77, 0.64], depth: 0.64 },
  );
  plume(
    g,
    [
      [143, 307, 248],
      [249, 352, 252],
      [325, 357, 145],
      [362, 316, 51],
      [353, 250, -56],
      [314, 143, -146],
    ],
    72,
    { out: [1, 0.23, 0.44], depth: 0.53, twist: -0.16 },
  );
}

export function partedRolls(g: Groom, id: string): boolean {
  if (g.hat || (id !== "part" && id !== "visor")) return false;
  const part = id === "part";
  roots(g, part);
  if (part) partCut(g);
  else quiff(g);
  return true;
}
