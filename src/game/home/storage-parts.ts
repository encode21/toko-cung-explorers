import type { AssetPart } from "@/game/assets/parts";
import { part } from "./decor-part";
import { shelfParts } from "./storage-shelves";
import { dressingParts } from "./storage-dressing";
import {
  white,
  linen,
  birch,
  teak,
  cocoa,
  gold,
  iron,
  onyx,
  lead,
  sky,
  cobalt,
  mint,
  berry,
  rose,
  blush,
  sides,
  box,
  trim,
  round,
  jar,
  posts,
  knob,
  drawer,
  heart,
  bottle,
  flowerPot,
  books,
  pile,
  portico,
} from "./storage-details";

const biskuit = [
  trim(0, 0.855, -0.045, 1.178, 1.71, 0.462, cocoa),
  trim(0, 1.626, 0, 1.247, 0.135, 0.544, "#542837"),
  box(0, 1.555, 0, 1.226, 0.07, 0.51, blush),
  box(0, 0.447, 0, 1.217, 0.069, 0.529, birch),
  ...drawer(0, 0.265, 0.203, 1.084, 0.273, berry, gold),
  ...sides.flatMap((i) => [
    box(i * 0.27, 0.982, 0.204, 0.492, 1.018, 0.044, birch),
    box(i * 0.27, 0.982, 0.229, 0.422, 0.946, 0.012, linen),
    ...[0.764, 1.205].map((y) => box(i * 0.27, y, 0.241, 0.273, 0.273, 0.017, "#c83340", 0.785)),
    knob(i * 0.096, 0.981, 0.259, cocoa),
  ]),
];
const kakao = [
  box(0, 0.81, -0.209, 0.486, 1.62, 0.077, "#542837"),
  ...sides.map((i) => box(i * 0.221, 0.798, -0.031, 0.05, 1.596, 0.391, cocoa)),
  trim(0, 1.552, 0, 0.525, 0.167, 0.477, cocoa),
  box(0, 1.468, 0, 0.527, 0.042, 0.493, blush),
  box(0, 0.176, -0.022, 0.467, 0.352, 0.431, cocoa),
  ...drawer(0, 0.173, 0.191, 0.392, 0.272, berry),
  ...[0.388, 0.746, 1.104].map((y) => trim(0, y, 0.018, 0.485, 0.064, 0.436, birch)),
];
const laguna = [
  box(0, 0.79, -0.246, 1.213, 1.58, 0.048, "#397b91"),
  ...sides.map((i) => box(0.598 * i, 0.79, 0, 0.072, 1.58, 0.536, mint)),
  ...[0.071, 0.565, 1.048, 1.544].map((y) => box(0, y, 0, 1.262, 0.079, 0.537, "#82c7cd")),
  ...[0.112, 0.605, 1.088].flatMap((y, i) => [
    ...Array.from({ length: 4 }, (_, j) =>
      jar(i % 2 ? 0.275 : -0.275, y + 0.041 * j, 0.012, 0.349, 0.04, j % 2 ? "#c4dadb" : white),
    ),
    ...sides.flatMap((s) => [
      jar((i % 2 ? -0.285 : 0.285) + s * 0.11, y, 0.05, 0.179, 0.185, i % 2 ? sky : linen),
      jar((i % 2 ? -0.285 : 0.285) + s * 0.11, y + 0.184, 0.05, 0.156, 0.005, teak),
    ]),
  ]),
  ...sides.map((i) => box(i * 0.042, 0.796, 0.244, 0.063, 1.436, 0.049, mint)),
  ...sides.map((i) => knob(i * 0.065, 0.727, 0.26, gold)),
];
const pelangi = [
  ...posts(0.577, 0.243, 0.138, white),
  trim(0, 0.387, 0, 1.39, 0.62, 0.582, blush),
  ...sides.flatMap((i) => [
    trim(i * 0.333, 0.306, 0.293, 0.592, 0.309, 0.032, "#e285c5"),
    ...heart(i * 0.33, 0.307, 0.314, 0.092, white),
    ...drawer(i * 0.333, 0.562, 0.271, 0.614, 0.158, rose),
  ]),
  ...[sky, "#ffe478", rose].map((c, i) => box(0, 0.661 + i * 0.035, 0, 1.4, 0.035, 0.641, c)),
  box(0, 1.087, -0.246, 1.268, 1.279, 0.063, "#ff93bd"),
  round(0, 1.37, -0.246, 1.262, 1.228, 0.065, "#ff93bd"),
  ...portico(1.34, 1.366, 0.437, white),
  ...[0.747, 1.114, 1.494].map((y) => box(0, y, -0.028, 1.268, 0.061, 0.413, white)),
  ...books(-0.22, 1.144, 0, 7, 1, 0.274),
  ...bottle(0.251, 1.144, 0.022, rose),
  ...bottle(0.399, 1.144, 0.022, sky, 0.242),
  ...pile(0.316, 0.778, 0.045, rose),
  ...flowerPot(-0.381, 0.778, 0.061, white, true, 0.682),
  ...sides.flatMap((i) => bottle(i * 0.249, 1.525, 0.041, white, 0.202)),
  ...heart(0, 1.729, 0.051, 0.227, white),
];
const ombak = [
  trim(0, 0.202, -0.046, 2.04, 0.404, 0.495, white),
  ...[-0.75, -0.25, 0.25, 0.75].flatMap((x) => drawer(x, 0.209, 0.22, 0.47, 0.346, sky, white)),
  trim(0, 0.449, 0, 2.041, 0.092, 0.599, white),
  ...Array.from({ length: 12 }, (_, i) =>
    box(i * 0.17 - 0.934, 0.493, 0, 0.075, 0.009, 0.55, cobalt),
  ),
  ...flowerPot(-0.812, 0.497, 0, cocoa, true, 0.85),
  part([0.775, 0.567, -0.047], [0.353, 0.154, 0.391], cobalt, "fabric", "coach", { ry: -0.21 }),
];
const samudra = [
  trim(0, 0.513, -0.035, 0.969, 1.026, 0.42, white),
  ...[0.207, 0.514, 0.821].flatMap((y) => drawer(0, y, 0.184, 0.899, 0.297, cobalt, white)),
];
const manis = [
  ...posts(0.328, 0.171, 0.155, blush),
  box(0, 0.642, -0.042, 0.81, 1.076, 0.422, white),
  ...[0.304, 0.643, 0.981].flatMap((y) => [
    trim(0, y, 0.182, 0.737, 0.303, 0.046, rose),
    ...heart(0, y, 0.216, 0.125, white),
  ]),
];
const labu = [
  trim(0, 0.612, -0.051, 0.812, 1.224, 0.444, "#513a52"),
  ...[0.342, 0.843].flatMap((y, i) => [
    trim(0, y, 0.189, 0.715, 0.475, 0.05, i ? gold : "#f58838"),
    round(0, y, 0.23, 0.106, 0.106, 0.065, iron),
  ]),
  ...[-0.254, 0, 0.254].map((x) => box(x, 1.116, 0.209, 0.17, 0.17, 0.025, iron, 0.785)),
];
function sideboard(variant: "left" | "right" | "center") {
  const drawers = variant === "left" ? -0.657 : variant === "right" ? 0.657 : 0;
  return [
    ...posts(0.891, 0.175, 0.271, cocoa, 0.076, 0.076),
    trim(0, 0.537, -0.039, 2.068, 0.559, 0.442, "#8e4c2e"),
    trim(0, 0.789, 0, 2.085, 0.081, 0.532, teak),
    ...[-0.657, 0, 0.657].flatMap((x) =>
      x === drawers
        ? [0.343, 0.505, 0.667].flatMap((y) => drawer(x, y, 0.194, 0.623, 0.153, "#ba7143", cocoa))
        : [
            box(x, 0.504, 0.192, 0.608, 0.473, 0.045, teak),
            box(x, 0.504, 0.217, 0.533, 0.403, 0.015, "#b1693b"),
            box(x + Math.sign(drawers - x) * 0.217, 0.504, 0.24, 0.023, 0.144, 0.023, cocoa),
          ],
    ),
  ];
}
function hamper(c: string, top: string) {
  return [
    trim(0, 0.421, -0.014, 0.54, 0.668, 0.454, c),
    trim(0, 0.799, 0, 0.67, 0.102, 0.563, top),
    box(0, 0.441, 0.219, 0.42, 0.49, 0.029, cocoa),
    box(0, 0.441, 0.236, 0.391, 0.446, 0.019, c),
    box(0, 0.596, 0.254, 0.163, 0.035, 0.028, linen),
    ...sides.flatMap((i) => [
      part([i * 0.287, 0.381, -0.009], [0.031, 0.851, 0.035], linen, "metal", "box", { rx: 0.516 }),
      part([i * 0.292, 0.381, 0.009], [0.031, 0.851, 0.035], white, "metal", "box", { rx: -0.516 }),
      ...sides.map((j) => box(i * 0.29, 0.039, j * 0.201, 0.071, 0.078, 0.081, iron)),
    ]),
  ];
}
const susun = [
  ...[-0.576, 0, 0.576].flatMap((x) => [
    box(x, 0.28, -0.036, 0.567, 0.559, 0.454, cocoa),
    ...drawer(x, 0.279, 0.211, 0.53, 0.526, teak, cocoa),
  ]),
  box(0.576, 0.852, -0.036, 0.567, 0.576, 0.454, cocoa),
  ...drawer(0.576, 0.852, 0.211, 0.53, 0.53, teak, cocoa),
  ...books(-0.132, 0.56, 0, 5, 3, 0.344),
  ...pile(-0.601, 0.56, 0.048, gold),
];
const memo = [
  trim(0, 0.259, -0.045, 1.132, 0.518, 0.419, cocoa),
  ...sides.flatMap((i) => drawer(i * 0.27, 0.253, 0.18, 0.51, 0.409, teak, gold)),
  box(0, 1.149, -0.143, 1.124, 1.41, 0.16, teak),
  box(0, 1.308, -0.052, 0.947, 0.916, 0.055, cocoa),
  ...[-0.256, 0, 0.257].flatMap((x, i) => [
    box(
      x,
      1.44 - i * 0.149,
      -0.013,
      0.223,
      0.31,
      0.014,
      [linen, blush, "#e4ecaf"][i]!,
      i % 2 ? 0.087 : -0.095,
    ),
    knob(x, 1.552 - i * 0.149, 0, berry),
    ...[0, 1, 2].map((j) => box(x, 1.429 - i * 0.149 - j * 0.047, 0, 0.139, 0.009, 0.01, teak)),
  ]),
  ...[0.531, 1.819].map((y) => trim(0, y, -0.017, 1.142, 0.065, 0.452, birch)),
  ...pile(-0.206, 0.564, 0),
  ...bottle(0.306, 0.564, 0.102, white),
];
const rempah = [
  ...posts(0.476, 0.179, 0.214, cocoa),
  box(0, 0.916, -0.201, 1.059, 1.732, 0.064, cocoa),
  ...sides.map((i) => box(i * 0.511, 0.943, -0.026, 0.079, 1.732, 0.417, teak)),
  ...[0.176, 0.53, 1.106, 1.767].map((y) => trim(0, y, -0.02, 1.112, 0.068, 0.437, teak)),
  ...sides.flatMap((i) => drawer(i * 0.239, 0.349, 0.151, 0.463, 0.278, birch, cocoa)),
  ...[0.564, 1.14].flatMap((y, k) =>
    [mint, linen, berry, "#558f69", gold].flatMap((c, i) =>
      bottle((i - 2) * 0.177, y, 0.042, c, 0.27 + ((i + k) % 3) * 0.079),
    ),
  ),
  ...sides.map((i) => box(0.037 * i, 1.142, 0.173, 0.055, 1.242, 0.059, teak)),
];
const roadster = [
  trim(0, 0.426, -0.063, 1.56, 0.794, 0.477, berry),
  box(0, 0.063, -0.017, 1.338, 0.126, 0.421, iron),
  trim(0, 0.817, -0.028, 1.611, 0.126, 0.538, "#71cace"),
  ...sides.flatMap((i) => [
    round(i * 0.53, 0.514, 0.172, 0.407, 0.407, 0.113, iron),
    round(i * 0.53, 0.514, 0.234, 0.345, 0.345, 0.038, linen),
    round(i * 0.53, 0.514, 0.255, 0.259, 0.259, 0.021, white),
    round(i * 0.605, 0.246, 0.201, 0.121, 0.101, 0.038, gold),
  ]),
  trim(0, 0.377, 0.209, 0.64, 0.326, 0.075, iron),
  ...[0, 1, 2, 3].map((i) => box(0, 0.277 + i * 0.069, 0.251, 0.55, 0.023, 0.038, white)),
  trim(0, 0.136, 0.206, 1.317, 0.084, 0.192, linen),
  knob(0, 0.653, 0.217, white),
];
const salon = [
  trim(0, 0.298, -0.039, 1.438, 0.596, 0.466, sky),
  trim(0, 0.583, -0.016, 1.485, 0.109, 0.49, white),
  trim(0, 0.494, 0.018, 1.489, 0.064, 0.5, berry),
  ...drawer(0, 0.274, 0.205, 1.313, 0.363, white, iron),
];
const jukebox = [
  trim(0, 0.531, -0.045, 1.478, 1.062, 0.438, berry),
  trim(0, 0.925, 0, 1.468, 0.258, 0.529, "#c32949"),
  trim(0, 1.044, 0, 1.393, 0.07, 0.49, white),
  box(0, 0.404, 0.193, 0.974, 0.665, 0.048, iron),
  ...sides.flatMap((i) => [
    round(i * 0.561, 0.915, 0.24, 0.147, 0.147, 0.054, linen),
    round(i * 0.561, 0.915, 0.262, 0.08, 0.08, 0.014, gold),
    ...[0.41, 0.59].flatMap((y) => [
      round(i * 0.595, y, 0.21, 0.191, 0.191, 0.06, onyx),
      round(i * 0.595, y, 0.245, 0.097, 0.097, 0.019, lead),
    ]),
  ]),
  ...books(0, 0.133, 0.163, 11, 4, 0.279),
  box(0, 0.446, 0.222, 0.941, 0.052, 0.077, white),
  ...[0.788, 0.97].map((y) => trim(0, y, 0.244, 0.796, 0.039, 0.033, linen)),
];
const sonora = [
  trim(0, 0.173, -0.014, 1.719, 0.346, 0.512, iron),
  box(0, 0.284, 0.244, 1.747, 0.022, 0.028, gold),
  ...sides.flatMap((i) => [
    trim(i * 1.018, 0.587, -0.049, 0.409, 1.173, 0.457, onyx),
    box(i * 1.018, 0.129, 0.18, 0.409, 0.049, 0.02, gold),
    ...[0.408, 0.877].flatMap((y) => [
      round(i * 1.018, y, 0.187, 0.329, 0.329, 0.058, lead),
      round(i * 1.018, y, 0.217, 0.288, 0.288, 0.048, iron),
      round(i * 1.018, y, 0.244, 0.166, 0.166, 0.026, onyx),
    ]),
  ]),
];
export const storageParts: Record<string, AssetPart[]> = {
  ...shelfParts,
  ...dressingParts,
  biskuit,
  kakao,
  laguna,
  pelangi,
  ombak,
  samudra,
  manis,
  labu,
  kayuatur: sideboard("left"),
  kayutengah: sideboard("center"),
  kayusisi: sideboard("right"),
  susun,
  memo,
  rempah,
  roadster,
  salon,
  jukebox,
  sonora,
  lipatcokelat: hamper(cocoa, white),
  lipatzaitun: hamper("#7e8c42", linen),
  lipatnila: hamper("#31a7ab", birch),
};
