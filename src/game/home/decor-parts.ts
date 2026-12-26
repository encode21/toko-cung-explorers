import type { AssetPart } from "@/game/assets/parts";
import { bedParts } from "./bed-parts";
import { bathroomParts } from "./bath-parts";
import { applianceParts } from "./kitchen-appliances";
import { kitchenParts } from "./kitchen-parts";
import { electronicParts } from "./electronic-parts";
import { tableParts } from "./table-parts";
import { storageParts } from "./storage-parts";
import { lampParts } from "./lamp-parts";
import { rugParts } from "./rug-parts";
import { part } from "./decor-part";
import { seatingParts } from "./seating-parts";

const sides = [-1, 1];
const front = { rx: Math.PI / 2 };
const oak = "#c69a6e";
const deepOak = "#997052";
const ivory = "#f7eddd";
const ink = "#2d3d47";
const seaGlass = "#79a9a0";
const saffron = "#dca95a";
const walnut = "#814c37";
const brass = "#e4ac60";

function feet(width: number, depth: number, height: number, color: string) {
  return sides.flatMap((x) =>
    sides.map((z) =>
      part([(x * width) / 2, height / 2, (z * depth) / 2], [0.095, height, 0.095], color),
    ),
  );
}

// The original bedside and coffee tables now move as complete sets.
const nightstand = [
  ...feet(0.51, 0.44, 0.11, deepOak),
  part([0, 0.3, -0.018], [0.63, 0.39, 0.56], oak),
  part([0, 0.33, 0.268], [0.55, 0.24, 0.032], ivory),
  part([0, 0.35, 0.286], [0.15, 0.026, 0.028], deepOak),
  part([-0.063, 0.53, -0.03], [0.26, 0.055, 0.26], ink, "metal", "cylinder"),
  part([-0.063, 0.75, -0.03], [0.045, 0.41, 0.045], deepOak, "metal", "cylinder"),
  part([-0.063, 0.98, -0.03], [0.34, 0.27, 0.34], saffron, "fabric", "dome"),
];

export const coffeeTable = [
  ...feet(0.62, 0.32, 0.3, deepOak),
  part([0, 0.315, 0], [0.92, 0.075, 0.47], oak, "wood", "coach"),
];
const coffee = [
  ...coffeeTable,
  part([-0.19, 0.36, 0.06], [0.25, 0.025, 0.17], seaGlass, "wood", "bevel", { ry: 0.13 }),
  part([0.2, 0.37, -0.028], [0.18, 0.036, 0.18], ivory, "plastic", "cylinder"),
  part([0.2, 0.415, -0.028], [0.079, 0.08, 0.079], saffron, "plastic", "cylinder"),
];

function seating(double: boolean) {
  const width = double ? 2 : 1;
  const frame = double ? "#46766d" : "#a44830";
  const fabric = double ? "#74a99b" : "#dc7046";
  const cushion = double ? 0.83 : 0.67;
  const pillowX = double ? -0.56 : 0;
  const pillowAngle = double ? 0.14 : 0;
  return [
    ...feet(width - 0.27, 0.63, 0.17, walnut),
    part([0, 0.18, 0], [width - 0.09, 0.07, 0.84], deepOak),
    part([0, 0.26, 0], [width - 0.02, 0.12, 0.9], frame, "fabric", "coach"),
    part([0, 0.59, -0.36], [width - 0.04, 0.65, 0.17], frame, "fabric", "coach", { rx: -0.08 }),
    ...sides.map((x) =>
      part([x * (width / 2 - 0.08), 0.445, 0], [0.16, 0.41, 0.89], fabric, "fabric", "coach"),
    ),
    ...(double ? [-0.42, 0.42] : [0]).flatMap((x) => [
      part([x, 0.392, 0.084], [cushion, 0.17, 0.765], fabric, "fabric", "coach"),
      part([x, 0.687, -0.24], [cushion, double ? 0.49 : 0.59, 0.2], fabric, "fabric", "coach", {
        rx: -0.18,
      }),
      ...sides.map((dx) =>
        part([x + dx * 0.16, 0.737, -0.148], [0.032, 0.032, 0.024], frame, "fabric", "sphere"),
      ),
    ]),
    part([pillowX, 0.615, -0.028], [0.435, 0.315, 0.163], ivory, "fabric", "coach", {
      rx: -0.21,
      rz: pillowAngle,
    }),
    ...sides.map((x) =>
      part(
        [pillowX + x * 0.124, 0.632 + x * pillowAngle * 0.124, 0.052],
        [0.036, 0.29, 0.01],
        saffron,
        "fabric",
        "box",
        { rx: -0.21, rz: pillowAngle },
      ),
    ),
    ...(double
      ? [
          part([0.588, 0.642, -0.022], [0.406, 0.39, 0.2], "#e8a348", "fabric", "sphere"),
          part([0.588, 0.642, 0.074], [0.058, 0.058, 0.019], "#b96832", "fabric", "sphere"),
        ]
      : []),
  ];
}

const table = [
  ...sides.flatMap((x) =>
    sides.flatMap((z) => [
      part([x * 0.447, 0.385, z * 0.28], [0.074, 0.71, 0.074], walnut, "wood", "bevel", {
        rz: x * 0.12,
        rx: -z * 0.09,
      }),
      part([x * 0.49, 0.02, z * 0.312], [0.075, 0.04, 0.075], brass, "metal"),
    ]),
  ),
  ...sides.flatMap((side) => [
    part([0, 0.666, side * 0.246], [0.816, 0.11, 0.044], deepOak),
    part([side * 0.405, 0.666, 0], [0.044, 0.11, 0.48], deepOak),
  ]),
  part([0, 0.73, 0], [1.135, 0.043, 0.787], deepOak),
  ...[-2, -1, 0, 1, 2].map((i) =>
    part([0, 0.758, i * 0.16], [1.15, 0.044, 0.158], i % 2 ? "#d39e63" : "#e2b477"),
  ),
];

function books(x: number, y: number, colors: string[]) {
  return colors.flatMap((color, i) => {
    const h = [0.276, 0.319, 0.303, 0.246, 0.299][i % 5]!;
    return [
      part([x + i * 0.084, y + h / 2, 0.016], [0.08, h, 0.247], color, "cardboard", "box"),
      part([x + i * 0.084, y + h - 0.06, 0.141], [0.067, 0.023, 0.006], ivory, "cardboard", "box"),
    ];
  });
}

const bookcase = [
  ...feet(1.03, 0.298, 0.144, walnut),
  part([0, 1, -0.206], [1.217, 1.77, 0.032], walnut, "wood", "box"),
  ...sides.flatMap((side) => [
    part([side * 0.594, 1, 0], [0.062, 1.8, 0.45], deepOak),
    part([side * 0.28, 0.378, 0.153], [0.551, 0.396, 0.085], "#327874"),
    part([side * 0.061, 0.505, 0.208], [0.038, 0.033, 0.038], brass, "metal", "cylinder", front),
  ]),
  ...[0.143, 0.612, 1.03, 1.448, 1.866].map((y) => part([0, y, 0], [1.163, 0.068, 0.444], oak)),
  ...books(-0.48, 0.646, [saffron, "#d97251", ink, seaGlass, "#b4c591", "#a25942", saffron]),
  ...books(0.013, 1.064, ["#bc5639", "#5ca59c", saffron, "#e98864", "#b34831", ink]),
  ...books(-0.486, 1.482, [ink, "#3d7e72", "#ca784d", saffron]),
  ...[ink, ivory, "#cc7348"].map((color, i) =>
    part([0.335, 0.68 + i * 0.066, 0.016], [0.34, 0.064, 0.24], color, "cardboard", "box", {
      ry: i * 0.075,
    }),
  ),
  part([-0.277, 1.177, 0], [0.285, 0.25, 0.285], ivory, "paint", "sphere"),
  part([-0.277, 1.316, 0], [0.128, 0.089, 0.128], ivory, "paint", "cylinder"),
  part([0.267, 1.587, 0], [0.268, 0.223, 0.268], "#4dada4", "paint", "sphere"),
  part([0.267, 1.72, 0], [0.102, 0.14, 0.102], "#4dada4", "paint", "cylinder"),
];

// Branch is measured along local +Y. Rotate its axis out from the stem,
// then sweep it around the pot. Stalk and leaf meet at the same joint.
function branch(
  azimuth: number,
  height: number,
  tilt: number,
  length: number,
  color: string,
  dried = false,
) {
  const base = dried ? 0.453 : 0.36;
  const lean = dried ? tilt * 0.64 : 0.14;
  const dx = Math.cos(azimuth),
    dz = -Math.sin(azimuth);
  const radius = (height - base) * Math.tan(lean);
  const stemWidth = dried ? 0.009 : 0.015;
  const reach = radius + (Math.sin(tilt) * length) / 2;
  return [
    part(
      [(dx * radius) / 2, (base + height) / 2, (dz * radius) / 2],
      [stemWidth, (height - base) / Math.cos(lean), stemWidth],
      dried ? "#b57542" : "#316744",
      "wood",
      "cylinder",
      { ry: azimuth, rz: -lean },
    ),
    part(
      [dx * reach, height + (Math.cos(tilt) * length) / 2 - 0.012, dz * reach],
      dried ? [0.068, length, 0.063] : [0.048, length, 0.19],
      color,
      "fabric",
      "sphere",
      { ry: azimuth, rz: -tilt },
    ),
  ];
}

const palm = [
  part([0, 0.042, 0], [0.32, 0.084, 0.32], deepOak, "wood", "cylinder"),
  part([0, 0.222, 0], [0.41, 0.31, 0.41], "#fff0db", "terrazzo", "cylinder"),
  part([0, 0.123, 0], [0.416, 0.042, 0.416], "#cc7047", "terrazzo", "cylinder"),
  part([0, 0.359, 0], [0.445, 0.061, 0.445], "#e6d4bd", "terrazzo", "cylinder"),
  part([0, 0.39, 0], [0.375, 0.018, 0.375], "#513b2e", "wood", "cylinder"),
  ...Array.from({ length: 12 }, (_, i) => {
    const crown = Math.floor(i / 4);
    return branch(
      i * 2.4,
      0.58 + crown * 0.185 + (i % 4) * 0.019,
      [1.03, 0.616, 0.202][crown]!,
      [0.408, 0.493, 0.5][crown]!,
      ["#318666", "#427c4c", "#77a747", "#236249", "#56924c"][i % 5]!,
    );
  }).flat(),
];

const vase = [
  part([0, 0.036, 0], [0.238, 0.072, 0.238], ink, "paint", "cylinder"),
  part([0, 0.21, 0], [0.382, 0.396, 0.382], "#3b74a0", "paint", "sphere"),
  part([0, 0.207, 0], [0.386, 0.063, 0.386], "#ffe4ac", "paint", "cylinder"),
  part([0, 0.423, 0], [0.168, 0.12, 0.168], "#305983", "paint", "cylinder"),
  part([0, 0.484, 0], [0.19, 0.028, 0.19], brass, "metal", "cylinder"),
  part([0, 0.497, 0], [0.14, 0.008, 0.14], ink, "paint", "cylinder"),
  ...Array.from({ length: 9 }, (_, i) =>
    branch(
      i * 2.4,
      0.62 + (i % 3) * 0.065 + 0.006 * i,
      0.686 - 0.073 * i,
      0.255,
      ["#fae4c4", "#b8693d", "#e4b374", "#f7cb8c"][i % 4]!,
      true,
    ),
  ).flat(),
];

const lamp = [
  part([0, 0.034, 0], [0.394, 0.068, 0.394], ink, "metal", "cylinder"),
  part([0, 0.066, 0], [0.322, 0.045, 0.322], brass, "metal", "cylinder"),
  part([0, 0.773, 0], [0.038, 1.413, 0.038], "#ce8a3e", "metal", "cylinder"),
  part([0, 0.206, 0], [0.073, 0.272, 0.073], ink, "metal", "cylinder"),
  part([0, 1.327, 0], [0.092, 0.118, 0.092], brass, "metal", "cylinder"),
  part([0, 1.377, 0], [0.276, 0.257, 0.276], "#ffefae", "paint", "sphere"),
  part([0, 1.383, 0], [0.6, 0.553, 0.6], "#f8a02b", "paint", "dome"),
  part([0, 1.385, 0], [0.6, 0.026, 0.6], "#ffe393", "metal", "cylinder"),
  part([0, 1.668, 0], [0.075, 0.048, 0.075], brass, "metal", "cylinder"),
  part([0.18, 1.242, 0], [0.011, 0.288, 0.011], brass, "metal", "cylinder"),
  part([0.18, 1.094, 0], [0.05, 0.064, 0.05], walnut, "wood", "sphere"),
];

function speaker(x: number) {
  return [
    part([x, 0.522, 0.219], [0.367, 0.474, 0.04], ink, "plastic"),
    ...[0.69, 0.461].flatMap((y, i) => {
      const size = i ? 0.278 : 0.113;
      return [
        part([x, y, 0.242], [size, 0.022, size], brass, "metal", "cylinder", front),
        part(
          [x, y, 0.253],
          [size * 0.91, 0.019, size * 0.91],
          "#1f2429",
          "rubber",
          "cylinder",
          front,
        ),
        part([x, y, 0.259], [size * 0.51, size * 0.51, 0.031], "#46535a", "plastic", "sphere"),
      ];
    }),
  ];
}

const stereo = [
  ...feet(1.145, 0.362, 0.24, walnut),
  part([0, 0.515, 0], [1.4, 0.595, 0.475], "#ae613e"),
  part([0, 0.52, 0.229], [1.297, 0.495, 0.025], walnut),
  ...speaker(-0.46),
  ...speaker(0.46),
  part([0, 0.53, 0.238], [0.487, 0.4, 0.031], ivory, "metal"),
  part([0, 0.623, 0.256], [0.405, 0.118, 0.011], ink, "plastic", "box"),
  part([0, 0.619, 0.263], [0.362, 0.011, 0.01], saffron, "paint", "box"),
  part([0.053, 0.62, 0.264], [0.01, 0.093, 0.011], "#ec5937", "paint", "box"),
  ...sides.map((x) =>
    part([x * 0.135, 0.442, 0.254], [0.118, 0.04, 0.118], brass, "metal", "cylinder", front),
  ),
  part([0, 0.843, 0], [0.702, 0.072, 0.452], walnut),
  part([-0.065, 0.885, 0], [0.401, 0.021, 0.401], ink, "rubber", "cylinder"),
  part([-0.065, 0.896, 0], [0.147, 0.007, 0.147], "#ec6240", "paint", "cylinder"),
  part([0.242, 0.905, -0.121], [0.069, 0.052, 0.069], brass, "metal", "cylinder"),
  part([0.168, 0.934, -0.013], [0.022, 0.022, 0.26], ivory, "metal", "box", { ry: -0.585 }),
  part([0.09, 0.921, 0.105], [0.046, 0.048, 0.038], brass, "metal", "box"),
];

const fridge = [
  part([0, 0.054, -0.032], [0.73, 0.108, 0.597], ink, "metal"),
  part([0, 0.958, -0.095], [0.85, 1.774, 0.61], "#438e80", "paint"),
  part([0, 0.956, 0.21], [0.819, 1.719, 0.095], ink, "rubber"),
  part([0, 0.653, 0.273], [0.846, 1.154, 0.161], "#6bcebc", "paint"),
  part([0, 1.549, 0.273], [0.846, 0.602, 0.161], "#7ddaca", "paint"),
  ...[1.084, 1.364].flatMap((y) => [
    ...[-0.313, -0.1].map((x) => part([x, y, 0.369], [0.053, 0.064, 0.05], deepOak, "metal")),
    part([-0.205, y, 0.379], [0.29, 0.056, 0.042], "#f8d698", "metal", "coach"),
  ]),
  part([0.217, 1.707, 0.355], [0.212, 0.08, 0.021], ivory, "metal", "coach"),
  part([0.217, 1.706, 0.366], [0.149, 0.021, 0.013], "#3c8e82", "paint", "box"),
  part([0.14, 0.815, 0.36], [0.215, 0.261, 0.011], "#fff0bc", "cardboard", "box", { rz: -0.17 }),
  ...[0, 1, 2].map((i) =>
    part([0.126, 0.838 - i * 0.042, 0.368], [0.116, 0.009, 0.006], "#bd7b57", "cardboard", "box", {
      rz: -0.17,
    }),
  ),
  part([0.155, 0.934, 0.378], [0.068, 0.068, 0.04], "#e04b32", "plastic", "sphere"),
];

export const fanBlades = Array.from({ length: 5 }, (_, i) => {
  const a = (i * 2 * Math.PI) / 5;
  return part(
    [-0.156 * Math.sin(a), 0.156 * Math.cos(a), 0],
    [0.131, 0.211, 0.035],
    "#3b9fa7",
    "plastic",
    "sphere",
    { rz: a - 0.35 },
  );
});

const fan = [
  part([0, 0.038, 0], [0.46, 0.076, 0.46], "#487d82", "metal", "cylinder"),
  part([0, 0.084, 0], [0.32, 0.06, 0.32], ivory, "plastic", "cylinder"),
  part([0, 0.277, 0], [0.08, 0.37, 0.08], "#477981", "metal", "cylinder"),
  part([0, 0.637, 0], [0.044, 0.438, 0.044], brass, "metal", "cylinder"),
  part([0, 0.955, 0], [0.146, 0.292, 0.141], "#487d82", "metal", "coach"),
  part([0, 1, 0], [0.235, 0.31, 0.235], ivory, "plastic", "cylinder", front),
  ...[0.069, 0.161].map((z) => part([0, 1, z], [0.596, 0.596, 0.596], ink, "metal", "rim")),
  part([0, 1, 0.181], [0.381, 0.381, 0.381], ink, "metal", "rim"),
  ...Array.from({ length: 10 }, (_, i) =>
    part([0, 1, 0.181], [0.009, 0.571, 0.009], ink, "metal", "box", { rz: (i * Math.PI) / 10 }),
  ),
  part([0, 1, 0.174], [0.132, 0.071, 0.132], brass, "metal", "cylinder", front),
  part([0, 1, 0.209], [0.096, 0.018, 0.096], ivory, "plastic", "cylinder", front),
];

const sideways = { rz: Math.PI / 2 };
const towel = [
  ...sides.flatMap((side) => [
    part([side * 0.442, 0.371, -0.122], [0.1, 0.036, 0.1], brass, "metal", "cylinder", front),
    part([side * 0.442, 0.371, -0.008], [0.042, 0.2, 0.042], brass, "metal", "cylinder", front),
    part([side * 0.442, 0.403, 0.09], [0.056, 0.104, 0.056], brass, "metal", "cylinder"),
  ]),
  part([0, 0.371, 0.09], [0.04, 0.92, 0.04], brass, "metal", "cylinder", sideways),
  part([0, 0.452, 0], [1, 0.05, 0.28], oak),
  ...sides.flatMap((side) => {
    const x = side * 0.192;
    const cloth = side > 0 ? "#ffb466" : "#47bab0";
    const length = side > 0 ? 0.31 : 0.37;
    return [
      // A folded towel on the bar, with a rounded fold and two woven borders.
      part([x, 0.37 - length / 2, 0.09], [0.335, length, 0.076], cloth, "fabric"),
      part([x, 0.37, 0.09], [0.08, 0.335, 0.08], cloth, "fabric", "cylinder", sideways),
      ...[0.052, 0.081].map((h) =>
        part([x, 0.37 - length + h, 0.129], [0.33, 0.016, 0.005], ivory, "fabric", "box"),
      ),
    ];
  }),
  ...[-1, 0, 1].flatMap((i) => [
    part([i * 0.209, 0.558, -0.006], [0.163, 0.238, 0.163], ivory, "fabric", "cylinder", front),
    part([i * 0.209, 0.558, 0.115], [0.111, 0.01, 0.111], "#d3bea3", "fabric", "cylinder", front),
    part([i * 0.209, 0.558, 0.119], [0.079, 0.014, 0.079], ivory, "fabric", "cylinder", front),
  ]),
];

const porcelain = "#fffaff";
const sink = [
  part([0, 0.141, -0.035], [0.788, 0.282, 0.45], "#357a78", "paint"),
  ...sides.flatMap((side) => [
    part([side * 0.191, 0.142, 0.195], [0.374, 0.252, 0.05], "#76cfc0", "paint"),
    part([side * 0.058, 0.183, 0.221], [0.041, 0.038, 0.041], brass, "metal", "cylinder", front),
    part([side * 0.058, 0.183, 0.242], [0.058, 0.022, 0.058], brass, "metal", "cylinder", front),
  ]),
  // Recessed ceramic basin, rim, drain and mixer.
  part([0, 0.294, 0], [0.856, 0.064, 0.514], "#cadde0", "paint"),
  part([0, 0.365, -0.184], [0.86, 0.134, 0.152], porcelain, "paint"),
  part([0, 0.365, 0.219], [0.86, 0.134, 0.082], porcelain, "paint"),
  ...sides.map((side) =>
    part([side * 0.38, 0.365, 0.035], [0.1, 0.134, 0.318], porcelain, "paint"),
  ),
  part([0, 0.327, 0.006], [0.082, 0.01, 0.082], "#789099", "metal", "cylinder"),
  part([0, 0.331, 0.006], [0.052, 0.01, 0.052], ink, "metal", "cylinder"),
  part([0, 0.517, -0.185], [0.074, 0.182, 0.074], ink, "metal", "cylinder"),
  part([0, 0.588, -0.103], [0.054, 0.044, 0.206], ink, "metal"),
  part([0, 0.56, -0.027], [0.048, 0.061, 0.048], brass, "metal", "cylinder"),
  part([0, 0.625, -0.138], [0.069, 0.03, 0.152], brass, "metal"),
  part([0.292, 0.496, -0.18], [0.1, 0.13, 0.1], "#eea345", "paint", "coach"),
  part([0.292, 0.558, -0.18], [0.041, 0.062, 0.041], ink, "plastic", "cylinder"),
  part([0.268, 0.588, -0.18], [0.089, 0.021, 0.038], ink, "plastic"),
];

// A miniature layered sunset seascape. The mat and frame hide the canvas edges.
const painting = [
  part([0, 0.43, -0.023], [1.22, 0.84, 0.034], walnut, "wood", "box"),
  part([0, 0.43, -0.003], [1.14, 0.76, 0.014], ivory, "fabric", "box"),
  ...sides.flatMap((side) => [
    part([side * 0.59, 0.43, 0], [0.06, 0.86, 0.08], walnut),
    part([0, 0.43 + side * 0.4, 0], [1.134, 0.06, 0.08], walnut),
    part([side * 0.554, 0.43, 0.019], [0.014, 0.737, 0.019], brass, "wood", "box"),
    part([0, 0.43 + side * 0.364, 0.019], [1.116, 0.014, 0.019], brass, "wood", "box"),
  ]),
  part([0, 0.43, 0.006], [1, 0.608, 0.005], "#f59375", "fabric", "box"),
  part([0, 0.45, 0.009], [1, 0.156, 0.004], "#ffb178", "fabric", "box"),
  part([0.144, 0.485, 0.013], [0.275, 0.004, 0.275], "#ffe59c", "fabric", "cylinder", front),
  part([-0.238, 0.338, 0.017], [0.52, 0.285, 0.005], "#638885", "fabric", "sphere"),
  part([-0.336, 0.395, 0.02], [0.328, 0.145, 0.005], "#2f6465", "fabric", "sphere"),
  part([0.374, 0.369, 0.02], [0.248, 0.174, 0.005], "#2f6465", "fabric", "sphere"),
  part([0, 0.26, 0.024], [1, 0.268, 0.005], "#388598", "fabric", "box"),
  ...[0.238, 0.12, 0.193, 0.08].map((width, i) =>
    part([0.144, 0.377 - i * 0.042, 0.029], [width, 0.022, 0.004], "#ffcf85", "fabric", "box"),
  ),
  ...sides.map((side) =>
    part([-0.195 + side * 0.034, 0.583, 0.014], [0.083, 0.017, 0.004], ink, "fabric", "box", {
      rz: side * 0.45,
    }),
  ),
];

export const decorParts: Readonly<Record<string, AssetPart[]>> = {
  ...bedParts,
  ...seatingParts,
  ...tableParts,
  ...kitchenParts,
  ...applianceParts,
  ...bathroomParts,
  ...electronicParts,
  ...rugParts,
  ...lampParts,
  ...storageParts,
  pantry: [
    part([0, 0.06, 0], [1.34, 0.12, 0.58], deepOak),
    part([0, 0.47, -0.03], [1.45, 0.76, 0.59], "#48695e"),
    part([0, 0.87, 0], [1.49, 0.1, 0.69], ivory, "terrazzo"),
    ...sides.flatMap((x) => [
      part([x * 0.36, 0.47, 0.27], [0.695, 0.7, 0.06], seaGlass),
      part([x * 0.36, 0.47, 0.307], [0.58, 0.59, 0.02], "#67938a"),
      part([x * 0.09, 0.65, 0.328], [0.03, 0.17, 0.036], brass, "metal"),
    ]),
  ],
  lounge: seating(false),
  bench: seating(true),
  table,
  bookcase,
  palm,
  vase,
  lamp,
  stereo,
  fridge,
  fan,
  coffee,
  nightstand,
  towel,
  sink,
  painting,
};
