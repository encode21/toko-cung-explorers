import type { AssetPart } from "@/game/assets/parts";
import { part as p } from "./decor-part";

const cream = "#fff1d6",
  white = "#f9f6ed",
  amber = "#e19c4d",
  honey = "#edb66e",
  cherry = "#d3333e",
  walnut = "#874831",
  dark = "#53322a",
  slate = "#29323e",
  blue = "#5099a8",
  steel = "#a6b5b7",
  gold = "#efbd61",
  brass = "#ba8247",
  ink = "#242630";
const sides = [-1, 1];
function disc(y: number, d: number, h: number, c: string, x = 0, z = 0) {
  return p([x, y, z], [d, h, d], c, "paint", "cylinder");
}
function legs(x: number, z: number, h: number, c: string, w = 0.065) {
  return sides.flatMap((i) =>
    sides.map((j) => p([x * i, h / 2, z * j], [w, h, w], c, "wood", "box")),
  );
}
function panel(w: number, d: number, h: number, c: string, t = 0.065) {
  return p([0, h - t / 2, 0], [w, t, d], c);
}
function stack(x: number, y: number, z: number) {
  return [blue, cream, cherry].map((c, i) =>
    p([x, y + 0.028 + i * 0.056, z], [0.32, 0.055, 0.22], c, "cardboard", "box", {
      ry: (i - 1) * 0.14,
    }),
  );
}
function sprout(x: number, y: number, z: number) {
  return [
    disc(y + 0.085, 0.18, 0.17, white, x, z),
    disc(y + 0.17, 0.2, 0.036, cream, x, z),
    ...[-2, -1, 0, 1, 2].map((i) =>
      p(
        [x + i * 0.033, y + 0.255, z + (i % 2) * 0.03],
        [0.058, 0.21 - Math.abs(i) * 0.023, 0.06],
        i % 2 ? "#79ac42" : "#418558",
        "paint",
        "sphere",
        { rz: -i * 0.32 },
      ),
    ),
  ];
}
function pedestal(h: number, c: string) {
  return [
    disc(0.025, 0.47, 0.05, c),
    disc(0.064, 0.25, 0.055, c),
    disc(h / 2, 0.095, h - 0.06, c),
    disc(h - 0.025, 0.32, 0.05, c),
  ];
}
function stripes(w: number, y: number, z: number) {
  return [-2, -1, 0, 1, 2].flatMap((i) => [
    p([(i * w) / 5, y, z], [0.212, 0.009, 0.212], gold, "fabric", "box", { ry: Math.PI / 4 }),
    p([(i * w) / 5, y + 0.006, z], [0.119, 0.009, 0.119], walnut, "fabric", "box", {
      ry: Math.PI / 4,
    }),
  ]);
}
function frame(w: number, d: number, h: number, c: string) {
  return [
    ...legs(w / 2 - 0.022, d / 2 - 0.022, h, c, 0.044),
    ...sides.flatMap((i) => [
      p([0, 0.023, i * (d / 2 - 0.022)], [w, 0.043, 0.043], c, "metal", "box"),
      p([i * (w / 2 - 0.022), 0.023, 0], [0.043, 0.043, d], c, "metal", "box"),
    ]),
  ];
}
function buffet(w: number, d: number, h: number, c: string, trim: string) {
  return [
    panel(w - 0.11, d - 0.1, 0.09, ink, 0.09),
    p([0, h / 2, 0], [w - 0.06, h - 0.1, d - 0.06], c),
    p([0, h / 2, d / 2 - 0.024], [w - 0.17, h - 0.22, 0.02], trim, "metal", "box"),
    p([0, h / 2, d / 2 - 0.012], [w - 0.22, h - 0.27, 0.02], c, "paint", "box"),
    panel(w, d, h - 0.082, trim, 0.034),
    panel(w, d, h, white, 0.082),
  ];
}
function salon(w: number, d: number, h: number) {
  const leg = h - 0.08;
  return sides.flatMap((i) =>
    sides.flatMap((j) => {
      const x = i * (w / 2 - 0.11),
        z = j * (d / 2 - 0.11);
      return [
        disc(0.026, 0.087, 0.052, brass, x, z),
        p([x + i * 0.024, leg * 0.27, z], [0.046, leg * 0.5, 0.057], honey, "wood", "cylinder", {
          rz: -i * 0.32,
        }),
        p([x + i * 0.024, leg * 0.69, z], [0.07, leg * 0.57, 0.078], cream, "wood", "cylinder", {
          rz: i * 0.26,
        }),
        disc(leg * 0.82, 0.095, 0.06, gold, x, z),
      ];
    }),
  );
}
function wicker(d: number, h: number, neck: number, lowerShelf = false) {
  const legs: AssetPart[] = [];
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5,
      x = Math.cos(a),
      z = -Math.sin(a);
    const r = d / 2 - 0.099,
      dr = r - neck,
      rise = (h - 0.12) / 2;
    for (const side of sides) {
      legs.push(
        p(
          [(x * (r + neck)) / 2, h / 2 + (side * rise) / 2, (z * (r + neck)) / 2],
          [0.052, Math.hypot(dr, rise), 0.051],
          i % 2 ? "#af713b" : walnut,
          "wood",
          "cylinder",
          { ry: a, rz: -side * Math.atan2(dr, rise) },
        ),
      );
    }
    legs.push(disc(h / 2, 0.064, 0.059, cream, x * neck, z * neck));
  }
  return [
    disc(0.04, d - 0.02, 0.08, walnut),
    disc(0.082, d - 0.09, 0.036, amber),
    ...legs,
    disc(h - 0.049, d, 0.098, walnut),
    disc(h - 0.014, d - 0.065, 0.037, "#cc8d52"),
    disc(h + 0.005, d - 0.18, 0.01, "#bb7845"),
    ...(lowerShelf ? stack(0.06, 0.103, 0.12) : []),
  ];
}
function picnic(light: boolean) {
  const plank = light ? white : "#cb8050",
    edge = light ? cream : "#ae6238";
  return [
    ...[-1, 0, 1].map((i) => p([0, 0.755, i * 0.248], [1.84, 0.08, 0.237], i === 0 ? edge : plank)),
    ...sides.flatMap((i) => [
      p([0, 0.425, 0.672 * i], [1.84, 0.078, 0.316], plank),
      p([i * 0.646, 0.357, 0], [0.094, 0.112, 1.57], cream),
      p([i * 0.646, 0.674, 0], [0.092, 0.09, 0.74], cream),
      ...sides.map((j) =>
        p([i * 0.646, 0.371, 0.379 * j], [0.102, 0.754, 0.112], cream, "wood", "box", {
          rx: -j * 0.38,
        }),
      ),
      ...sides.map((j) => disc(0.797, 0.03, 0.004, brass, 0.646 * i, 0.251 * j)),
      ...sides.map((j) => disc(0.466, 0.03, 0.004, brass, 0.646 * i, 0.672 * j)),
    ]),
  ];
}
function drawers(x: number, h: number, c: string, facade: string) {
  return [
    p([x, h / 2, 0], [0.5, h, 0.69], c),
    ...[0, 1, 2].flatMap((i) => [
      p([x, (h * (i + 0.5)) / 3, 0.354], [0.46, h / 3 - 0.014, 0.035], facade),
      p([x, (h * (i + 0.67)) / 3, 0.382], [0.16, 0.022, 0.023], steel, "metal", "box"),
    ]),
  ];
}
function writing(aged: boolean) {
  return [
    ...legs(0.63, 0.296, 0.72, aged ? dark : white),
    ...drawers(-0.458, 0.72, aged ? walnut : cream, aged ? "#a6693d" : white),
    p([0.116, 0.527, -0.28], [1.12, 0.3, 0.048], aged ? walnut : cream),
    panel(aged ? 1.5 : 1.65, 0.795, 0.789, aged ? "#915a35" : white, 0.07),
    ...(aged
      ? [
          p([0.25, 0.637, 0.066], [0.72, 0.138, 0.61], dark),
          p([0.25, 0.61, 0.37], [0.719, 0.161, 0.044], "#b67442", "wood", "box", { rz: -0.065 }),
          p([0.25, 0.627, 0.397], [0.13, 0.025, 0.021], gold, "metal", "box"),
          p([-0.55, 0.792, 0.23], [0.263, 0.006, 0.14], amber, "wood", "box", { ry: 0.21 }),
        ]
      : [p([0.694, 0.36, 0], [0.082, 0.72, 0.747], white)]),
  ];
}

export const tableParts: Record<string, AssetPart[]> = {
  direktur: [
    disc(0.046, 0.627, 0.092, ink, 0, -0.536),
    disc(0.26, 0.103, 0.42, steel, 0, -0.536),
    p([0, 0.443, -0.539], [0.694, 0.147, 0.661], ink, "fabric", "coach"),
    p([0, 0.914, -0.845], [0.67, 0.981, 0.16], slate, "fabric", "coach", { rx: -0.07 }),
    p([0, 1.285, -0.741], [0.622, 0.231, 0.119], ink, "fabric", "coach"),
    ...sides.flatMap((i) => [
      p([i * 0.352, 0.548, -0.495], [0.043, 0.292, 0.043], steel, "metal", "box"),
      p([i * 0.352, 0.702, -0.495], [0.068, 0.068, 0.486], ink, "plastic"),
    ]),
    ...[
      panel(1.98, 0.92, 0.116, dark, 0.116),
      p([0, 0.431, 0], [1.9, 0.69, 0.86], "#704133"),
      ...[-1, 0, 1].flatMap((i) => [
        p([i * 0.616, 0.44, 0.435], [0.57, 0.538, 0.05], dark),
        p([i * 0.616, 0.44, 0.465], [0.49, 0.45, 0.035], "#875344"),
      ]),
      panel(2.04, 0.986, 0.76, brass, 0.033),
      panel(2.09, 1.04, 0.835, dark, 0.075),
      p([0.08, 0.84, 0], [0.85, 0.01, 0.52], "#325649", "fabric", "box"),
      p([-0.697, 0.898, 0.03], [0.434, 0.12, 0.286], ink),
      p([-0.696, 0.982, 0.02], [0.47, 0.08, 0.112], slate, "plastic", "coach"),
      p([-0.7, 0.91, 0.185], [0.292, 0.046, 0.012], gold, "metal", "box"),
      ...stack(0.712, 0.836, -0.1),
      disc(0.918, 0.12, 0.17, brass, 0.53, 0.262),
      ...sides.map((i) =>
        p([0.53 + i * 0.022, 1.008, 0.262], [0.015, 0.18, 0.015], dark, "paint", "box", {
          rz: -i * 0.18,
        }),
      ),
      p([0.104, 0.853, 0], [0.344, 0.011, 0.43], cream, "cardboard", "box", { ry: 0.16 }),
    ].map<AssetPart>((part) => ({ ...part, p: [part.p[0], part.p[1], part.p[2] + 0.44] })),
  ],
  jingga: [
    panel(1.6, 0.9, 0.785, "#ef9139", 0.093),
    ...sides.flatMap((i) => [
      p([0.59 * i, 0.038, 0], [0.131, 0.076, 0.81], cream),
      ...sides.map((j) =>
        p([0.59 * i, 0.38, 0], [0.091, 0.854, 0.094], cream, "wood", "box", { rx: j * 0.76 }),
      ),
      p([i * 0.59, 0.667, 0], [0.108, 0.081, 0.79], cream),
    ]),
    p([0, 0.347, 0], [1.29, 0.08, 0.08], brass),
  ],
  safir: [
    ...Array.from({ length: 8 }, (_, i) => {
      const a = (i * Math.PI) / 4;
      return p(
        [0.31 * Math.cos(a), 0.237, 0.31 * Math.sin(a)],
        [0.087, 0.474, 0.085],
        dark,
        "wood",
        "box",
        { ry: -a },
      );
    }),
    disc(0.43, 0.725, 0.129, dark),
    disc(0.52, 0.855, 0.078, walnut),
    ...[0, Math.PI / 4].map((ry) =>
      p([0, 0.56, 0], [0.478, 0.009, 0.478], amber, "wood", "box", { ry }),
    ),
    ...[0, Math.PI / 4].map((ry) =>
      p([0, 0.567, 0], [0.362, 0.008, 0.362], dark, "wood", "box", { ry }),
    ),
    disc(0.574, 0.177, 0.007, gold),
  ],
  resto: [
    ...pedestal(0.946, slate),
    panel(0.836, 0.836, 0.98, walnut),
    panel(0.88, 0.88, 1.03, "#f99d42", 0.057),
  ],
  beranda: [
    ...sides.flatMap((i) =>
      sides.flatMap((j) => [
        disc(0.02, 0.076, 0.04, white, 0.25 * i, 0.25 * j),
        p([0.18 * i, 0.216, 0.18 * j], [0.032, 0.425, 0.032], white, "metal", "cylinder", {
          rx: -j * 0.35,
          rz: i * 0.35,
        }),
        p([0.174 * i, 0.543, 0.174 * j], [0.029, 0.334, 0.029], white, "metal", "cylinder", {
          rx: j * 0.44,
          rz: -i * 0.44,
        }),
      ]),
    ),
    disc(0.411, 0.368, 0.045, white),
    p([0, 0.72, 0], [0.97, 0.97, 0.97], cream, "metal", "rim", { rx: Math.PI / 2 }),
    ...Array.from({ length: 11 }, (_, i) => {
      const n = (i - 5) * 0.076,
        r = 2 * Math.sqrt(0.466 ** 2 - n * n);
      return [
        p([0, 0.72, n], [r, 0.019, 0.028], white, "metal", "box"),
        p([n, 0.736, 0], [0.028, 0.018, r], white, "metal", "box"),
      ];
    }).flat(),
  ],
  embun: [
    ...sides.flatMap((i) =>
      sides.map((j) => disc(0.204, 0.078, 0.408, steel, 0.423 * i, 0.208 * j)),
    ),
    p([0, 0.439, 0], [1.29, 0.062, 0.81], "#8dccde", "window", "cylinder"),
    p([0, 0.438, 0], [1.298, 0.032, 0.82], "#bcedf5", "autoGlass", "cylinder"),
  ],
  akrilik: [
    ...sides.map((i) => p([i * 0.358, 0.393, 0], [0.039, 0.78, 0.6], "#cddfec", "window", "box")),
    ...[0.027, 0.403, 0.77].map((y) => p([0, y, 0], [0.759, 0.054, 0.623], "#dcf0f1", "autoGlass")),
    ...stack(0.071, 0.055, 0),
    ...[walnut, blue, honey].map((color, i) =>
      p([-0.19 + i * 0.091, 0.575, 0.07], [0.089, 0.29, 0.25], color, "cardboard", "box"),
    ),
  ],
  galeri: [
    ...frame(1.12, 0.61, 0.837, ink),
    panel(1.14, 0.62, 0.88, ink, 0.046),
    panel(1.117, 0.607, 0.39, slate, 0.045),
    ...stack(0.213, 0.39, 0),
    ...sprout(-0.255, 0.39, 0),
  ],
  bingkai: [...frame(1.04, 1.04, 0.447, ink), panel(1.05, 1.05, 0.48, slate, 0.044)],
  anggun: [
    ...salon(0.84, 0.72, 0.72),
    panel(0.772, 0.637, 0.64, honey, 0.17),
    p([0, 0.56, 0.323], [0.51, 0.12, 0.035], cream),
    disc(0.57, 0.053, 0.039, brass, 0, 0.35),
    panel(0.84, 0.72, 0.667, gold, 0.032),
    panel(0.83, 0.71, 0.718, white, 0.054),
  ],
  porselen: [
    ...sides.flatMap((i) =>
      sides.map((j) =>
        p([0.113 * i, 0.147, 0.113 * j], [0.07, 0.33, 0.066], honey, "wood", "cylinder", {
          rx: -j * 0.55,
          rz: i * 0.5,
        }),
      ),
    ),
    disc(0.037, 0.455, 0.074, gold),
    disc(0.254, 0.26, 0.073, honey),
    disc(0.501, 0.104, 0.45, cream),
    p([0, 0.489, 0], [0.206, 0.306, 0.206], cream, "wood", "sphere"),
    disc(0.67, 0.348, 0.077, honey),
    disc(0.706, 1.166, 0.032, gold),
    disc(0.75, 1.156, 0.06, cream),
  ],
  mutiara: [
    ...salon(1.12, 0.73, 0.44),
    p([0, 0.365, 0], [1.356, 0.06, 0.887], gold, "paint", "cylinder"),
    p([0, 0.41, 0], [1.38, 0.06, 0.9], cream, "paint", "cylinder"),
  ],
  asmara: [
    ...legs(0.519, 0.244, 0.356, white, 0.081),
    ...["#fa8fbb", cherry, white].map((c, i) =>
      p(
        [0, 0.356 + i * 0.05, 0],
        [1.42 - (i === 2 ? 0.1 : 0), 0.056, 0.84 - (i === 2 ? 0.09 : 0)],
        c,
        "paint",
        "coach",
      ),
    ),
    p([0, 0.485, 0.032], [0.185, 0.009, 0.185], cherry, "paint", "box", { ry: Math.PI / 4 }),
    ...sides.map((i) => disc(0.485, 0.18, 0.009, cherry, i * 0.069, -0.034)),
  ],
  merah: buffet(1.83, 0.72, 1.06, cherry, steel),
  diner: [
    ...pedestal(0.681, white),
    panel(0.975, 0.975, 0.706, steel, 0.045),
    panel(0.966, 0.966, 0.743, cherry, 0.042),
    panel(0.98, 0.98, 0.8, white, 0.061),
  ],
  anyam: wicker(0.93, 0.64, 0.328, true),
  bambu: [
    ...frame(1.16, 1.16, 0.474, honey),
    panel(1.191, 1.191, 0.534, honey),
    ...Array.from({ length: 13 }, (_, i) => {
      const o = (i - 6) * 0.082;
      return p(
        [o, 0.545, o],
        [1.41 - 2.82 * Math.abs(o), 0.027, 0.107],
        i % 2 ? "#da9357" : "#eda967",
        "wood",
        "box",
        { ry: Math.PI / 4 },
      );
    }),
  ],
  sulur: wicker(1.31, 0.45, 0.532),
  jelajah: [
    ...legs(0.747, 0.295, 0.524, walnut, 0.12),
    panel(1.66, 0.679, 0.53, dark, 0.153),
    panel(1.75, 0.762, 0.61, "#ae6031", 0.084),
    p([0, 0.615, 0], [1.755, 0.01, 0.48], "#973531", "fabric", "box"),
    ...stripes(1.65, 0.626, 0),
  ],
  simpul: wicker(0.763, 0.581, 0.158),
  lawas: writing(true),
  ionia: [
    disc(0.037, 0.478, 0.074, cream),
    disc(0.208, 0.365, 0.334, cream),
    ...Array.from({ length: 12 }, (_, i) =>
      disc(
        0.215,
        0.052,
        0.292,
        "#e1cfac",
        0.184 * Math.sin((i * Math.PI) / 6),
        0.184 * Math.cos((i * Math.PI) / 6),
      ),
    ),
    disc(0.38, 0.51, 0.085, cream),
    panel(0.672, 0.574, 0.52, "#e3d3b8", 0.123),
    panel(0.714, 0.61, 0.597, white, 0.09),
  ],
  kantor: writing(false),
  grafit: buffet(1.94, 0.714, 1.06, slate, steel),
  basalt: buffet(1.147, 1.147, 0.47, slate, steel),
  lipat: [
    ...legs(0.667, 0.287, 0.69, steel, 0.038),
    ...sides.flatMap((i) => [
      p([i * 0.425, 0.71, 0], [0.842, 0.069, 0.745], "#dbe4e9", "plastic"),
      p([i * 0.667, 0.317, 0], [0.032, 0.032, 0.587], steel, "metal", "box"),
      ...sides.map((j) =>
        p([i * 0.508, 0.487, j * 0.279], [0.025, 0.534, 0.025], steel, "metal", "box", {
          rz: i * 0.724,
        }),
      ),
    ]),
  ],
  piknik: picnic(false),
  salju: picnic(true),
  tunas: [
    ...legs(0.237, 0.197, 0.426, dark, 0.073),
    panel(0.679, 0.558, 0.536, "#f2c1b2", 0.114),
    ...sprout(0.138, 0.536, -0.068),
  ],
  sorot: [
    ...legs(0.356, 0.247, 0.337, ink, 0.042),
    panel(0.8, 0.576, 0.561, dark, 0.27),
    panel(0.84, 0.62, 0.611, ink, 0.058),
    p([0, 0.43, 0.287], [0.71, 0.196, 0.042], slate),
    p([0, 0.44, 0.307], [0.18, 0.02, 0.023], brass),
    disc(0.635, 0.24, 0.047, brass, 0.213, -0.053),
    disc(0.792, 0.037, 0.295, ink, 0.213, -0.053),
    disc(0.992, 0.314, 0.239, amber, 0.213, -0.053),
    disc(1.118, 0.321, 0.025, gold, 0.213, -0.053),
    ...stack(-0.207, 0.611, 0.032),
  ],
  komando: [
    ...legs(0.764, 0.329, 0.746, cream),
    panel(1.73, 0.812, 0.82, white, 0.08),
    p([0.581, 0.38, 0], [0.411, 0.73, 0.761], cream),
    p([0.58, 0.369, 0.379], [0.294, 0.596, 0.036], slate),
    ...[0.247, 0.319, 0.389].map((y) =>
      p([0.58, y, 0.403], [0.22, 0.032, 0.012], ink, "metal", "box"),
    ),
    p([-0.196, 0.638, 0.219], [0.94, 0.038, 0.38], white),
    p([-0.251, 0.68, 0.262], [0.571, 0.035, 0.221], ink),
    p([0.157, 0.68, 0.247], [0.089, 0.058, 0.131], slate, "plastic", "sphere"),
  ],
  fajar: [
    ...legs(0.325, 0.184, 0.13, slate),
    panel(0.842, 0.52, 0.67, ink, 0.55),
    p([0, 0.536, 0.265], [0.763, 0.203, 0.031], cream),
    ...sides.map((i) => p([i * 0.2, 0.289, 0.265], [0.37, 0.211, 0.031], cream)),
    ...sprout(-0.212, 0.67, -0.028),
    p([0.177, 0.836, 0.053], [0.285, 0.092, 0.285], cherry, "paint", "cylinder", {
      rx: Math.PI / 2,
    }),
    p([0.177, 0.836, 0.1], [0.227, 0.02, 0.227], white, "paint", "cylinder", { rx: Math.PI / 2 }),
    p([0.177, 0.878, 0.114], [0.014, 0.095, 0.012], ink, "paint", "box"),
    p([0.137, 0.836, 0.114], [0.084, 0.019, 0.012], ink, "paint", "box"),
    ...sides.map((i) => disc(0.979, 0.086, 0.051, cherry, 0.177 + i * 0.102, 0.053)),
  ],
  minimal: [
    ...sides.flatMap((i) => [
      ...sides.map((j) =>
        p([0.73 * i, 0.352, 0.303 * j], [0.053, 0.704, 0.047], ink, "metal", "box"),
      ),
      p([i * 0.73, 0.029, 0], [0.057, 0.058, 0.646], slate, "metal", "box"),
    ]),
    panel(1.655, 0.794, 0.778, white, 0.078),
  ],
  pustaka: [
    ...legs(0.882, 0.357, 0.776, ink),
    panel(1.9, 0.855, 0.806, "#ba773e", 0.082),
    p([-0.57, 1.307, -0.269], [0.736, 1.015, 0.042], slate),
    ...sides.map((i) => p([-0.57 + i * 0.347, 1.307, -0.099], [0.047, 1.01, 0.393], ink)),
    ...[1.231, 1.764].map((y) => p([-0.57, y, -0.08], [0.718, 0.059, 0.404], walnut)),
    ...[blue, cream, amber, cherry].map((c, i) =>
      p([-0.832 + 0.085 * i, 1.432, -0.046], [0.08, 0.332, 0.27], c, "cardboard", "box"),
    ),
    ...stack(-0.534, 0.807, -0.002),
    p([0.3, 0.82, 0.018], [0.768, 0.021, 0.451], dark, "fabric", "box"),
  ],
  potret: [
    ...legs(0.287, 0.227, 0.64, slate),
    panel(0.752, 0.61, 0.74, white, 0.105),
    p([0.069, 0.917, 0], [0.261, 0.35, 0.036], ink, "wood", "box", { rx: -0.123 }),
    p([0.069, 0.92, 0.025], [0.216, 0.296, 0.02], "#99cadd", "paint", "box", { rx: -0.123 }),
    disc(0.762, 0.195, 0.033, slate, 0.069, 0),
  ],
  bundar: [...pedestal(0.69, steel), disc(0.719, 1.115, 0.062, white)],
};
