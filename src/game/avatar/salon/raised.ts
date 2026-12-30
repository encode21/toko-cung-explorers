import { scalpPoint } from "./plume.ts";
import { MathUtils } from "three";
import { brushedCrest, strokes, type Roll } from "./crest.ts";
import type { Groom, Point } from "./groom.ts";

const { abs, cos, exp, min, max, PI, sin, sqrt } = Math;
const { lerp, smoothstep } = MathUtils;
const bell = (x: number) => exp(-x * x);
type Raised = Roll | "visor" | "scarlet" | "flat" | "snow" | "cobalt";

// One continuous surface from the part to the sideburns and turned-in
// nape. A common coordinate system keeps upper curls rooted under a hat.
function hairline(g: Groom, id: Raised) {
  const flat = id === "flat",
    split = id === "snow" || id === "cobalt";
  const close = flat || id === "snow";
  const point = id === "bat" || id === "scarlet";
  const { lod } = g;
  const rows = (flat || g.hat ? [21, 14, 9] : [15, 10, 7])[lod]!;
  const sides = (flat || g.hat ? [56, 49, 26] : [56, 34, 19])[lod]!;
  const shoulder = (rows - (lod === 2 ? 1 : 2)) / rows;
  const brow = split ? 0.32 : flat ? 0.25 : id === "visor" ? 0.278 : 0.269;
  const direction = (u: number) => {
    const a = ((u === 1 ? 0 : u) - 0.5) * 2 * PI;
    return a - 0.093 * sin(a);
  };
  const curl = (t: number, u: number) => {
    const a = direction(u);
    return (
      0.58 * cos(a * 13 + 0.82 * sin(4 * a) + t * 2.1) +
      0.31 * cos(21 * a + sin(6 * a + 1 - t)) +
      0.14 * cos(35 * a + t * 4)
    );
  };
  const grain = (t: number, u: number) =>
    sin(t * 108 + 2 * cos(30 * PI * u)) * cos(84 * PI * u + sin(28 * t)) +
    0.55 * cos(226 * t + 72 * PI * u);
  g.surface(
    rows,
    sides,
    {
      openHem: true,
      repeat: flat ? 12 : close ? 9 : 5,
      reverse: !split,
      density: (t, u) => {
        const a = abs(direction(u));
        const temple = smoothstep(a, 0.64, 1.26);
        const front = 1 - 0.36 * smoothstep(t, shoulder - 0.04, 1);
        // Taper follows the local length from the crown to the ear and
        // nape. Flat keeps a short, dark nap below the high top.
        const line = t / shoulder + 0.016 * sin(a * 7) * sin(PI * t);
        const shade = flat
          ? 0.16 + 0.84 * (1 - smoothstep(line, 0.69, 1.117))
          : id === "snow"
            ? 0.57 + 0.43 * (1 - smoothstep(line, 0.679, 1.13))
            : 1 - (id === "cobalt" ? 0.15 : 0.26) * smoothstep(line, 0.81, 1.15);
        return lerp(front, shade, temple);
      },
      tint: (t, u, y) => {
        const roots = 1 - smoothstep(y, -0.11, 0.228);
        if (flat)
          return Math.max(
            0.08,
            0.991 +
              0.46 * grain(t, u) * smoothstep(y, 0.071, 0.363) -
              0.19 * bell((y - 0.189) / 0.189) -
              0.06 * roots,
          );
        if (id === "snow") return 0.746 + 0.085 * curl(t, u);
        // A small contact shadow under each turn prevents a bright patch
        // of the crown from peeking out between overlapping waves.
        const contact = 0.25 * bell((y - 0.382) / 0.16);
        return Math.max(
          0.13,
          0.855 + 0.112 * curl(t, u) - (id === "cobalt" ? 0.36 : 0.14) * roots - contact,
        );
      },
    },
    (t, u) => {
      const v = min(1, t / shoulder);
      const lip = max(0, (t - shoulder) / (1 - shoulder));
      const a = direction(u),
        side = abs(a);
      const forehead = 1 - smoothstep(side, flat ? 0.716 : 0.641, flat ? 1.037 : 1.185);
      const sideburn = bell((side - 1.211) / 0.142);
      const ear = bell((side - 1.588) / 0.212);
      const back = smoothstep(side, 1.553, 2.367);
      const nape = lerp(0.05 + 0.009 * ear - 0.065 * sideburn, split ? -0.23 : -0.211, back);
      const notch = point ? 0.047 : split ? 0.003 : flat ? 0.001 : 0.014;
      const hem =
        lerp(nape, brow - notch * bell(a / 0.185), forehead) -
        // Keep the blue sweep rooted when only a few segments remain.
        (id === "cobalt" && lod === 2 && !g.hat ? 0.162 * bell((a + 0.72) / 0.488) : 0) +
        (flat ? 0.0008 : 0.002) * sin(31 * a) +
        0.003 * sin(8 * a);
      const vtop = 0.113;
      const phi = 0.004 * (1 - v) + Math.acos((hem + 0.021 - vtop) / 0.445) * v;
      const r = sin(phi);
      const roll = sin(v * PI);
      const fade = close ? smoothstep(phi, 0.95, 1.48) : 0;
      const turn = split ? 1 - 0.55 * (1 - v) : 1 + 0.61 * (1 - v * v);
      const azimuth =
        lerp(a + (turn - 1) * sin(a), a, max(fade, lod === 2 ? smoothstep(phi, 1, 1.44) : 0)) +
        0.044 * roll * sin(3 * a);
      const trace = flat
        ? (0.005 * grain(t, u) + 0.021) * smoothstep(cos(phi), 0.22, 0.481)
        : ((split ? 0.011 : 0.014) * curl(t, u) + 0.003) * roll;
      const relief =
        trace * (1 - fade * 0.94) * r +
        0.025 * (1 - smoothstep(phi, 0.5, 1.1)) * (flat ? 0 : 1) +
        (lod === 2 ? 0.017 : lod ? 0.006 : 0);
      const round = flat ? 0.58 : 0.91;
      const radius = r ** round;
      const sideRadius =
        0.372 + relief - 0.03 * (1 - smoothstep(vtop + 0.445 * cos(phi), -0.15, 0.041));
      const height = flat ? 0.468 : 0.446;
      const top = cos(phi);
      let y = vtop + height * top;
      if (flat && phi < PI / 2) y += 0.066 * (1 - smoothstep(phi, 0.74, 1.12)) * sin(phi);
      y += relief * cos(phi) - 0.022 * sin((lip * PI) / 2);
      let rx = sideRadius * radius;
      let rz = (sideRadius - 0.018) * radius;
      const wrap = back * smoothstep(-y, -0.094, 0.16);
      const k = sqrt(max(0.09, 1 - ((y - 0.095) / 0.332) ** 2));
      rx = lerp(rx, 0.373 * k + 0.025, wrap);
      rz = lerp(rz, 0.345 * k + 0.021, wrap);
      // At long distance, low-poly chords cut inside the curve behind the ear.
      // Expand just the last ring of that arc before turning it into the neck.
      const rim =
        (lod === 2 ? 0.061 : lod ? 0.025 : 0.01) *
        bell((side - 2.24) / 0.56) *
        smoothstep(-y, -0.109, 0.082);
      rx += rim;
      rz += rim;
      const offset = split ? 0.087 * (1 - v) ** 2 : 0;
      const tuck = 1 - (lod === 2 ? 0.21 : 0.35) * wrap * lip ** 2;
      const massX = offset + rx * sin(azimuth) * tuck;
      const massZ = -0.014 - 0.041 * (1 - v) ** 2 + rz * cos(azimuth) * tuck;
      const smooth = smoothstep(side, 0.67, 1.41);
      const start = lerp(flat ? 0.84 : 0.7, flat ? 0.46 : close ? 0.51 : 0.55, smooth);
      const fit = smoothstep(v, start, 0.979) * (1 - 0.86 * wrap);
      // Pull only the close-cropped edge into the meridian of the actual
      // skull. Preserve volume above the part and the roll of the brim.
      const depth =
        (lod === 2 ? 0.031 : lod ? 0.014 : 0.008) + (0.009 + 0.004 * curl(t, u)) * (1 - v) + rim;
      const [x, , z] = scalpPoint(y, azimuth, depth - (0.011 + 0.008 * wrap) * lip * lip);
      return [lerp(massX, x, fit), y, lerp(massZ, z, fit)];
    },
  );
}

function scarlet(g: Groom) {
  const stroke = strokes(g, 0.12, true);
  // Flame at the centre, with the two small horns behind it.
  stroke(
    [0, 0.3, 0.98],
    146,
    [
      [0, 207, 248],
      [0, 329, 320],
      [-7, 452, 298],
      [-41, 547, 194],
      [-49, 646, 96],
      [4, 734, 32],
      [82, 773, -17],
    ],
    1.08,
  );
  if (g.lod !== 2)
    stroke([0, 0.77, -0.64], 124, [
      [0, 364, -159],
      [-24, 436, -269],
      [-31, 507, -239],
      [-25, 557, -175],
      [22, 605, -78],
      [43, 631, -57],
    ]);
  for (const s of [-1, 1]) {
    const wrap = (axis: Point, w: number, d: number, ...path: Point[]) =>
      stroke(
        [s * axis[0], axis[1], axis[2]],
        w,
        path.map(([x, y, z]): Point => [x * s, y, z]),
        d,
      );
    if (g.lod !== 2)
      wrap(
        [0.57, 0.4, 0.82],
        83,
        0.86,
        [55, 319, 169],
        [135, 411, 179],
        [176, 498, 128],
        [188, 555, 42],
        [155, 632, -67],
      );
    wrap(
      [0.82, 0.47, 0.14],
      141,
      1.07,
      [133, 317, 151],
      [234, 378, 75],
      [321, 327, 8],
      [415, 271, -58],
      [513, 285, -155],
      [582, 343, -233],
      [618, 442, -293],
    );
    wrap(
      [0.34, 0.31, 0.88],
      82,
      0.84,
      [29, 255, 282],
      [99, 302, 332],
      [168, 314, 308],
      [230, 257, 297],
      [292, 228, 231],
      [365, 201, 145],
      [434, 228, 51],
    );
    wrap(
      [0.93, 0.06, 0.3],
      94,
      1.01,
      [223, 263, 137],
      [299, 207, 167],
      [354, 131, 102],
      [426, 73, -53],
      [497, 91, -168],
      [553, 162, -254],
    );
    if (g.lod !== 2)
      wrap(
        [0.85, 0.25, -0.45],
        101,
        1,
        [83, 366, -128],
        [161, 441, -176],
        [249, 438, -193],
        [334, 389, -252],
        [400, 417, -323],
      );
    if (g.lod !== 2)
      wrap(
        [0.46, 0.21, -0.83],
        104,
        0.87,
        [40, 466, -211],
        [104, 378, -313],
        [210, 291, -307],
        [323, 248, -198],
        [385, 273, -114],
      );
    if (g.lod !== 2)
      wrap(
        [0.7, -0.15, -0.66],
        77,
        0.86,
        [140, 265, -242],
        [228, 176, -308],
        [289, 70, -211],
        [314, -7, -123],
        [306, -73, -65],
      );
    if (g.lod !== 2)
      wrap(
        [0.47, -0.2, -0.79],
        79,
        0.77,
        [80, 265, -266],
        [150, 137, -346],
        [193, 16, -290],
        [195, -79, -206],
        [156, -147, -150],
      );
  }
  stroke([0, -0.13, -1], 132, [
    [0, 488, -153],
    [0, 376, -316],
    [0, 248, -389],
    [0, 132, -392],
    [0, 69, -374],
    [0, 26, -342],
  ]);
}
function waves(g: Groom, snow: boolean) {
  const stroke = strokes(g, snow ? 0.14 : 0.116, true);
  const z = snow ? -29 : -8;
  const extension = snow ? 1 : 0.979;
  const back = snow ? 0.98 : 1;
  // The sweep descends diagonally to the left brow. Separate free corners
  // curl out over each ear, leaving a clear gap under the right part.
  stroke(
    [-0.21, 0.22, 0.95],
    112,
    [
      [122, 222, 180],
      [102, 318, 293],
      [58, 378, 341 + z],
      [-51, 325, 343 + z],
      [-156, 218, 303],
      [-248, snow ? 163 : 149, 251],
      [-348, snow ? 163 : 161, 194],
      [-423, snow ? 231 : 212, 128],
    ],
    0.99,
  );
  stroke(
    [-0.26, 0.41, 0.85],
    117,
    [
      [108, 265, 197],
      [111, 415, 284],
      [38, 474, 317 + z],
      [-87, 446, 342],
      [-213, 348, 265],
      [-294, snow ? 319 : 277, 187],
      [-380, snow ? 316 : 253, 122],
      [-413, snow ? 354 : 312, 45],
    ],
    1.02,
  );
  stroke(
    [-0.25, 0.81, 0.43],
    106,
    [
      [126, 336, 112],
      [99, 487, 158],
      [5, 529, 201],
      [-114, 503, 189],
      [-231, 458, 146],
      [-305, 439, 89],
      [-344, 486, 35],
    ],
    0.98,
  );
  if (g.lod !== 2)
    stroke([-0.66, 0.47, 0.38], 113, [
      [95, 423, 18],
      [-79, 516, 66],
      [-221, 455, 74],
      [-309, 338, 38],
      [-369, 309, -38],
      [-403, 321, -115],
    ]);
  if (g.lod !== 2)
    stroke([-0.91, 0.24, 0.3], 91, [
      [-119, 321, 174],
      [-263, 316, 206],
      [-321, 255, 144],
      [-349, 213, 62],
      [-383, 200, -20],
      [-418, 234, -95],
    ]);
  if (g.lod !== 2)
    stroke([-0.83, 0.43, 0.25], 78, [
      [-161, 221, 154],
      [-291, 184, 214],
      [-348, 146, 139],
      [-376, 137, 55],
      [-392, 161, -41],
    ]);
  if (g.lod !== 2)
    stroke([0.12, 0.89, 0.25], 90, [
      [74, 356, 126],
      [13, 494, 132],
      [-56, 546, 73],
      [-174, 524, 35],
      [-227, 509, -38],
      [-242, 541, -91],
    ]);
  if (g.lod !== 2) {
    if (snow)
      stroke([0, 0.37, 0.84], 42, [
        [82, 261, 253],
        [62, 326, 332],
        [26, 274, 398],
        [-6, 222, 397],
        [-52, 152, 368],
      ]);
    else {
      stroke([-0.56, 0.27, 0.89], 69, [
        [96, 272, 161],
        [86, 371, 283],
        [38, 417, 354],
        [-39, 351, 394],
        [-104, 266, 385],
        [-197, 183, 339],
        [-273, 173, 262],
      ]);
      stroke([0.48, 0.6, -0.71], 86, [
        [88, 383, -114],
        [42, 485, -149],
        [-92, 495, -211],
        [-203, 448, -230],
        [-308, 389, -174],
        [-368, 399, -97],
      ]);
    }
  }
  if (g.lod !== 2)
    stroke([0.77, 0.41, 0.55], 94, [
      [108, 231, 204],
      [183, 302, 266],
      [246, 271, 239],
      [293, 234, 176],
      [341, 204, 98],
      [394, 219, 38],
      [421, 242, -29],
    ]);
  stroke(
    [0.8, 0.45, 0.24],
    108,
    [
      [91, 311, 137],
      [172, 381, 242],
      [256, 361, 201],
      [317, 312, 134],
      [386, 294, -27],
      [427, 305, -122],
    ],
    0.99,
  );
  stroke(
    [0.64, 0.68, -0.34],
    119,
    [
      [104, 371, 86],
      [206, 458, 43],
      [286, 416, -64],
      [334, 348, -173],
      [365, 307, -211],
      [409, 342, -262],
    ],
    0.94,
  );
  for (const s of [-1, 1]) {
    const wide = s > 0 ? extension : back;
    stroke([0.61 * s, 0.26, -0.71], 110, [
      [92, 421, -21],
      [161 * s, 427, -153],
      [s * 269, 370, -187],
      [s * 331, 262, -158],
      [s * 339 * wide, 174, -147],
      [s * 344 * wide, 111, -91],
    ]);
    if (g.lod !== 2)
      stroke([0.45 * s, 0.32, -0.87], 111, [
        [111, 412, -21],
        [98 * s, 461, -151],
        [s * 216, 381, -242],
        [s * 267, 281, -237],
        [s * 278, 161, -235],
        [s * 211, 81, -255],
      ]);
    if (g.lod !== 2)
      stroke([s * 0.3, 0.35, -0.91], 114, [
        [114, 443, -28],
        [s * 52, 474, -179],
        [s * 89, 380, -331],
        [s * 161, 260, -353],
        [s * 142, 150, -334],
        [s * 75, 71, -352],
      ]);
  }
  if (g.lod !== 2)
    stroke([0, 0.17, -1], 99, [
      [123, 387, -122],
      [103, 374, -256],
      [20, 295, -365],
      [-12, 205, -372],
      [-4, 112, -373],
      [13, 12, -345],
    ]);
  if (snow) {
    stroke([0.2, 0.74, -0.36], 35, [
      [139, 384, -11],
      [145, 520, -33],
      [109, 619, -47],
      [62, 653, -37],
      [15, 672, -19],
    ]);
    if (g.lod !== 2)
      stroke([0.3, 0.79, -0.38], 29, [
        [132, 412, -10],
        [187, 537, -70],
        [235, 589, -136],
        [254, 593, -207],
      ]);
  }
}
const raised = new Set<string>([
  "crest",
  "quiff",
  "visor",
  "bat",
  "sun",
  "scarlet",
  "flat",
  "snow",
  "cobalt",
] satisfies Raised[]);

export function raisedCut(g: Groom, id: string): boolean {
  if (!raised.has(id)) return false;
  const cut = id as Raised;
  if (g.hat || cut === "scarlet" || cut === "snow" || cut === "cobalt" || cut === "flat")
    hairline(g, cut);
  if (!g.hat) {
    switch (cut) {
      case "scarlet":
        scarlet(g);
        break;
      case "flat":
        break;
      case "visor":
        // The uncovered visor is handled by partedRolls before this dispatch.
        break;
      case "snow":
      case "cobalt":
        waves(g, cut === "snow");
        break;
      default:
        brushedCrest(g, cut);
    }
  }
  return true;
}
