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
  portico,
} from "./storage-details";

function locker(c: string, dark: string) {
  return [
    ...posts(0.251, 0.177, 0.108, dark, 0.058),
    trim(0, 0.994, -0.027, 0.635, 1.828, 0.454, c),
    box(0, 0.991, 0.198, 0.58, 1.755, 0.022, dark),
    box(0, 0.991, 0.212, 0.56, 1.723, 0.027, c),
    ...[0.275, 1.497].flatMap((y) =>
      [0, 1, 2].flatMap((i) => [
        box(0, y + i * 0.052, 0.226, 0.303, 0.024, 0.012, dark),
        box(0, y + i * 0.052 + 0.01, 0.233, 0.306, 0.013, 0.013, c),
      ]),
    ),
    ...[0.308, 1.664].map((y) => box(0.29, y, 0.197, 0.032, 0.092, 0.044, dark)),
    trim(-0.199, 0.995, 0.235, 0.049, 0.271, 0.04, iron),
    knob(-0.199, 1.08, 0.235, linen),
    trim(0, 1.716, 0.229, 0.18, 0.069, 0.016, white),
    box(0, 1.716, 0.24, 0.124, 0.013, 0.006, lead),
  ];
}
function doubleDoors(w: number, d: number, h: number, c: string, inside: string, handle: string) {
  return [
    box(0, 0.06, -0.014, w - 0.133, 0.12, d - 0.134, inside),
    box(0, h / 2 + 0.05, -0.055, w - 0.01, h - 0.1, d - 0.113, c),
    box(0, h / 2 + 0.066, d / 2 - 0.109, w - 0.052, h - 0.15, 0.021, inside),
    ...sides.flatMap((i) => [
      trim(
        i * (w * 0.25 - 0.008),
        h / 2 + 0.065,
        d / 2 - 0.077,
        w * 0.5 - 0.033,
        h - 0.17,
        0.055,
        c,
      ),
      trim(i * 0.081, h * 0.48, d / 2 - 0.029, 0.041, h * 0.312, 0.049, handle),
    ]),
  ];
}

function blouse(x: number, y: number, z: number, c: string, trimColor: string) {
  return [
    trim(x, y, z, 0.339, 0.47, 0.085, c),
    ...sides.flatMap((i) => [
      box(x + i * 0.189, y + 0.094, z, 0.108, 0.222, 0.072, c, i * 0.53),
      box(x + i * 0.058, y + 0.182, z + 0.046, 0.148, 0.041, 0.012, trimColor, i * 0.59),
    ]),
  ];
}
const lavender = [
  box(0, 1.1, -0.307, 1.55, 2.2, 0.06, "#c0b7eb"),
  ...sides.map((i) => box(i * 0.753, 1.1, 0, 0.08, 2.2, 0.665, white)),
  ...[0.045, 2.163].map((y) => box(0, y, 0, 1.592, 0.074, 0.678, white)),
  box(0.237, 1.1, 0, 0.064, 2.137, 0.656, white),
  ...[0.334, 0.612, 1.266].map((y) => box(0.491, y, 0, 0.45, 0.055, 0.653, white)),
  box(-0.265, 0.525, 0, 0.96, 0.058, 0.657, white),
  box(-0.249, 0.271, 0, 0.92, 0.446, 0.528, "#8476b6"),
  ...[0.159, 0.387].flatMap((y) => drawer(-0.25, y, 0.28, 0.917, 0.226, "#d4cbfa", white)),
  ...bottle(0.376, 1.294, 0.13, rose, 0.231),
  ...bottle(0.557, 1.294, 0.087, mint),
  ...[0.72, 0.825, 0.93].map((y, i) =>
    trim(0.493, y, 0.045, 0.392, 0.101, 0.471, i % 2 ? white : blush),
  ),
  ...sides.flatMap((i) => [
    trim(0.49 + i * 0.102, 0.131, 0.135, 0.157, 0.109, 0.298, rose),
    trim(0.49 + i * 0.102, 0.416, 0.135, 0.157, 0.109, 0.298, sky),
  ]),
  box(-0.252, 1.943, 0, 0.932, 0.034, 0.032, "#8862c7"),
  ...[white, blush, "#c57bd9"].flatMap((c, i) => {
    const x = -0.491 + i * 0.224;
    return [
      box(x, 1.82, 0.145 - i * 0.11, 0.023, 0.249, 0.025, "#9063ba"),
      ...blouse(x, 1.477, 0.155 - i * 0.11, c, "#b4a2e1"),
    ];
  }),
  ...sides.flatMap((i) =>
    [0, 1, 2].map((n) =>
      trim(-0.25 + i * 0.209, 0.606 + n * 0.101, 0.067, 0.337, 0.095, 0.38, i === 1 ? mint : birch),
    ),
  ),
];
const gantung = [
  ...posts(0.489, 0.24, 2.05, iron, 0.053),
  trim(0, 0.443, -0.007, 1.011, 0.771, 0.514, onyx),
  box(0, 0.85, 0, 1.04, 0.056, 0.554, lead),
  ...[0.181, 0.365, 0.549, 0.733].flatMap((y) => drawer(0, y, 0.239, 0.964, 0.178, iron, lead)),
  ...[-0.238, 0.238].map((z) => box(0, 2.02, z, 1.014, 0.052, 0.044, iron)),
  ...sides.map((i) => box(i * 0.488, 2.02, 0, 0.05, 0.049, 0.5, iron)),
  box(0, 1.978, 0.043, 1, 0.033, 0.035, iron),
  round(0, 1.433, -0.135, 0.545, 0.545, 0.048, lead),
  round(0, 1.433, -0.108, 0.504, 0.504, 0.013, "#d3ecf3"),
  ...[-0.29, -0.172].flatMap((x) => [
    box(x, 1.925, 0.07, 0.021, 0.113, 0.024, iron),
    ...sides.map((i) => box(x + 0.089 * i, 1.845, 0.093, 0.208, 0.019, 0.019, iron, -i * 0.464)),
    box(x, 1.797, 0.094, 0.393, 0.017, 0.019, iron),
  ]),
  box(0.252, 1.882, 0.047, 0.02, 0.197, 0.023, iron),
  ...blouse(0.234, 1.545, 0.121, "#314468", lead),
  ...[0.934, 1.042].map((y) => trim(0.22, y, 0.04, 0.393, 0.101, 0.355, "#6e918a")),
];
const baja = [
  ...posts(0.522, 0.23, 0.29, iron, 0.065),
  trim(0, 0.99, -0.053, 1.166, 1.594, 0.456, onyx),
  ...sides.flatMap((i) => [
    trim(i * 0.277, 1.168, 0.194, 0.533, 1.144, 0.055, iron),
    trim(i * 0.076, 1.251, 0.247, 0.028, 0.247, 0.034, lead),
    ...drawer(i * 0.277, 0.403, 0.205, 0.542, 0.337, iron, lead),
  ]),
];
const santorini = [
  ...portico(1.358, 1.5, 0.589, white),
  round(0, 1.484, -0.025, 1.215, 1.23, 0.519, cobalt),
  box(0, 0.762, -0.022, 1.21, 1.524, 0.53, cobalt),
  ...sides.flatMap((i) => [
    ...[0.761, 1.145, 1.537].map((y) => trim(i * 0.289, y, 0.247, 0.508, 0.289, 0.043, "#376bdd")),
    box(i * 0.293, 0.219, 0.258, 0.56, 0.361, 0.06, "#457bd6"),
    knob(i * 0.088, 0.778, 0.299),
    knob(i * 0.288, 0.237, 0.304),
  ]),
  box(0, 0.942, 0.285, 0.027, 1.804, 0.021, "#154593"),
  box(0, 0.436, 0.278, 1.259, 0.05, 0.023, white),
];
const senjakala = [
  ...doubleDoors(1.2, 0.644, 1.807, "#332537", onyx, onyx),
  trim(0, 1.934, -0.035, 1.193, 0.488, 0.538, "#2b2534"),
  round(0, 1.987, 0.239, 1.087, 0.322, 0.053, "#b32b53"),
  round(0, 1.154, 0.259, 1.067, 0.966, 0.038, gold),
  box(0, 0.683, 0.264, 1.07, 1.148, 0.033, gold),
  box(0, 0.889, 0.283, 0.026, 1.575, 0.033, cocoa),
  ...sides.flatMap((i) => [
    ...heart(i * 0.141, 0.961, 0.302, 0.133, onyx),
    box(i * 0.142, 0.876, 0.305, 0.075, 0.072, 0.013, onyx, 0.785),
  ]),
];
const seragam = [
  ...posts(0.335, 0.198, 0.179, blush),
  trim(0, 1.083, -0.046, 0.858, 1.954, 0.492, blush),
  trim(0, 1.098, 0.204, 0.723, 1.797, 0.042, rose),
  knob(-0.269, 1.214, 0.26),
  box(0, 1.186, 0.241, 0.02, 0.274, 0.033, gold),
  ...blouse(0, 0.935, 0.24, white, cobalt),
  ...sides.map((i) => box(i * 0.054, 1.017, 0.291, 0.114, 0.068, 0.014, berry, i * 0.62)),
  trim(0, 0.644, 0.215, 0.411, 0.253, 0.104, cobalt),
  ...[-0.127, 0, 0.127].map((x) => box(x, 0.635, 0.271, 0.018, 0.226, 0.012, "#8ca7eb")),
];

function vanity(mode: "led" | "gold" | "rose" | "teak" | "birch") {
  const led = mode === "led",
    pale = mode === "gold",
    pink = mode === "rose",
    dark = mode === "teak";
  const w = led ? 1.54 : pale || pink ? 1.457 : dark ? 1.3 : 1.245;
  const c = led || pale || pink ? white : dark ? cocoa : birch;
  const edge = pink ? rose : pale ? gold : dark ? teak : c;
  const parts = [
    ...posts(w / 2 - 0.134, 0.216, 0.72, dark ? iron : c, dark ? 0.032 : 0.061, led ? 0 : 0.117),
    trim(0, 0.741, 0, w, 0.074, 0.599, edge),
    ...sides.flatMap((i) => [
      ...drawer(i * (w / 4), 0.642, 0.24, w / 2 - 0.074, 0.134, c, pink ? rose : gold),
      ...(led
        ? [
            box(i * 0.548, 0.331, -0.036, 0.399, 0.662, 0.521, white),
            ...[0.185, 0.439].flatMap((y) =>
              drawer(i * 0.548, y, 0.233, 0.36, 0.245, white, linen),
            ),
          ]
        : []),
      ...(pale
        ? [
            trim(i * 0.538, 0.589, -0.023, 0.359, 0.26, 0.549, white),
            box(i * 0.539, 0.081, 0.22, 0.068, 0.123, 0.062, gold),
          ]
        : []),
    ]),
    ...bottle(0.461, 0.778, 0.086, sky),
    ...bottle(0.33, 0.778, 0.109, rose, 0.12),
    jar(-0.44, 0.778, 0.075, 0.126, 0.146, pink ? gold : linen),
    ...sides.map((i) =>
      box(-0.44 + i * 0.027, 0.988, 0.075, 0.019, 0.181, 0.022, cocoa, -i * 0.239),
    ),
  ];
  const mirror = "#aed4dd";
  if (dark || pale)
    return [
      ...parts,
      box(0, 1.029, -0.176, 0.053, 0.506, 0.048, edge),
      box(0, 0.79, -0.159, 0.415, 0.027, 0.136, edge),
      round(0, 1.177, -0.164, 0.679, 0.679, 0.063, pale ? gold : cocoa),
      round(0, 1.177, -0.126, 0.596, 0.596, 0.022, mirror),
      box(-0.145, 1.241, -0.11, 0.039, 0.268, 0.008, white, -0.53),
    ];
  const mw = led ? 1.162 : pink ? 0.686 : 0.547,
    mh = led ? 0.827 : pink ? 0.88 : 0.682;
  parts.push(
    trim(0, 0.778 + mh / 2, -0.209, mw, mh, 0.072, c),
    box(0, 0.778 + mh / 2, -0.164, mw - 0.117, mh - 0.115, 0.02, mirror),
    box(-mw * 0.207, 0.848 + mh / 2, -0.148, 0.057, mh * 0.639, 0.008, "#ddf6f7", -0.507),
  );
  if (pink)
    parts.push(
      part([0, 1.607, -0.21], [0.679, 0.679, 0.569], white, "wood", "arch"),
      ...sides.map((i) => round(i * 0.144, 1.819, -0.18, 0.132, 0.132, 0.069, blush)),
      box(0, 1.883, -0.159, 0.127, 0.127, 0.034, gold, 0.785),
    );
  if (led)
    for (const [x, y] of vanityBulbs) parts.push(round(x, y, -0.146, 0.07, 0.07, 0.042, "#f7dfae"));
  return parts;
}
export const vanityBulbs = [
  ...[-0.51, -0.255, 0, 0.255, 0.51].map((x) => [x, 1.557] as const),
  ...sides.flatMap((i) => [0.901, 1.128, 1.344].map((y) => [i * 0.536, y] as const)),
];
export const dressingParts: Record<string, AssetPart[]> = {
  lavender,
  gantung,
  baja,
  santorini,
  senjakala,
  seragam,
  obsidian: doubleDoors(1.35, 0.72, 2.16, "#232236", onyx, gold),
  kapas: doubleDoors(1.22, 0.66, 2.02, white, linen, iron),
  lokerbiru: locker("#479bf6", cobalt),
  lokermerah: locker("#e24549", "#932d38"),
  lokerputih: locker(white, "#acb6bf"),
  lokerkuning: locker("#ffb833", "#c37623"),
  lokermerona: locker("#f14f99", "#a02d74"),
  riascahaya: vanity("led"),
  riasjati: vanity("teak"),
  riasalam: vanity("birch"),
  riasemas: vanity("gold"),
  riastiara: vanity("rose"),
};
