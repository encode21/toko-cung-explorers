import type { AssetPart } from "@/game/assets/parts";
import { part } from "./decor-part";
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
  sides,
  box,
  trim,
  round,
  jar,
  posts,
  knob,
  books,
  pile,
  flowerPot,
  bottle,
  clock,
  portico,
} from "./storage-details";

// Each set of floating shelves has its back edge at -depth / 2, even if a shelf is offset.
const bening = [
  ...[0, 0.402, 0.804].flatMap((y) => [
    trim(0, y + 0.024, 0, 1.42, 0.048, 0.32, "#eee9df"),
    ...sides.map((i) => box(i * 0.54, y + 0.056, -0.13, 0.071, 0.112, 0.06, linen)),
  ]),
  ...books(-0.31, 0.048, 0, 7, 5),
  ...books(0.36, 0.048, 0.016, 5, 2, 0.236),
  ...pile(-0.31, 0.45, 0),
  trim(0.29, 0.517, 0, 0.39, 0.13, 0.235, "#ffb974"),
  box(0.29, 0.54, 0.121, 0.12, 0.024, 0.009, cocoa),
  ...flowerPot(-0.367, 0.852, 0, teak, false, 0.79),
  jar(0.25, 0.852, 0.013, 0.131, 0.142, sky),
  ...[-1, 0, 1].map((i) =>
    box(0.25 + i * 0.032, 1.037, 0.016, 0.02, 0.2, 0.026, i ? gold : cobalt, -i * 0.24),
  ),
];
const provence = [
  ...[-1, 1, -1].flatMap((sign, i) => {
    const y = i * 0.39,
      x = -sign * 0.285;
    return [
      trim(x, y + 0.028, 0, 1.07, 0.056, 0.32, white),
      box(x, y + 0.048, -0.14, 1.07, 0.092, 0.04, linen),
    ];
  }),
  ...books(0.465, 0.056, 0, 5, 3),
  ...bottle(-0.02, 0.056, 0.01, berry, 0.25),
  ...pile(0.175, 0.056, 0.025, mint),
  ...[-0.56, -0.19].flatMap((x, i) => [
    trim(x, 0.587, 0, 0.246, 0.28, 0.046, i ? gold : rose),
    box(x, 0.59, 0.024, 0.2, 0.228, 0.009, white),
    round(x, 0.59, 0.034, 0.15, 0.15, 0.01, i ? sky : mint),
    box(x, 0.542, 0.041, 0.079, 0.079, 0.007, white, 0.785),
  ]),
  ...flowerPot(0.39, 0.836, 0, sky, true, 0.78),
  ...books(0.04, 0.836, 0, 3, 2),
];
const bengkel = [
  ...sides.flatMap((i) => [
    box(i * 0.672, 0.57, -0.157, 0.083, 1.14, 0.066, iron),
    ...[0.32, 0.76, 1.09].map((y) => box(i * 0.672, y, -0.12, 0.03, 0.052, 0.01, gold)),
  ]),
  ...[0, 0.414, 0.828].map((y) => trim(0, y + 0.029, 0.021, 1.84, 0.058, 0.338, "#788e89")),
  ...[-0.575, -0.24, 0.59].flatMap((x, i) => [
    trim(x, 0.167, 0.02, 0.287, 0.21, 0.24, i ? teak : birch),
    box(x, 0.173, 0.149, 0.084, 0.043, 0.021, linen),
  ]),
  ...books(0.51, 0.472, 0, 7, 2),
  ...pile(-0.34, 0.472, 0.03, gold),
  ...[-0.63, -0.45, -0.27].flatMap((x, i) => bottle(x, 0.886, 0, i ? mint : berry, 0.217)),
  ...pile(0.43, 0.886, 0, teak),
];
const makrame = [
  ...[0, 0.419, 0.838].flatMap((y, i) => [
    trim(0, y + 0.036, 0, 1.1, 0.059, 0.34, white),
    ...sides.flatMap((s) => [
      jar(s * 0.433, y, -0.06, 0.096, 0.11, linen),
      jar(s * 0.433, y, 0.081, 0.096, 0.11, linen),
      ...flowerPot(s * 0.22, y + 0.066, 0.015, i % 2 ? teak : iron, i === 2, 0.7),
    ]),
  ]),
  ...sides.flatMap((i) => [
    box(i * 0.433, 0.5, -0.14, 0.034, 0.986, 0.039, linen),
    box(i * 0.433, 0.488, 0.081, 0.034, 0.955, 0.039, white),
    box(i * 0.323, 1.116, -0.137, 0.041, 0.464, 0.04, white, i * 0.517),
    part([i * 0.322, 1.117, -0.026], [0.037, 0.508, 0.037], linen, "fabric", "box", {
      rx: -0.52,
      rz: i * 0.46,
    }),
    round(i * 0.212, 1.303, -0.143, 0.1, 0.1, 0.054, birch),
  ]),
];
const ceruk = [
  box(0, 0.304, -0.135, 1.74, 0.608, 0.04, white),
  ...[0.037, 0.571].map((y) => box(0, y, 0.006, 1.74, 0.074, 0.298, iron)),
  ...sides.map((i) => box(i * 0.834, 0.304, 0.006, 0.072, 0.465, 0.298, iron)),
  trim(0, 0.304, 0.006, 0.476, 0.477, 0.298, iron),
  knob(0.14, 0.304, 0.154 - 0.019, lead),
  ...books(0.55, 0.074, 0.018, 4, 3, 0.359),
  trim(-0.53, 0.232, 0, 0.321, 0.316, 0.044, "#39557b"),
  round(-0.53, 0.232, 0.025, 0.198, 0.198, 0.016, linen),
  round(-0.53, 0.232, 0.038, 0.132, 0.132, 0.014, sky),
];

// The black bookcase alternates solid storage with through-openings.
const botani = [
  ...posts(0.699, 0.2, 2.1, iron, 0.036),
  ...[-0.292, 0.292].flatMap((x) => [
    box(x, 1.05, -0.205, 0.032, 2.1, 0.031, iron),
    box(x, 1.05, 0.204, 0.032, 2.1, 0.031, iron),
  ]),
  ...[0.045, 0.827, 1.758, 2.063].map((y) => box(0, y, 0, 1.43, 0.048, 0.445, iron)),
  ...sides.flatMap((i) => [
    box(i * 0.501, 0.438, 0, 0.398, 0.743, 0.415, onyx),
    box(i * 0.501, 1.511, 0, 0.398, 0.446, 0.415, iron),
    ...[0.453, 1.52].map((y) => knob(i * 0.397, y, 0.221, lead)),
    box(i * 0.501, 1.262, 0, 0.407, 0.05, 0.424, iron),
    ...flowerPot(i * 0.49, 1.783, 0, lead, false, 0.665),
    ...flowerPot(i * 0.49, 0.853, 0, linen, true, 0.78),
  ]),
  ...flowerPot(0, 0.852, 0, lead, false, 1.95),
  ...books(-0.041, 0.071, 0, 5, 2, 0.328),
  box(0, 0.45, 0, 0.586, 0.031, 0.44, iron),
  ...pile(0.054, 0.466, 0),
];
function steel(tall: boolean) {
  const h = tall ? 1.86 : 0.95;
  return [
    ...posts(0.454, 0.177, h, white, 0.046),
    ...Array.from({ length: tall ? 5 : 3 }, (_, i) => {
      const y = 0.064 + (i * (h - 0.168)) / (tall ? 4 : 2);
      return [
        box(0, y, 0, 0.983, 0.05, 0.398, white),
        ...(i === (tall ? 4 : 2)
          ? []
          : [
              ...books(0.21, y + 0.025, 0, 5, i + 2),
              ...(i === 0 || i === 2
                ? pile(-0.23, y + 0.025, 0)
                : i === 1
                  ? clock(-0.24, y + 0.025, 0)
                  : books(-0.235, y + 0.025, 0, 4, 5)),
            ]),
      ];
    }).flat(),
  ];
}
function library(w: number, rows: number, style: "teak" | "white" | "slim") {
  const wood = style === "teak",
    slim = style === "slim";
  const h = slim ? 1.82 : wood ? (rows === 5 ? 2.21 : 0.93) : 1.45;
  const depth = slim ? 0.38 : wood ? 0.432 : 0.446,
    gap = (h - 0.142) / rows;
  const c = wood ? teak : white;
  return [
    box(0, h / 2, -depth / 2 + 0.017, w - 0.065, h - 0.023, 0.034, wood ? cocoa : "#d7c8bc"),
    ...sides.map((i) => box(i * (w / 2 - 0.033), h / 2, 0, 0.066, h - 0.001, depth - 0.02, c)),
    box(0, 0.036, 0, w - 0.062, 0.072, depth - 0.025, c),
    ...Array.from({ length: rows + 1 }, (_, i) => {
      const y = 0.11 + i * gap;
      const n = slim ? 4 : wood ? 7 : 5;
      return [
        box(0, y, 0, i === rows ? w : w - 0.081, 0.064, depth, c),
        ...(i === rows
          ? []
          : [
              ...books(
                slim ? 0 : w * (wood && i === 2 ? 0.273 : 0.216),
                y + 0.032,
                0,
                wood && i === 2 ? 5 : n,
                i * 2,
                gap - 0.107,
              ),
              ...(slim
                ? []
                : i === 1
                  ? pile(-w * 0.225, y + 0.032, 0, mint)
                  : books(
                      -w * 0.26,
                      y + 0.032,
                      0,
                      wood && i === 2 ? 5 : n - 1,
                      i + 4,
                      gap - 0.101,
                    )),
              ...(wood && i === 2 ? clock(-0.006, y + 0.032, 0.079) : []),
            ]),
      ];
    }).flat(),
  ];
}
function wicker() {
  return [
    ...posts(0.426, 0.216, 1.405, birch, 0.079),
    ...sides.map((i) => part([0, 1.405, i * 0.216], [0.95, 0.95, 0.824], birch, "wood", "arch")),
    ...[0.154, 0.668, 1.205].flatMap((y) => [
      trim(0, y, 0, 0.904, 0.063, 0.463, "#d89254"),
      ...[-2, -1, 0, 1, 2].map((i) => box(0, y + 0.041, i * 0.09, 0.852, 0.022, 0.081, birch)),
      ...sides.flatMap((i) =>
        sides.flatMap((j) => [
          jar(i * 0.426, y - 0.056, j * 0.216, 0.105, 0.036, white),
          jar(i * 0.426, y + 0.059, j * 0.216, 0.105, 0.036, linen),
        ]),
      ),
    ]),
    ...pile(-0.038, 0.206, 0.042, gold),
    ...bottle(-0.24, 0.72, 0.031, iron, 0.248),
    ...bottle(-0.104, 0.72, 0.031, teak, 0.248),
    ...books(0.175, 0.72, 0, 3, 1, 0.237),
    jar(0.028, 1.257, 0, 0.195, 0.213, white),
    ...[-1, 0, 1].flatMap((i) => [
      box(0.02 + i * 0.062, 1.577, 0, 0.019, 0.338, 0.018, cocoa, -i * 0.366),
      round(0.02 + i * 0.118, 1.71 - Math.abs(i) * 0.037, 0, 0.092, 0.183, 0.058, teak),
    ]),
  ];
}
const telaga = [
  ...portico(1.446, 1.34, 0.472, white),
  ...[0.395, 0.846, 1.288].map((y) => box(0, y, 0, 1.325, 0.064, 0.462, sky)),
  ...sides.flatMap((i) => [
    box(i * 0.432, 0.194, 0, 0.431, 0.388, 0.417, cobalt),
    ...[-1, 0, 1].map((j) => box(i * 0.432 + j * 0.129, 0.197, 0.217, 0.063, 0.327, 0.02, white)),
    ...flowerPot(i * 0.456, 0.428, 0, teak, true, 0.77),
  ]),
  box(0, 0.194, 0, 0.432, 0.388, 0.426, sky),
  ...[0.106, 0.276].map((y) => knob(0, y, 0.232)),
  ...pile(0, 0.428, 0.014, gold),
  ...books(0.348, 0.878, 0, 5, 0, 0.322),
  trim(-0.275, 1.014, 0, 0.454, 0.272, 0.32, berry),
  box(-0.275, 1.025, 0.163, 0.434, 0.057, 0.01, white),
  ...flowerPot(0.203, 1.32, 0, teak, true, 0.9),
  ...pile(-0.137, 1.32, 0.026),
];
export const shelfParts: Record<string, AssetPart[]> = {
  gastro: [
    ...posts(0.509, 0.246, 1.68, "#7f92a1", 0.063),
    ...[0.128, 0.62, 1.115, 1.604].flatMap((y) => [
      trim(0, y, 0, 1.103, 0.059, 0.561, "#bdcbd3"),
      box(0, y - 0.032, 0.27, 1.092, 0.058, 0.02, "#899caa"),
    ]),
  ],
  bening,
  provence,
  bengkel,
  makrame,
  ceruk,
  botani,
  telaga,
  manila: wicker(),
  bajaputih: steel(true),
  pelajar: steel(false),
  sekolah: library(1.36, 2, "teak"),
  akademi: library(1.48, 5, "teak"),
  menara: library(0.52, 4, "slim"),
  sederhana: library(0.98, 3, "white"),
};
