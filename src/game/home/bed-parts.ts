import type { AssetPart, Shape } from "@/game/assets/parts";
import { part } from "./decor-part";
import { homeItem } from "./design";

const ivory = "#fff6df",
  white = "#fffcf6",
  charcoal = "#242633",
  steel = "#8596a1",
  gold = "#ebb353",
  honey = "#cd864a",
  walnut = "#844530",
  navy = "#214477",
  blue = "#368ddd",
  aqua = "#68dcd9",
  pink = "#ff9eb7",
  rose = "#de5285",
  coral = "#e34335",
  teal = "#14615f";
const sides = [-1, 1],
  flat = { rx: Math.PI / 2 },
  across = { rz: Math.PI / 2 };
type Rotation = Parameters<typeof part>[5];
type Point = AssetPart["p"];
const repeat = (n: number, fn: (i: number) => AssetPart) =>
  Array.from({ length: n }, (_, i) => fn(i));
function block(
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  c: string,
  shape: Shape = "box",
  rotation?: Rotation,
) {
  return part([x, y, z], [w, h, d], c, shape === "coach" ? "fabric" : "wood", shape, rotation);
}
function oval(
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  c: string,
  rotation?: Rotation,
) {
  return block(x, y, z, w, h, d, c, "sphere", rotation);
}
function pole([x, y, z]: Point, [a, b, c]: Point, r: number, color: string) {
  const length = Math.hypot(a - x, b - y, c - z);
  return block((x + a) / 2, (y + b) / 2, (z + c) / 2, r, length, r, color, "cylinder", {
    rx: Math.atan2(c - z, b - y),
    rz: -Math.asin((a - x) / length),
  });
}
function legs(w: number, d: number, h: number, c: string) {
  return sides.flatMap((x) =>
    sides.map((z) =>
      block(x * (w / 2 - 0.095), h / 2, z * (d / 2 - 0.1), 0.094, h, 0.094, c, "cylinder"),
    ),
  );
}
// Mattress top comes from the catalogue, so pose and bedding always share a height.
function bedding(w: number, y: number, cover: string, pillow = white, sheet = ivory) {
  return [
    block(0, y - 0.16, 0, w, 0.22, 2.02, sheet, "coach"),
    block(0, y - 0.07, 0.27, w + 0.024, 0.14, 1.56, cover, "coach"),
    block(0, y + 0.008, -0.41, w - 0.01, 0.045, 0.16, sheet, "bevel"),
    ...repeat(w > 1.3 ? 2 : 1, (i) =>
      block(
        w > 1.3 ? (i - 0.5) * w * 0.46 : 0,
        y + 0.01,
        -0.736,
        w * (w > 1.3 ? 0.41 : 0.72),
        0.16,
        0.4,
        pillow,
        "coach",
        { rx: 0.12 },
      ),
    ),
  ];
}
function flutes(w: number, c: string, high: number) {
  return repeat(7, (i) => {
    const h = high - 0.47 - 0.039 * (i - 3) ** 2;
    return block(((i - 3) * w) / 7, 0.47 + h / 2, -1.035, w / 7 + 0.014, h, 0.195, c, "coach");
  });
}
function bars(w: number, z: number, base: number, high: number, c: string, n = 6) {
  return [
    ...sides.map((x) => block(x * (w / 2 - 0.04), high / 2, z, 0.07, high, 0.07, c, "cylinder")),
    ...repeat(n, (i) =>
      block(
        (i / (n - 1) - 0.5) * (w - 0.34),
        (base + high) / 2,
        z,
        0.034,
        high - base,
        0.034,
        c,
        "cylinder",
      ),
    ),
    block(0, high, z, 0.064, w, 0.065, c, "cylinder", across),
  ];
}
function canopy(w: number, c: string, bamboo: boolean) {
  const parts: AssetPart[] = [];
  for (const side of sides) {
    parts.push(
      block(0, 2.16, side * 1.06, w, 0.075, 0.075, c),
      block(side * (w / 2 - 0.05), 2.16, 0, 0.075, 0.075, 2.12, c),
    );
    for (const end of sides) {
      const x = side * (w / 2 - 0.05),
        z = end * 1.06;
      parts.push(
        block(x, 1.11, z, 0.076, 2.22, 0.076, c, "cylinder"),
        oval(x, 2.24, z, 0.11, 0.12, 0.11, gold),
      );
      if (bamboo) parts.push(block(x, 2.04, z, 0.095, 0.13, 0.095, ivory, "cylinder"));
    }
    if (bamboo) {
      if (side === 1)
        for (const s of sides)
          parts.push(
            block(0.09 * s, 2.005, 1.058, 0.23, 0.37, 0.7, ivory, "rim", { rz: -s * 0.53 }),
          );
    } else {
      parts.push(
        block(side * (w / 2 - 0.05), 2.02, -side * 0.535, 0.072, 0.18, 1.1, white, "bevel", {
          rx: side * 0.22,
        }),
        block(side * (w / 2 - 0.05), 2.02, side * 0.535, 0.072, 0.18, 1.1, white, "bevel", {
          rx: -side * 0.22,
        }),
        block(side * w * 0.23, 2.03, 1.06, w * 0.48, 0.17, 0.075, white, "bevel", {
          rz: side * 0.22,
        }),
      );
    }
  }
  return parts;
}

function framed(
  key: string,
  w: number,
  c: string,
  cover: string,
  pillow: string,
  details: AssetPart[],
  foot = c,
  sheet = ivory,
) {
  const y = homeItem("ranjang" + key)!.sleepHeight!;
  return [
    ...legs(w, 2.05, y - 0.28, foot),
    block(0, y - 0.29, 0, w, 0.14, 2.07, c, "bevel"),
    ...bedding(w - 0.08, y, cover, pillow, sheet),
    ...details,
  ];
}
const head = (w: number, h: number, c: string) =>
  block(0, h / 2 + 0.19, -1.045, w, h - 0.38, 0.14, c, "bevel");
const runner = (w: number, z: number, c: string, y: number) =>
  block(0, y + 0.012, z, w, 0.038, 0.42, c, "bevel");
const rails = (w: number, c: string) => [
  ...bars(w, -1.062, 0.4, 0.995, c),
  ...bars(w, 1.062, 0.39, 0.78, c),
];
const classic = {
  ranjangpasien: framed("pasien", 1.1, steel, ivory, aqua, [
    ...rails(1.1, steel),
    ...sides.map((s) => block(0, s < 0 ? 0.99 : 0.78, s * 1.062, 1.08, 0.36, 0.65, steel, "arch")),
  ]),
  ranjangklinik: [
    ...legs(1, 1.97, 0.55, white),
    block(0, 0.6, 0, 1.02, 0.24, 2.06, "#46c8c8", "coach"),
    block(0, 0.78, -0.75, 0.62, 0.13, 0.36, white, "coach"),
  ],
  ranjanglavender: framed(
    "lavender",
    1.8,
    honey,
    "#cca8ed",
    "#ac83cf",
    [
      head(1.8, 1, honey),
      ...repeat(5, (i) => block((i - 2) * 0.345, 0.546, 0.27, 0.158, 0.016, 1.49, "#e2c9f7")),
      ...repeat(5, (i) => block(0, 0.555, -0.27 + i * 0.284, 1.67, 0.012, 0.13, "#eddbff")),
      ...repeat(25, (i) =>
        block(
          ((i % 5) - 2) * 0.345,
          0.563,
          -0.27 + Math.floor(i / 5) * 0.284,
          0.158,
          0.008,
          0.13,
          white,
        ),
      ),
    ],
    honey,
    pink,
  ),
  ranjanglangit: framed("langit", 1.89, charcoal, "#142544", white, [
    ...canopy(1.89, charcoal, false),
    ...bars(1.76, -1.055, 0.48, 1.04, charcoal),
    ...sides.map((s) => oval(s * 0.37, 0.72, -0.61, 0.42, 0.29, 0.24, navy)),
  ]),
  ranjangromantis: framed(
    "romantis",
    1.96,
    pink,
    white,
    "#ffd4db",
    [
      ...flutes(2.02, pink, 1.47),
      runner(1.91, 0.72, "#ffe1e5", 0.6),
      ...sides.map((s) => oval(0.29 * s, 0.695, -0.56, 0.38, 0.26, 0.22, rose)),
    ],
    gold,
  ),
  ranjangeskrim: framed("eskrim", 1.8, pink, ivory, aqua, [
    block(0, 0.17, 0, 1.83, 0.34, 2.19, pink, "coach"),
    oval(0.35, 0.53, -0.62, 0.61, 0.21, 0.32, pink),
    ...repeat(27, (i) =>
      block(
        (((i * 17) % 27) - 13) * 0.056,
        0.463,
        -0.29 + (i % 9) * 0.145,
        0.096,
        0.022,
        0.033,
        [rose, aqua, gold, blue, walnut][i % 5]!,
        "box",
        { ry: i * 1.71 },
      ),
    ),
  ]),
  ranjangvelvet: framed(
    "velvet",
    1.98,
    teal,
    "#c0e5ec",
    white,
    [
      ...flutes(2, teal, 1.57),
      runner(1.93, 0.59, teal, 0.61),
      block(0, 0.29, 0, 2, 0.038, 2.1, gold),
    ],
    gold,
  ),
  ranjangtrendi: framed(
    "trendi",
    1.22,
    ivory,
    white,
    "#ef887d",
    [
      head(1.22, 0.87, steel),
      block(0, 0.85, -1.04, 1.22, 0.83, 0.15, "#d3cfd0", "dome"),
      runner(1.23, 0.27, pink, 0.6),
      ...sides.map((s) => block(s * 0.607, 0.46, 0.27, 0.038, 0.31, 0.42, pink)),
      ...repeat(5, (i) => oval((i - 2) * 0.19, 1.04, -0.986, 0.05, 0.05, 0.05, gold)),
    ],
    gold,
  ),
  ranjangmodern: framed("modern", 1.91, "#d8d6d3", white, steel, [
    head(1.9, 1.26, "#bbbfc7"),
    runner(1.87, 0.53, "#444858", 0.57),
    ...repeat(5, (i) =>
      block((i - 2) * 0.31, 0.922, -0.97, 0.028, 0.697, 0.019, white, "box", { rz: -0.43 }),
    ),
  ]),
  ranjangsimpel: framed("simpel", 1.09, charcoal, ivory, "#cfaa82", [
    ...rails(1.09, charcoal),
    block(0, 0.99, -1.063, 1.07, 0.32, 0.62, charcoal, "arch"),
  ]),
  ranjangkayu: framed("kayu", 1.18, "#312927", white, charcoal, [
    ...bars(1.17, -1.055, 0.42, 1.05, charcoal),
    block(0, 0.525, 1.054, 1.18, 0.5, 0.1, charcoal, "bevel"),
    runner(1.14, 0.76, charcoal, 0.58),
  ]),
  ranjangbesi: framed(
    "besi",
    1.2,
    charcoal,
    white,
    ivory,
    sides.flatMap((s) => [
      ...sides.map((x) =>
        block(0.55 * x, 0.61, 1.07 * s, 0.065, 1.22, 0.065, charcoal, "cylinder"),
      ),
      ...repeat(3, (i) => block(0, 0.68 + i * 0.207, s * 1.07, 1.12, 0.04, 0.04, charcoal)),
    ]),
  ),
  ranjangsantorini: framed("santorini", 1.83, white, ivory, blue, [
    head(1.83, 0.98, blue),
    block(0, 0.94, -1.04, 1.82, 0.82, 0.14, white, "dome"),
    block(0, 0.94, -1.009, 1.55, 0.67, 0.15, navy, "dome"),
    runner(1.81, 0.57, blue, 0.58),
    block(0, 0.51, 1.057, 1.82, 0.57, 0.11, white),
    ...repeat(4, (i) => block((i - 1.5) * 0.436, 0.52, 1.119, 0.37, 0.44, 0.02, blue)),
    ...repeat(8, (i) =>
      block((i - 3.5) * 0.188, 0.667, -0.723, 0.046, 0.018, 0.295, white, "box", { rx: 0.12 }),
    ),
  ]),
  ranjangetnik: framed(
    "etnik",
    1.69,
    honey,
    "#ad7049",
    ivory,
    sides.flatMap((s) => [
      ...bars(1.67, s * 1.092, 0.36, 0.87, honey, 11),
      block(0, 0.87, s * 1.092, 1.67, s < 0 ? 1.4 : 0.73, 0.85, honey, "arch"),
      ...repeat(3, (i) => block((i - 1) * 0.479, 0.87, s * 1.092, 0.49, 0.58, 0.47, honey, "arch")),
    ]),
  ),
  ranjangrotan: framed("rotan", 1.86, honey, "#349990", walnut, [
    ...canopy(1.86, honey, true),
    runner(1.81, 0.7, "#8fd1be", 0.56),
  ]),
  ranjangroyal: framed("royal", 1.94, gold, "#7c3d79", ivory, [
    head(1.97, 1.21, gold),
    block(0, 1.17, -1.043, 1.96, 0.46, 0.18, gold, "dome"),
    ...flutes(1.83, ivory, 1.32),
    ...repeat(7, (i) =>
      block((i - 3) * 0.253, 0.833, -0.932, 0.068, 0.04, 0.068, gold, "cylinder", flat),
    ),
  ]),
  ranjangqueen: framed(
    "queen",
    2,
    charcoal,
    "#33313d",
    white,
    [
      head(2, 1.51, gold),
      ...repeat(12, (i) =>
        block(
          ((i % 4) - 1.5) * 0.478,
          0.724 + Math.floor(i / 4) * 0.294,
          -0.963,
          0.465,
          0.286,
          0.075,
          "#1d1923",
          "bevel",
        ),
      ),
      runner(1.96, 0.695, "#4e4857", 0.59),
    ],
    gold,
  ),
  ranjangtwin: framed("twin", 1.91, walnut, blue, "#8be7ec", [
    ...bars(1.91, -1.08, 0.4, 1.17, walnut),
    ...bars(1.91, 1.08, 0.35, 0.75, walnut),
    ...repeat(6, (i) => block(0, 0.586, -0.2 + i * 0.201, 1.8, 0.016, 0.075, aqua)),
    ...sides.map((s) => oval(s * 0.32, 0.657, -0.578, 0.39, 0.195, 0.19, gold)),
  ]),
  ranjangbiasa: framed("biasa", 1.2, honey, blue, "#afd9ce", [
    head(1.2, 0.91, honey),
    block(0, 0.91, -1.04, 1.2, 0.45, 0.133, honey, "dome"),
    runner(1.16, 0.68, "#ffd161", 0.55),
  ]),
  ranjangminimal: framed("minimal", 1.15, "#ef896f", "#567f9f", white, [
    head(1.16, 1.04, white),
    block(0, 0.761, -0.965, 1, 0.417, 0.03, "#ee907d", "bevel"),
    runner(1.12, 0.69, "#aad6eb", 0.51),
    oval(0.2, 0.62, -0.57, 0.51, 0.24, 0.23, blue),
  ]),
};

// The themed beds use round platforms and open frames instead of a rectangular headboard.
function roundBed(c: string, y: number) {
  return [
    block(0, y / 2 - 0.06, 0, 2.16, y - 0.12, 2.16, c, "cylinder"),
    block(0, y - 0.12, 0, 2.2, 0.04, 2.2, gold, "cylinder"),
    block(0, y - 0.06, 0, 2.13, 0.12, 2.13, ivory, "cylinder"),
  ];
}
function nest() {
  const parts = [
    block(0, 0.046, 0, 2.15, 2.29, 2.103, walnut, "rim", flat),
    pole([0, 0.05, -1.09], [0, 1.87, -1.17], 0.095, walnut),
    pole([0, 1.87, -1.17], [0, 2.48, -0.69], 0.095, walnut),
    pole([0, 2.48, -0.69], [0, 2.48, 0], 0.095, walnut),
    pole([0, 2.48, 0], [0, 2.21, 0], 0.056, gold),
    pole([0, 2.22, 0], [0, 2.11, 0], 0.045, gold),
    block(0, 2.01, 0, 0.36, 0.24, 0.36, gold, "cone"),
    oval(0, 1.895, 0, 0.23, 0.15, 0.23, "#fff8a0"),
    block(0, 0.39, 0, 2.16, 0.21, 2.16, walnut, "taper"),
    block(0, 0.49, 0, 2.16, 2.16, 1.64, honey, "rim", flat),
    block(0, 0.517, 0, 2.05, 0.126, 2.05, ivory, "cylinder"),
    oval(0, 0.713, -0.64, 0.87, 0.29, 0.32, "#ffcc42"),
  ];
  for (let i = -4; i <= 4; i++) {
    const a = i * 0.484,
      x = Math.sin(a),
      z = -Math.cos(a);
    parts.push(
      pole([x, 0.49, z], [x * 1.096, 1.31, z * 1.096], 0.064, honey),
      pole([x * 1.096, 1.31, z * 1.096], [x * 0.702, 1.985, z * 0.702], 0.064, honey),
      pole([x * 0.702, 1.985, z * 0.702], [0, 2.22, 0], 0.064, honey),
    );
  }
  for (const s of sides)
    parts.push(
      block(s * 0.59, 0.775, -0.45, 0.44, 0.48, 0.21, "#fa8538", "coach", {
        rx: -0.26,
        ry: -s * 0.6,
      }),
      ...repeat(3, (i) =>
        block(s * 0.54, 0.68 + i * 0.096, -0.355, 0.39, 0.045, 0.025, ivory, "box", {
          ry: -s * 0.6,
          rx: -0.26,
        }),
      ),
    );
  return parts;
}
function camper() {
  const ice = "#9bdef1",
    glass = "#254765";
  return [
    block(0, 0.347, 0, 1.54, 0.378, 2.56, ice, "coach"),
    ...bedding(1.31, 0.65, "#e2fbff", pink),
    block(0, 0.86, -1.09, 1.52, 0.95, 0.47, ice, "coach"),
    block(0, 1.35, -1.087, 1.59, 0.162, 0.496, white, "coach"),
    block(0, 1.04, -0.858, 1.28, 0.428, 0.064, glass, "bevel"),
    block(0, 1.04, -0.813, 0.045, 0.46, 0.06, ice),
    block(0, 0.523, 1.208, 1.526, 0.39, 0.156, ice, "bevel"),
    block(0, 0.28, 1.252, 1.62, 0.146, 0.169, white, "bevel"),
    ...sides.flatMap((s) => [
      block(s * 0.718, 0.576, 0.16, 0.12, 0.274, 1.99, ice, "bevel"),
      block(s * 0.725, 0.717, 0.165, 0.134, 0.057, 2, white, "bevel"),
      block(s * 0.56, 0.548, 1.29, 0.225, 0.125, 0.05, gold, "bevel"),
      ...[white, glass].map((color, i) =>
        block(
          s * (0.76 + 0.015 * i),
          1.045,
          -1.08,
          0.363 - i * 0.058,
          0.035,
          0.363 - i * 0.058,
          color,
          "cylinder",
          across,
        ),
      ),
      ...sides.flatMap((end) => [
        block(0.779 * s, 0.24, end * 0.797, 0.48, 0.182, 0.48, charcoal, "cylinder", across),
        block(0.866 * s, 0.24, end * 0.797, 0.261, 0.048, 0.261, white, "cylinder", across),
      ]),
    ]),
  ];
}
function pitcher() {
  const leaf = "#469653";
  return [
    block(0, 0.231, 0, 1.69, 0.462, 2.15, "#276841", "taper"),
    block(0, 0.46, 0, 1.8, 0.235, 2.14, "#fc9f44", "cylinder"),
    block(0, 0.566, 0, 1.85, 2.265, 2.56, coral, "rim", flat),
    pole([0, 0.2, -0.78], [0, 1.87, -1.195], 0.13, leaf),
    pole([0, 1.87, -1.195], [0, 2.249, -0.66], 0.12, leaf),
    oval(0, 2.21, -0.329, 1.61, 0.197, 1.82, leaf, { rx: 0.21 }),
    oval(0, 2.13, -0.335, 0.136, 0.078, 1.736, "#c2db58", { rx: 0.21 }),
    ...repeat(9, (i) =>
      oval(
        Math.sin((i - 4) * 0.48) * 0.75,
        0.76,
        -Math.cos((i - 4) * 0.48) * 0.884,
        0.42,
        1.45 - Math.abs(i - 4) * 0.208,
        0.46,
        i % 2 ? coral : "#ed682e",
      ),
    ),
    oval(0, 0.698, -0.55, 0.73, 0.25, 0.37, "#ffdf87"),
  ];
}
function unicorn() {
  const parts = [
    ...roundBed(pink, 0.49),
    block(0, 2.133, 0, 2.32, 0.61, 2.32, pink, "cone"),
    block(0, 1.866, 0, 2.304, 2.304, 1.45, white, "rim", flat),
    ...repeat(5, (i) =>
      block(
        0.078 * Math.sin(i * 1.25664),
        2.508 + 0.078 * Math.cos(i * 1.25664),
        0,
        0.116,
        0.237,
        0.102,
        gold,
        "cone",
        { rz: -i * 1.25664 },
      ),
    ),
    ...repeat(3, (i) =>
      oval((i - 1) * 0.335, 0.63, -0.625, 0.584, 0.271 + (i % 2) * 0.177, 0.417, "#ffde80"),
    ),
  ];
  for (let i = -5; i <= 5; i++) {
    const a = i * 0.407,
      x = Math.sin(a),
      z = -Math.cos(a);
    parts.push(
      block(x, 0.987, z, 0.439, 1.748, 0.13, i % 2 ? "#ffb9ca" : pink, "bevel", { ry: -a }),
      oval(x * 1.14, 1.817, z * 1.14, 0.091, 0.106, 0.091, "#fff393"),
    );
  }
  return parts;
}
function hammock() {
  const parts: AssetPart[] = [];
  for (const s of sides) {
    const z = s * 1.24;
    parts.push(
      block(0, 0.07, z, 0.63, 0.14, 0.59, "#e1bb77", "cylinder"),
      pole([0, 0.09, z], [0, 1.884, s * 1.067], 0.148, honey),
      ...repeat(6, (i) =>
        oval(
          0.341 * Math.cos(i * 1.047),
          1.967,
          s * 1.067 - 0.341 * Math.sin(i * 1.047),
          1.006,
          0.125,
          0.345,
          i % 2 ? "#459a60" : "#8bc845",
          { ry: i * 1.047, rz: -0.31 },
        ),
      ),
      ...sides.map((x) => oval(x * 0.12, 1.842, s * 0.99, 0.212, 0.25, 0.226, walnut)),
      ...sides.map((x) => pole([0, 1.423, s * 1.092], [x * 0.52, 0.798, s * 0.968], 0.042, ivory)),
      block(0, 0.79, s * 0.961, 1.16, 0.067, 0.063, honey),
    );
  }
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.148,
      c = i % 2 ? blue : ivory;
    parts.push(block(x, 0.554, 0, 0.15, 0.092, 1.18, c));
    for (const s of sides)
      parts.push(block(x, 0.66, s * 0.774, 0.15, 0.092, 0.47, c, "box", { rx: -s * 0.53 }));
  }
  return parts;
}
function capsule() {
  return [
    block(0, 0.161, 0, 1.386, 0.322, 2.21, white, "coach"),
    block(0, 0.345, 0, 1.568, 0.14, 2.34, charcoal, "bevel"),
    ...bedding(1.36, 0.57, "#cbf8fa", white),
    part([0, 0.47, 0], [1.53, 1.855, 2.269], "#69c7e8", "window", "dome"),
    ...sides.flatMap((s) => [
      block(0, 0.471, s * 1.093, 1.759, 1.879, 1.31, white, "arch"),
      block(0, 0.472, s * 1.145, 1.56, 1.697, 1, navy, "arch"),
      block(0.782 * s, 0.453, 0, 0.084, 0.115, 2.27, aqua),
    ]),
  ];
}
function smartCare() {
  return [
    block(0, 0.187, 0, 1.51, 0.374, 2.287, navy, "bevel"),
    ...bedding(1.317, 0.61, white, aqua),
    block(0, 1.054, -1.064, 1.52, 1.59, 0.173, navy, "bevel"),
    block(0, 1.827, 0, 1.587, 0.195, 2.326, navy, "bevel"),
    block(0, 1.722, 0, 1.387, 0.034, 1.984, aqua),
    block(0, 0.594, 1.058, 1.513, 0.754, 0.199, navy, "bevel"),
    block(0, 0.659, 1.16, 0.819, 0.459, 0.035, charcoal),
    ...repeat(7, (i) =>
      block(
        (i - 3) * 0.086,
        0.628,
        1.179,
        0.049,
        [0.073, 0.135, 0.08, 0.215, 0.05, 0.115, 0.075][i]!,
        0.013,
        aqua,
      ),
    ),
    ...sides.flatMap((s) => [
      block(s * 0.687, 1.239, 1.064, 0.124, 1.2, 0.142, navy),
      block(s * 0.76, 0.232, 0, 0.029, 0.066, 2.116, aqua),
    ]),
  ];
}

function puppy() {
  const fur = "#df9c55";
  return [
    block(0, 0.189, 0.157, 1.447, 0.378, 2.138, fur, "coach"),
    oval(0, 0.346, 0.15, 1.36, 0.168, 2.055, ivory),
    oval(0, 0.54, -1.035, 1.24, 0.98, 0.845, fur),
    oval(0, 0.533, -0.657, 0.627, 0.396, 0.319, ivory),
    oval(0, 0.613, -0.497, 0.23, 0.14, 0.116, charcoal),
    ...sides.flatMap((s) => [
      oval(0.628 * s, 0.574, -1.028, 0.4, 0.765, 0.369, walnut, { rz: s * 0.19 }),
      oval(0.234 * s, 0.753, -0.72, 0.109, 0.152, 0.095, charcoal),
      oval(0.23 * s, 0.789, -0.681, 0.044, 0.044, 0.044, white),
      ...sides.map((end) =>
        oval(s * 0.718, 0.239, 0.14 + end * 0.85, 0.447, 0.425, 0.687, fur, {
          ry: s * end * 0.336,
        }),
      ),
    ]),
  ];
}
function pool() {
  return [
    block(0, 0.17, 0, 1.507, 0.34, 2.128, "#78ebff", "coach"),
    ...repeat(6, (i) => block((i - 2.5) * 0.212, 0.335, 0, 0.152, 0.043, 1.9, "#affaff", "bevel")),
    ...[blue, aqua].flatMap((color, i) =>
      sides.flatMap((s) => [
        block(0, 0.151 + i * 0.235, s * 1.051, 1.763, 0.302, 0.295, color, "coach"),
        block(0.732 * s, 0.151 + i * 0.235, 0, 0.301, 0.302, 1.956, color, "coach"),
      ]),
    ),
  ];
}
function cradle() {
  const c = "#e49a37";
  return [
    block(0, 0.333, 0, 1.218, 0.159, 2.164, c, "bevel"),
    ...bedding(1.115, 0.6, ivory, white),
    ...sides.flatMap((s) => [
      block(0, 0.708, s * 1.054, 1.22, 0.795, 0.096, c, "bevel"),
      block(0, 1.1, s * 1.054, 1.222, 0.546, 0.096, c, "dome"),
      block(0.587 * s, 1.016, 0, 0.062, 0.079, 2.105, c),
      ...repeat(9, (i) =>
        block(s * 0.583, 0.674, (i - 4) * 0.221, 0.042, 0.67, 0.042, c, "cylinder"),
      ),
      ...sides.flatMap((e) => [
        block(0.541 * s, 0.11, e * 0.936, 0.22, 0.1, 0.22, walnut, "cylinder", across),
        block(0.541 * s, 0.24, e * 0.936, 0.064, 0.192, 0.064, gold),
      ]),
    ]),
    ...sides.map((s) => block(0.631, 0.392, s * 0.279, 0.067, 0.75, 0.06, honey)),
    ...repeat(3, (i) => block(0.634, 0.165 + i * 0.229, 0, 0.078, 0.046, 0.592, honey)),
  ];
}
function bunk(loft: boolean) {
  const c = loft ? charcoal : steel,
    y = loft ? 1.68 : 1.59;
  const frame = [
    ...sides.flatMap((s) => [
      ...sides.map((e) => block(0.563 * s, 0.981, e * 1.051, 0.069, 1.962, 0.069, c)),
      block(0, y + 0.227, s * 1.053, 1.148, 0.058, 0.058, c),
      block(s * 0.562, y + 0.2, -0.299, 0.06, 0.091, 1.454, loft ? white : c),
      block(s * 0.562, y - 0.017, 0.411, 0.06, 0.482, 0.06, c),
      block(0.627, y - 0.28, 0.708 + s * 0.238, 0.111, 0.092, 0.063, c),
      block(0.677, 0.952, 0.708 + s * 0.238, 0.059, 1.904, 0.059, c),
    ]),
    block(0, y - 0.28, 0, 1.207, 0.115, 2.17, c),
    ...bedding(1.092, y, loft ? coral : ivory),
    ...repeat(7, (i) =>
      block(0.677, 0.196 + i * 0.231, 0.708, 0.077, 0.048, 0.475, loft ? white : c),
    ),
  ];
  if (!loft)
    return [
      ...frame,
      runner(1.095, 0.747, charcoal, y),
      ...bedding(1.092, 0.455, ivory).map((p) => ({ ...p, p: [p.p[0], p.p[1], -p.p[2]] as Point })),
      runner(1.095, -0.747, charcoal, 0.455),
      block(0, 0.175, 0, 1.207, 0.115, 2.17, c),
    ];
  return [
    ...frame,
    block(-0.057, 0.698, 0, 1.076, 0.079, 2.103, honey, "bevel"),
    block(-0.12, 0.758, 0, 0.42, 0.038, 0.629, steel),
    block(-0.324, 0.927, 0, 0.047, 0.362, 0.635, c),
    block(-0.294, 0.925, 0, 0.017, 0.311, 0.579, aqua),
    block(-0.192, 0.835, -0.745, 0.206, 0.221, 0.206, ivory, "taper"),
    ...repeat(3, (i) =>
      oval(-0.194, 1.008, -0.744 + (i - 1) * 0.062, 0.09, 0.248, 0.09, "#4da260", {
        rx: (i - 1) * 0.572,
      }),
    ),
    ...repeat(4, (i) =>
      block(-0.211, 0.878, 0.521 + i * 0.101, 0.207, 0.286, 0.097, [blue, gold, rose, white][i]!),
    ),
    ...repeat(3, (i) =>
      block((i - 1) * 0.189, 1.444, 1.091, 0.115, 0.115, 0.047, aqua, "box", { rz: Math.PI / 4 }),
    ),
  ];
}
function wings() {
  return framed("api", 1.935, charcoal, coral, charcoal, [
    head(1.936, 1.166, charcoal),
    ...sides.flatMap((s) =>
      repeat(4, (i) =>
        block(
          s * (0.57 + 0.104 * i),
          0.947 + i * 0.108,
          -0.935,
          0.475,
          0.16,
          0.087,
          i % 2 ? "#ffe666" : gold,
          "bevel",
          { rz: s * 0.514 },
        ),
      ),
    ),
    ...sides.map((s) => block(s * 0.596, 0.609, 0.26, 0.134, 0.019, 1.451, gold)),
    block(0, 0.703, -0.532, 0.214, 1.12, 0.214, white, "cylinder", across),
  ]);
}
function bunny() {
  return [
    ...roundBed(rose, 0.53),
    head(1.57, 1.484, white),
    ...repeat(8, (i) =>
      block(
        ((i % 4) - 1.5) * 0.359,
        0.836 + Math.floor(i / 4) * 0.395,
        -0.959,
        0.349,
        0.386,
        0.105,
        pink,
        "coach",
      ),
    ),
    ...sides.flatMap((s) => [
      oval(0.384 * s, 1.705, -1.063, 0.348, 0.852, 0.149, white, { rz: -s * 0.228 }),
      oval(0.384 * s, 1.718, -1.012, 0.193, 0.62, 0.087, pink, { rz: -s * 0.228 }),
      oval(0.396 * s, 0.631, -0.667, 0.694, 0.223, 0.396, pink),
    ]),
    block(0, 0.538, 0.425, 1.678, 0.068, 0.646, "#ffb9d3", "coach"),
    block(0, 0.131, 1.21, 0.918, 0.262, 0.429, rose, "coach"),
  ];
}
export const bedParts: Record<string, AssetPart[]> = {
  ...classic,
  ranjangtropis: nest(),
  ranjangkemah: camper(),
  ranjangsemar: pitcher(),
  ranjangunicorn: unicorn(),
  ranjangkelapa: hammock(),
  ranjangkapsul: capsule(),
  ranjangcare: smartCare(),
  ranjanganjing: puppy(),
  ranjangkolam: pool(),
  ranjangbayi: cradle(),
  ranjangsusun: bunk(false),
  ranjangloteng: bunk(true),
  ranjangapi: wings(),
  ranjangkelinci: bunny(),
};
