import type { AssetPart } from "@/game/assets/parts";
import { part } from "./decor-part";

const dark = "#1b2131",
  steel = "#465168",
  white = "#f7f5ed",
  silver = "#c3d1df",
  sky = "#58cfff",
  gold = "#f6b348",
  mint = "#7ee7cb",
  pink = "#f43485",
  glass = "#354459";
const sides = [-1, 1];
const row = (count: number, make: (index: number) => AssetPart) =>
  Array.from({ length: count }, (_, i) => make(i));
function box(
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  c: string,
  rounded = false,
) {
  return part([x, y, z], [w, h, d], c, "plastic", rounded ? "bevel" : "box");
}
function dial(x: number, y: number, z: number, r: number, d: number, c: string) {
  return part([x, y, z], [r, d, r], c, "plastic", "cylinder", { rx: Math.PI / 2 });
}
function disc(y: number, w: number, h: number, c: string, z = 0) {
  return part([0, y, z], [w, h, w], c, "plastic", "cylinder");
}
function feet(x: number, z: number, c = dark) {
  return sides.flatMap((i) => sides.map((j) => box(i * x, 0.018, j * z, 0.042, 0.036, 0.047, c)));
}

// Coordinates on the front of each casing are shared with the powered displays.
export type ScreenFace = { x: number; y: number; z: number; w: number; h: number };
export const screens: Record<string, ScreenFace> = {
  tvkayu: { x: -0.045, y: 0.242, z: 0.182, w: 0.388, h: 0.3 },
  tvkelinci: { x: 0, y: 0.256, z: 0.215, w: 0.467, h: 0.324 },
  layar24: { x: 0, y: 0.279, z: 0.049, w: 0.534, h: 0.288 },
  layar27: { x: 0, y: 0.305, z: 0.055, w: 0.618, h: 0.344 },
  layarlebar: { x: 0, y: 0.303, z: 0.056, w: 1.008, h: 0.348 },
  tvmodern: { x: 0, y: 0.337, z: 0.059, w: 0.812, h: 0.44 },
  tvmewah: { x: 0, y: 0.471, z: 0.062, w: 1.29, h: 0.709 },
};
function flat(id: string, trim: string, footWidth: number, depth: number) {
  const { w, h, z, y } = screens[id]!;
  const pale = trim === white;
  const side = pale ? silver : steel;
  return [
    box(0, 0.014, 0, footWidth, 0.028, depth, trim, true),
    box(0, y * 0.48, -0.037, footWidth * 0.26, y * 0.95, 0.058, side, true),
    box(0, y, -0.022, w * 0.55, h * 0.62, 0.105, trim, true),
    box(0, y, z - 0.038, w + 0.038, h + 0.036, 0.06, trim, true),
    box(0, y, z - 0.006, w, h, 0.009, id.startsWith("tv") ? "#9baab9" : glass),
    ...row(12, (i) =>
      box(
        0,
        y + ((i + 0.5) / 12 - 0.5) * h,
        z - 0.0016,
        w,
        h / 12 + 0.0001,
        0.001,
        id.startsWith("tv")
          ? [
              "#899aaa",
              "#91a0b0",
              "#98a6b6",
              "#9eacba",
              "#a7b2bf",
              "#aebac6",
              "#b8c2cc",
              "#c1cbd3",
              "#cad3dc",
              "#d5dfe6",
              "#dee7ec",
              "#edf3f8",
            ][i]!
          : [
              "#293649",
              "#2c394d",
              "#313d51",
              "#354257",
              "#37445a",
              "#3b485f",
              "#404d65",
              "#435168",
              "#47556c",
              "#4c5b72",
              "#536279",
              "#57667c",
            ][i]!,
      ),
    ),

    box(0, y - h / 2 - 0.009, z - 0.007, w * 0.09, 0.006, 0.005, id === "tvmewah" ? gold : silver),
    ...row(8, (i) =>
      box((i - 3.5) * w * 0.048, y + h * 0.22, -0.076, w * 0.025, 0.027, 0.004, dark),
    ),
    ...sides.map((i) => box(i * w * 0.36, y - h * 0.33, z - 0.069, w * 0.12, 0.016, 0.006, side)),
    ...(id === "layarlebar"
      ? sides.map((i) => box(i * 0.3, 0.168, -0.05, 0.237, 0.013, 0.012, sky))
      : []),
    ...(id === "tvmewah" ? [box(0, 0.026, 0.157, footWidth * 0.89, 0.009, 0.01, gold)] : []),
  ];
}
const woodTV = [
  ...feet(0.207, 0.12, "#613526"),
  part([0, 0.237, -0.01], [0.556, 0.411, 0.327], "#8c4b34", "wood"),
  box(0, 0.241, 0.146, 0.529, 0.38, 0.039, "#e3b77a", true),
  box(-0.045, 0.242, 0.165, 0.407, 0.334, 0.026, dark, true),
  box(-0.045, 0.242, 0.177, 0.389, 0.301, 0.006, "#3e5260", true),
  ...[0.283, 0.36].flatMap((y) => [
    dial(0.206, y, 0.17, 0.064, 0.012, dark),
    dial(0.206, y, 0.175, 0.042, 0.008, gold),
  ]),
  ...row(7, (i) => box(0.206, 0.105 + i * 0.019, 0.168, 0.068, 0.01, 0.006, "#653a29")),
  ...row(6, (i) => box(0.278, 0.217, 0.066 - i * 0.031, 0.003, 0.187, 0.012, "#512e25")),
];
const bunny = [
  box(0, 0.023, 0, 0.325, 0.046, 0.279, dark, true),
  part([0, 0.251, -0.008], [0.552, 0.442, 0.398], pink, "plastic", "coach"),
  box(0, 0.256, 0.184, 0.514, 0.37, 0.042, "#ff70af", true),
  box(0, 0.256, 0.205, 0.474, 0.334, 0.015, "#73dac7", true),
  ...row(8, (i) =>
    box(
      0,
      0.118 + i * 0.039,
      0.213,
      0.46,
      0.04,
      0.003,
      ["#70dac3", "#7ee1c1", "#92e9c3", "#a5efbe", "#b1f3bf", "#c3f8bb", "#dcf9b9", "#effdb5"][i]!,
    ),
  ),
  ...sides.flatMap((i) => [
    part([i * 0.061, 0.532, -0.037], [0.056, 0.195, 0.046], white, "plastic", "sphere", {
      rz: -i * 0.19,
    }),
    part([i * 0.061, 0.54, -0.018], [0.024, 0.13, 0.011], "#ffadd3", "plastic", "sphere", {
      rz: -i * 0.19,
    }),
    ...row(4, (k) => box(i * 0.276, 0.269, 0.075 - k * 0.044, 0.005, 0.091, 0.021, "#ffafd5")),
    dial(0.184 * i, 0.068, 0.199, 0.023, 0.014, white),
  ]),
  box(0, 0.228, -0.202, 0.27, 0.161, 0.021, "#cc226e", true),
];

export const timers: Record<string, ScreenFace & { color: string }> = {
  panelhitam: { x: 0, y: 0.35, z: 0.047, w: 1.1, h: 0.61, color: "#ffdf44" },
  panelhijau: { x: 0, y: 0.27, z: 0.052, w: 0.78, h: 0.427, color: "#efff64" },
  panelmini: { x: 0, y: 0.181, z: 0.139, w: 0.33, h: 0.197, color: "#54ff98" },
  panelkaki: { x: -0.042, y: 0.875, z: 0.092, w: 1.17, h: 0.644, color: "#ff9738" },
};
function timer(id: string, trim: string, depth: number, width: number, height: number) {
  const { x, y, z, w, h, color } = timers[id]!;
  return [
    box(0, y, z - depth / 2 - 0.008, width, height, depth, trim, true),
    box(x, y, z - 0.006, w, h, 0.012, dark),
    ...[-1, 1].flatMap((i) =>
      [-1, 1].map((j) => dial(x + w * 0.47 * i, y + h * 0.44 * j, z, 0.024 * h, 0.003, steel)),
    ),
    // Dim seven-segment numerals on the idle panel. The live counter covers these when on.
    ...[-0.17, 0.17].flatMap((mid, j) => [
      ...[-0.31, 0.31, ...(j === 0 ? [0] : [])].map((n) =>
        box(x + mid * h, y + n * h, z, h * 0.24, h * 0.059, 0.002, color),
      ),
      ...sides.flatMap((i) =>
        sides
          .filter((k) => !(i > 0 && k > 0 && !j))
          .map((k) =>
            box(x + (mid + i * 0.123) * h, y + k * h * 0.155, z, h * 0.063, h * 0.26, 0.002, color),
          ),
      ),
    ]),
  ];
}
const panelkaki = [
  ...timer("panelkaki", white, 0.17, 1.347, 0.75),
  ...sides.flatMap((i) =>
    sides.map((j) =>
      part([0.527 * i, 0.27643, 0.105 * j], [0.033, 0.583, 0.034], silver, "metal", "cylinder", {
        rx: -0.363 * j,
        rz: i * 0.13,
      }),
    ),
  ),
  dial(0.602, 0.983, 0.086, 0.06, 0.02, mint),
  dial(0.602, 0.876, 0.086, 0.06, 0.02, gold),
];
const panelmini = [
  ...timer("panelmini", white, 0.195, 0.376, 0.249),
  box(0, 0.033, 0, 0.324, 0.066, 0.28, silver, true),
  box(0, 0.135, -0.076, 0.324, 0.213, 0.12, white, true),
  box(0, 0.033, 0.141, 0.056, 0.012, 0.005, steel),
];

function keys(x: number, y: number, z: number, gap: number, flat = false) {
  return row(12, (i) => {
    const u = ((i % 3) - 1) * gap,
      v = (Math.floor(i / 3) - 1.5) * gap;
    const c = i === 11 ? "#ff795d" : flat ? steel : silver;
    return flat
      ? box(x + u, y, z + v, 0.79 * gap, 0.013, 0.78 * gap, c)
      : box(x + u, y - v, z, 0.79 * gap, 0.78 * gap, 0.012, c);
  });
}
const office = [
  box(0, 0.042, 0, 0.305, 0.084, 0.31, dark, true),
  box(0.053, 0.085, -0.096, 0.123, 0.008, 0.048, "#8db8b3"),
  ...keys(0.061, 0.09, 0.025, 0.041, true),
  box(-0.084, 0.119, 0, 0.064, 0.036, 0.23, steel, true),
  ...sides.map((i) => box(-0.084, 0.101, i * 0.11, 0.09, 0.068, 0.078, steel, true)),
  ...row(6, (i) => box(0.016 + i * 0.016, 0.091, -0.099, 0.009, 0.004, 0.014, dark)),
];
function handset(x: number, y: number, z: number, c: string) {
  return [
    box(x, y, z, 0.057, 0.318, 0.062, c, true),
    ...sides.map((i) => box(x, y + i * 0.144, z - 0.008, 0.096, 0.096, 0.092, c, true)),
    box(x - 0.024, y - 0.259, z - 0.047, 0.011, 0.153, 0.011, c),
    box(x + 0.054, y - 0.258, z - 0.047, 0.011, 0.152, 0.011, c),
    part([x + 0.015, y - 0.335, z - 0.047], [0.079, 0.08, 0.079], c, "rubber", "arch", {
      rz: Math.PI,
    }),
  ];
}
const telbiru = [
  box(0, 0.352, -0.064, 0.438, 0.556, 0.062, silver, true),
  box(0, 0.347, -0.003, 0.396, 0.513, 0.087, "#325793", true),
  box(0.071, 0.315, 0.044, 0.166, 0.304, 0.016, "#234067"),
  box(0.061, 0.54, 0.044, 0.189, 0.036, 0.014, dark),
  box(0.071, 0.421, 0.054, 0.129, 0.047, 0.009, "#84acae"),
  ...keys(0.071, 0.285, 0.058, 0.046),
  ...handset(-0.119, 0.375, 0.056, dark),
];
const telmint = [
  box(0, 0.213, 0, 0.464, 0.426, 0.45, mint, true),
  box(0, 0.197, 0.218, 0.39, 0.296, 0.021, white),
  box(0, 0.434, 0, 0.467, 0.058, 0.456, white, true),
  box(0, 0.934, -0.06, 0.388, 0.96, 0.302, mint, true),
  box(0, 1.446, -0.068, 0.32, 0.143, 0.233, white, true),
  ...sides.map((i) => dial(i * 0.078, 1.463, 0.064, 0.072, 0.053, dark)),
  box(0, 0.723, 0.092, 0.273, 0.216, 0.02, white, true),
  box(0, 0.758, 0.112, 0.15, 0.037, 0.029, dark),
  dial(0.042, 1.156, 0.103, 0.247, 0.031, white),
  dial(0.042, 1.156, 0.122, 0.186, 0.015, "#438678"),
  dial(0.042, 1.156, 0.135, 0.092, 0.022, silver),
  ...row(9, (i) =>
    dial(
      0.042 + 0.074 * Math.cos(i * 0.66),
      1.156 + 0.074 * Math.sin(i * 0.66),
      0.131,
      0.025,
      0.016,
      white,
    ),
  ),
  ...handset(-0.158, 1.117, 0.152, "#3f998f"),
  box(0.03, 0.218, 0.227, 0.074, 0.032, 0.005, steel),
];
const acsejuk = [
  box(0, 0.22, -0.017, 1.266, 0.44, 0.246, white, true),
  box(0, 0.283, 0.096, 1.206, 0.256, 0.07, "#e5edf5", true),
  box(0, 0.085, 0.108, 1.115, 0.105, 0.052, dark),
  ...row(3, (i) => box(0, 0.048 + i * 0.034, 0.135, 1.103, 0.012, 0.008, silver)),
  ...row(11, (i) => box(-0.5 + i * 0.1, 0.086, 0.129, 0.013, 0.095, 0.012, steel)),
  box(0.466, 0.233, 0.129, 0.158, 0.069, 0.011, glass, true),
  box(0, 0.309, 0.131, 0.091, 0.017, 0.007, silver),
];
const camera = [
  box(0, 0.086, -0.023, 0.19, 0.172, 0.255, dark, true),
  box(0.104, 0.092, -0.036, 0.068, 0.115, 0.161, steel, true),
  dial(0, 0.089, 0.105, 0.157, 0.131, steel),
  dial(0, 0.089, 0.161, 0.167, 0.058, dark),
  dial(0, 0.089, 0.19, 0.118, 0.011, "#264261"),
  dial(0, 0.089, 0.197, 0.072, 0.005, "#3c77a8"),
  dial(-0.014, 0.104, 0.199, 0.019, 0.002, sky),
  box(0, 0.188, 0.046, 0.049, 0.063, 0.04, steel),
  box(0, 0.226, 0.032, 0.046, 0.044, 0.209, dark, true),
  part([-0.056, 0.223, 0.105], [0.061, 0.17, 0.061], steel, "fabric", "cylinder", {
    rx: Math.PI / 2,
  }),
  box(0, 0.127, -0.17, 0.118, 0.068, 0.057, steel, true),
  box(0, 0.127, -0.199, 0.082, 0.046, 0.002, dark),
  box(0.116, 0.095, 0.049, 0.02, 0.017, 0.01, "#bf302d"),
];
const pcrgb = [
  ...feet(0.117, 0.238),
  box(0, 0.356, -0.011, 0.316, 0.652, 0.55, dark, true),
  box(0, 0.362, 0.268, 0.285, 0.604, 0.025, "#302b45"),
  ...["#4847d8", "#ad39cc", "#ec31be"].flatMap((c, i) => {
    const y = 0.166 + i * 0.194;
    return [
      dial(0, y, 0.277, 0.184, 0.013, c),
      dial(0, y, 0.284, 0.142, 0.009, "#492b7d"),
      dial(0, y, 0.289, 0.057, 0.004, c),
      part([0, y, 0.29], [0.163, 0.163, 0.163], "#fbb0ff", "plastic", "rim"),
    ];
  }),
  ...sides.flatMap((i) => [
    box(0.158 * i, 0.353, -0.022, 0.009, 0.561, 0.426, glass),
    ...row(5, (j) => box(0.163 * i, 0.493 - j * 0.057, -0.127, 0.003, 0.014, 0.146, dark)),
    box(i * 0.164, 0.348, 0.164, 0.002, 0.513, 0.009, "#ce37df"),
  ]),
];
const pcputih = [
  ...feet(0.117, 0.231),
  box(0, 0.348, 0, 0.308, 0.628, 0.529, white, true),
  box(0, 0.352, 0.262, 0.093, 0.608, 0.03, dark),
  box(-0.045, 0.352, 0.276, 0.009, 0.597, 0.006, sky),
  ...sides.map((i) => box(i * 0.155, 0.356, 0, 0.008, 0.51, 0.443, "#dde7f5")),
  box(0, 0.664, -0.018, 0.19, 0.006, 0.294, steel),
  ...row(7, (i) => box(0, 0.668, -0.142 + i * 0.04, 0.169, 0.003, 0.012, dark)),
];
const pcwild = [
  ...feet(0.091, 0.186),
  box(0, 0.288, -0.008, 0.264, 0.517, 0.456, dark, true),
  ...row(3, (i) => box(0, 0.505 - i * 0.059, 0.218, 0.234, 0.046, 0.023, steel)),
  box(0, 0.498, 0.233, 0.177, 0.009, 0.009, dark),
  ...row(6, (i) => box(0, 0.082 + i * 0.034, 0.222, 0.216, 0.02, 0.023, "#31374b")),
  dial(0.079, 0.323, 0.222, 0.035, 0.016, silver),
  box(0.129, 0.295, 0, 0.01, 0.407, 0.384, "#32384b"),
];
const washer = [
  ...feet(0.29, 0.304),
  box(0, 0.449, -0.037, 0.761, 0.839, 0.751, white, true),
  box(0, 0.778, 0.334, 0.75, 0.127, 0.042, dark, true),
  box(-0.234, 0.779, 0.361, 0.216, 0.086, 0.03, silver, true),
  dial(-0.007, 0.777, 0.366, 0.082, 0.035, silver),
  box(0.206, 0.78, 0.354, 0.181, 0.061, 0.006, glass),
  ...sides.map((i) => dial(0.329, 0.776 + i * 0.024, 0.363, 0.023, 0.011, white)),
  dial(0, 0.393, 0.334, 0.565, 0.056, silver),
  dial(0, 0.393, 0.382, 0.491, 0.049, "#394f67"),
  dial(0, 0.393, 0.407, 0.402, 0.008, "#53cde5"),
  part([0, 0.393, 0.404], [0.46, 0.46, 0.46], "#bde7f9", "metal", "rim"),
  dial(0.065, 0.487, 0.412, 0.051, 0.004, "#beeef4"),
  dial(0.095, 0.458, 0.412, 0.022, 0.004, white),
];
const copier = [
  ...feet(0.285, 0.27),
  box(0, 0.412, 0, 0.698, 0.76, 0.68, white, true),
  box(0, 0.882, -0.088, 0.768, 0.184, 0.522, dark, true),
  box(0, 0.981, -0.077, 0.735, 0.054, 0.517, silver, true),
  box(0, 0.972, -0.079, 0.567, 0.061, 0.388, white),
  box(0, 0.806, 0.238, 0.718, 0.134, 0.218, steel, true),
  box(0.106, 0.807, 0.345, 0.21, 0.077, 0.013, dark),
  ...keys(-0.193, 0.805, 0.351, 0.029),
  ...row(3, (i) => box(0.261 + i * 0.029, 0.813, 0.354, 0.019, 0.02, 0.016, i === 0 ? mint : gold)),
  ...[0.157, 0.332, 0.511, 0.675].flatMap((y, i) => [
    box(0, y, 0.341, 0.619, 0.145, 0.033, i === 3 ? dark : silver),
    box(0, y + 0.038, 0.36, 0.375, 0.026, 0.016, steel),
  ]),
  ...sides.flatMap((i) => [
    box(0.367 * i, 0.589, 0, 0.05, 0.181, 0.45, steel),
    box(0.394 * i, 0.518, 0, 0.121, 0.039, 0.437, dark),
  ]),
];
const water = [
  box(0, 0.506, 0, 0.459, 1.012, 0.431, white, true),
  box(0, 0.277, 0.211, 0.383, 0.43, 0.032, "#dae2eb", true),
  box(0, 0.731, 0.213, 0.366, 0.35, 0.013, "#93b9d1"),
  box(0, 0.558, 0.21, 0.378, 0.038, 0.048, silver),
  ...sides.map((i) =>
    box(0.091 * i, 0.803, 0.219, 0.069, 0.125, 0.03, i > 0 ? "#438eef" : "#f1525f", true),
  ),
  disc(1.013, 0.323, 0.078, silver),
  disc(1.068, 0.241, 0.09, "#316ad8"),
  disc(1.263, 0.352, 0.343, "#4ebbf5"),
  disc(1.435, 0.342, 0.04, "#97e5ff"),
  ...[1.133, 1.182, 1.358].map((y) => disc(y, 0.367, 0.028, "#80dfff")),
  box(-0.086, 1.268, 0.158, 0.019, 0.136, 0.022, "#c2f2ff"),
];
export const electronicParts: Record<string, AssetPart[]> = {
  tvkayu: woodTV,
  tvkelinci: bunny,
  tvmodern: flat("tvmodern", dark, 0.286, 0.243),
  tvmewah: flat("tvmewah", dark, 0.482, 0.321),
  layar24: flat("layar24", white, 0.297, 0.209),
  layar27: flat("layar27", dark, 0.29, 0.221),
  layarlebar: flat("layarlebar", dark, 0.376, 0.264),
  panelhitam: timer("panelhitam", steel, 0.089, 1.19, 0.7),
  panelhijau: timer("panelhijau", "#88cf32", 0.099, 0.9, 0.54),
  panelmini,
  panelkaki,
  telmint,
  telbiru,
  telkantor: office,
  acsejuk,
  kameravideo: camera,
  pcrgb,
  pcputih,
  pcwild,
  mesincuci: washer,
  fotokopi: copier,
  dispenser: water,
};
