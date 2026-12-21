import type { AssetPart } from "@/game/assets/parts";
import { part } from "./decor-part";
import {
  across,
  box,
  brass,
  chrome,
  front,
  oak,
  porcelain,
  roll,
  sides,
  steel,
  vase,
} from "./bath-details";

const mint = "#80ddbf";
const cream = "#fff0cf";
const gold = "#f7bd3b";
const honey = "#d79a5d";

function dispenser(shampoo: boolean): AssetPart[] {
  return [
    box(0, 0.091, -0.095, 0.139, 0.158, 0.028, chrome, "metal"),
    part([0, 0.016, 0], [0.23, 0.032, 0.215], steel, "metal"),
    part([0, 0.067, 0.005], [0.201, 0.206, 0.3], chrome, "metal", "rim", front),
    part(
      [0, 0.147, 0.011],
      [0.158, 0.23, 0.156],
      shampoo ? "#ff9944" : porcelain,
      "plastic",
      "coach",
    ),
    part([0, 0.154, 0.091], [0.106, 0.095, 0.009], shampoo ? cream : "#9f603d", "paint"),
    box(0, 0.171, 0.097, 0.064, 0.013, 0.004, shampoo ? honey : cream),
    box(0, 0.139, 0.097, 0.038, 0.009, 0.004, shampoo ? honey : cream),
    part([0, 0.281, 0.011], [0.098, 0.068, 0.09], "#784834", "plastic", "cylinder"),
  ];
}

function towel(blue: boolean): AssetPart[] {
  const rod = blue ? chrome : brass;
  const c = blue ? "#66d7e6" : cream;
  const border = blue ? "#2872ba" : "#ecaa8b";
  return [
    ...sides.flatMap((s) => [
      part([s * 0.414, 0.816, -0.0715], [0.094, 0.052, 0.094], rod, "metal", "cylinder", front),
      part([s * 0.414, 0.816, -0.002], [0.04, 0.128, 0.04], rod, "metal", "cylinder", front),
    ]),
    part([0, 0.816, 0.05], [0.04, 0.922, 0.04], rod, "metal", "cylinder", across),
    part([0, 0.808, 0.05], [0.094, 0.631, 0.094], c, "fabric", "cylinder", across),
    part([0, 0.408, 0.051], [0.631, 0.816, 0.078], c, "fabric"),
    box(0, 0.068, 0.091, 0.624, 0.037, 0.006, border, "fabric"),
    box(0, 0.11, 0.091, 0.624, 0.012, 0.006, border, "fabric"),
    part([0, 0.546, 0.09], [0.347, 0.588, 0.013], blue ? border : "#ffdcab", "fabric"),
    ...sides.map((s) =>
      part([s * 0.079, 0.389, 0.096], [0.188, 0.037, 0.003], porcelain, "fabric", "box", {
        rz: s * 0.53,
      }),
    ),
  ];
}

function folded(x: number, y: number, z: number, c: string, width = 0.414) {
  return part([x, y, z], [width, 0.086, 0.308], c, "fabric", "coach");
}

const shelf = "#f8f5e8";
export const bathStorage: Record<string, AssetPart[]> = {
  sponsmandi: [
    part([0, 0.392, -0.141], [0.098, 0.038, 0.098], chrome, "metal", "cylinder", front),
    part([0, 0.39, -0.068], [0.035, 0.123, 0.035], steel, "metal", "cylinder", front),
    part([0, 0.39, -0.008], [0.059, 0.059, 0.059], chrome, "metal", "sphere"),
    part([0, 0.31, 0], [0.105, 0.181, 0.137], porcelain, "fabric", "rim"),
    part([0, 0.149, 0.009], [0.275, 0.298, 0.263], mint, "fabric", "sphere"),
    ...Array.from({ length: 9 }, (_, i) => {
      const a = (i * 2 * Math.PI) / 9;
      return part(
        [Math.cos(a) * 0.094, 0.154 + Math.sin(a) * 0.086, 0.014 + (i % 2) * 0.061],
        [0.14, 0.135, 0.144],
        i % 2 ? "#a2edd1" : "#74d7bb",
        "fabric",
        "sphere",
      );
    }),
  ],
  sabunmandi: dispenser(false),
  sampomandi: dispenser(true),
  bebekmandi: [
    part([0, 0.1, -0.022], [0.292, 0.2, 0.344], "#ffca28", "rubber", "sphere"),
    part([0, 0.25, 0.058], [0.235, 0.233, 0.23], "#ffdc37", "rubber", "sphere"),
    part([0, 0.223, 0.158], [0.154, 0.066, 0.098], "#ff8a30", "rubber", "coach"),
    part([0, 0.142, -0.156], [0.144, 0.094, 0.096], "#ffdc37", "rubber", "sphere", { rx: 0.48 }),
    ...sides.flatMap((s) => [
      part([s * 0.069, 0.274, 0.147], [0.034, 0.044, 0.025], "#473638", "plastic", "sphere"),
      part([s * 0.068, 0.281, 0.159], [0.01, 0.013, 0.008], porcelain, "plastic", "sphere"),
      part([s * 0.126, 0.121, -0.047], [0.089, 0.118, 0.205], "#ffad24", "rubber", "sphere", {
        rx: 0.23,
      }),
    ]),
  ],
  handuksantorini: towel(true),
  handukputri: towel(false),
  gantisu: [
    box(0, 0.203, -0.116, 0.253, 0.176, 0.034, chrome, "metal"),
    ...sides.map((s) => box(s * 0.122, 0.214, -0.031, 0.022, 0.127, 0.158, steel, "metal")),
    part([0, 0.193, 0.018], [0.207, 0.221, 0.207], porcelain, "plastic", "cylinder", across),
    part([0, 0.193, 0.018], [0.062, 0.285, 0.062], chrome, "metal", "cylinder", across),
    box(0, 0.1, 0.121, 0.216, 0.2, 0.008, porcelain),
    part([0, 0.316, -0.004], [0.305, 0.039, 0.244], chrome, "metal", "bevel", { rx: 0.154 }),
    part([0, 0.274, 0.113], [0.3, 0.056, 0.023], "#96a9b5", "metal", "bevel", { rx: -0.38 }),
  ],
  rakcermin: [
    box(0, 0.536, -0.12, 0.906, 1.066, 0.035, "#bbc6bd"),
    ...[-0.442, 0.094, 0.442].map((x) => box(x, 0.538, 0, 0.03, 1.075, 0.239, shelf)),
    ...[0.021, 1.066].map((y) => part([0, y, 0], [0.957, 0.042, 0.274], shelf, "paint")),
    ...[0.369, 0.705].map((y) => box(0.263, y, 0.001, 0.338, 0.032, 0.235, shelf)),
    part([-0.172, 0.539, 0.095], [0.534, 1.008, 0.048], shelf, "paint"),
    box(-0.172, 0.539, 0.121, 0.47, 0.936, 0.012, "#aed9df", "glass"),
    ...[-0.049, 0.051].map((d, i) =>
      part(
        [-0.172, 0.68 + d, 0.128],
        [i ? 0.025 : 0.054, 0.568, 0.003],
        "#daf4f7",
        "glass",
        "box",
        { rz: -0.58 },
      ),
    ),
    part([0.043, 0.538, 0.127], [0.022, 0.196, 0.02], brass, "metal"),
    ...vase(0.26, 0.722, -0.007, "#ffbd85"),
    ...[cream, mint, "#ffd1bb"].map((c, i) =>
      part([0.266, 0.43 + i * 0.089, 0], [0.254, 0.089, 0.201], c, "fabric", "coach"),
    ),
    ...sides.flatMap((s) => [
      part(
        [0.266 + s * 0.067, 0.164, 0],
        [0.097, 0.186, 0.083],
        s > 0 ? gold : "#ffca75",
        "plastic",
        "taper",
      ),
      box(0.266 + s * 0.067, 0.058, 0, 0.059, 0.032, 0.06, shelf),
      box(0.266 + s * 0.067, 0.166, 0.044, 0.052, 0.041, 0.013, shelf),
    ]),
  ],
  gaunmandi: [
    part([0, 1.178, -0.104], [0.112, 0.047, 0.112], brass, "metal", "cylinder", front),
    part([0, 1.175, -0.045], [0.046, 0.132, 0.046], brass, "metal", "cylinder", front),
    part([0, 1.115, 0.01], [0.029, 0.146, 0.029], brass, "metal", "cylinder"),
    ...sides.flatMap((s) => [
      part([s * 0.139, 1.024, 0.009], [0.301, 0.066, 0.101], honey, "wood", "bevel", {
        rz: -s * 0.325,
      }),
      part([s * 0.3, 0.757, 0], [0.143, 0.548, 0.157], "#f3e9d9", "fabric", "coach", {
        rz: s * 0.169,
      }),
      part([s * 0.337, 0.509, 0.006], [0.154, 0.085, 0.169], porcelain, "fabric", "bevel", {
        rz: s * 0.169,
      }),
      part([s * 0.127, 0.889, 0.072], [0.11, 0.381, 0.061], porcelain, "fabric", "coach", {
        rz: s * 0.504,
      }),
    ]),
    part([0, 0.507, -0.004], [0.502, 1.014, 0.171], "#fbf3e7", "fabric", "coach"),
    part([0.04, 0.461, 0.072], [0.064, 0.895, 0.043], porcelain, "fabric", "bevel", { rz: -0.14 }),
    part([0, 0.572, 0.004], [0.515, 0.085, 0.188], "#e7d2bb", "fabric"),
    ...sides.map((s) =>
      part([s * 0.046, 0.474, 0.099], [0.051, 0.235, 0.033], "#f5e3cf", "fabric", "bevel", {
        rz: s * 0.33,
      }),
    ),
    part([0, 0.575, 0.09], [0.102, 0.085, 0.073], porcelain, "fabric", "coach"),
  ],
  rakhandukbesi: [
    ...sides.flatMap((s) => [
      box(s * 0.468, 0.112, -0.203, 0.051, 0.224, 0.034, chrome, "metal"),
      part([s * 0.468, 0.101, -0.045], [0.039, 0.326, 0.037], chrome, "metal", "box", { rx: 1.04 }),
    ]),
    part([0, 0.226, 0], [1.091, 0.044, 0.434], shelf, "metal"),
    ...foldedStack(-0.255, 0.248),
    ...roll(0.16, 0.311, 0, cream),
    ...roll(0.292, 0.311, 0, porcelain),
    ...roll(0.228, 0.423, 0, "#c6dfcd"),
  ],
  rakmandikuning: [
    ...sides.flatMap((s) =>
      sides.map((t) =>
        part([s * 0.361, 0.819, t * 0.236], [0.041, 1.638, 0.041], gold, "metal", "cylinder"),
      ),
    ),
    ...[0.128, 0.595, 1.062, 1.529].flatMap((y) => [
      box(0, y, 0, 0.708, 0.026, 0.462, "#afdae0", "glass"),
      ...sides.flatMap((s) => [
        box(0, y - 0.009, s * 0.237, 0.76, 0.054, 0.03, gold, "metal"),
        box(s * 0.361, y - 0.009, 0, 0.03, 0.054, 0.471, gold, "metal"),
      ]),
    ]),
    ...[-1, 0, 1].flatMap((i) => roll(i * 0.135, 0.205, 0, cream, "#ebba69")),
    ...foldedStack(0, 0.608),
    ...vase(-0.18, 1.075, 0, "#51b6c7"),
    ...sides.flatMap((s) => [
      part([0.153 + s * 0.084, 1.165, 0], [0.156, 0.18, 0.156], porcelain, "plastic", "cylinder"),
      part([0.153 + s * 0.084, 1.256, 0], [0.051, 0.004, 0.051], "#a7917a", "wood", "cylinder"),
    ]),
    part([-0.105, 1.652, 0.039], [0.136, 0.22, 0.124], mint, "plastic", "coach"),
    box(-0.105, 1.786, 0.039, 0.074, 0.053, 0.071, shelf),
  ],
  cucirotan: [
    box(0, 0.157, 0, 0.576, 0.052, 0.391, "#d4c9b9", "fabric"),
    ...sides.flatMap((s) => [
      box(0, 0.457, s * 0.195, 0.592, 0.658, 0.036, porcelain, "fabric"),
      box(s * 0.283, 0.457, 0, 0.035, 0.658, 0.388, "#f1ebdd", "fabric"),
      part([0, 0.804, s * 0.226], [0.055, 0.749, 0.055], honey, "wood", "cylinder", across),
      part([0, 0.762, s * 0.224], [0.614, 0.117, 0.071], cream, "fabric"),
      ...sides.map((t) =>
        part(
          [s * (0.332 + t * 0.015), 0.416, 0],
          [0.049, 0.928, 0.05],
          t > 0 ? honey : oak,
          "wood",
          "box",
          { rx: t * 0.515 },
        ),
      ),
      part([s * 0.368, 0.416, 0], [0.062, 0.02, 0.062], brass, "metal", "cylinder", across),
    ]),
  ],
};

function foldedStack(x: number, y: number) {
  return [cream, "#a8d5bc", porcelain].map((c, i) => folded(x, y + 0.043 + i * 0.086, 0, c));
}
