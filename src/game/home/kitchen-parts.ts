import type { AssetPart, Finish } from "@/game/assets/parts";
import { part } from "./decor-part";
import { bakeryParts } from "./bakery-parts";

const sides = [-1, 1];
const porcelain = "#fff9ec",
  ivory = "#f1dfbd",
  chrome = "#cedee9",
  steel = "#a4b4c8",
  shadow = "#64788b",
  dark = "#323948",
  brass = "#efb65e";
const front = { rx: Math.PI / 2 };
export function block(
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  c: string,
  finish: Finish = "wood",
) {
  return part([x, y, z], [w, h, d], c, finish, "box");
}

// A recessed bowl with a drain, a curved spout and its own dry work surface.
// All counters share the same 92 cm work height so neighbouring pieces line up.
function sink(width: number, x: number, stone: string, tap = chrome, vintage = false) {
  const left = x - 0.365,
    right = x + 0.365,
    finish = stone === steel ? "metal" : "plastic";
  const bowl = vintage ? "#8398a5" : "#a6bbc9";
  return [
    block(0, 0.86, -0.3275, width, 0.12, 0.245, stone, finish),
    block(0, 0.86, 0.373, width, 0.12, 0.154, stone, finish),
    block((left - width / 2) / 2, 0.86, 0.0455, left + width / 2, 0.12, 0.501, stone, finish),
    block((right + width / 2) / 2, 0.86, 0.0455, width / 2 - right, 0.12, 0.501, stone, finish),
    block(x, 0.702, 0.045, 0.725, 0.03, 0.49, bowl, "metal"),
    ...sides.flatMap((s) => [
      block(x + s * 0.356, 0.813, 0.045, 0.027, 0.232, 0.505, bowl, "metal"),
      block(x, 0.813, 0.045 + s * 0.246, 0.731, 0.232, 0.019, steel, "metal"),
      block(x + s * 0.366, 0.922, 0.045, 0.025, 0.015, 0.52, chrome, "metal"),
      block(x, 0.922, 0.045 + s * 0.255, 0.754, 0.015, 0.021, chrome, "metal"),
    ]),
    part([x, 0.718, 0.045], [0.108, 0.008, 0.108], shadow, "metal", "cylinder"),
    part([x, 0.724, 0.045], [0.063, 0.006, 0.063], dark, "metal", "cylinder"),
    part([x, 0.94, -0.292], [0.128, 0.04, 0.128], tap, "metal", "cylinder"),
    part([x, 1.103, -0.292], [0.048, 0.306, 0.048], tap, "metal", "cylinder"),
    part([x, 1.256, -0.142], [0.34, 0.34, 0.34], tap, "metal", "arch", { ry: Math.PI / 2 }),
    part([x, 1.213, 0.008], [0.047, 0.091, 0.047], tap, "metal", "cylinder"),
    part([x, 1.169, 0.008], [0.06, 0.037, 0.06], shadow, "metal", "cylinder"),
    ...sides.flatMap((s) => [
      part([x + s * 0.157, 0.963, -0.292], [0.068, 0.085, 0.068], tap, "metal", "cylinder"),
      part([x + s * 0.17, 1.006, -0.292], [0.098, 0.023, 0.053], tap, "metal"),
      part(
        [x + s * 0.17, 1.019, -0.292],
        [0.027, 0.006, 0.027],
        s === 1 ? "#509ee9" : "#ee7067",
        "plastic",
        "cylinder",
      ),
    ]),
    ...(vintage
      ? Array.from({ length: 5 }, (_, i) =>
          block(-0.59 + i * 0.058, 0.928, 0.045, 0.03, 0.016, 0.42, chrome, "metal"),
        )
      : []),
  ];
}

function restaurant(width: number, withSink = false) {
  const legs = sides.flatMap((i) =>
    sides.flatMap((j) => {
      const x = i * (width / 2 - 0.066),
        z = j * 0.385;
      return [
        block(x, 0.452, z, 0.072, 0.82, 0.072, steel, "metal"),
        block(x, 0.034, z, 0.081, 0.068, 0.081, dark, "rubber"),
        block(x, 0.169, z, 0.081, 0.068, 0.081, shadow, "metal"),
      ];
    }),
  );
  return [
    ...legs,
    block(0, 0.175, 0, width - 0.13, 0.044, 0.77, "#9bacc0", "metal"),
    ...sides.map((s) => block(0, 0.161, s * 0.39, width - 0.17, 0.056, 0.018, chrome, "metal")),
    block(0, 0.813, 0.406, width - 0.088, 0.078, 0.028, shadow, "metal"),
    ...(withSink
      ? [
          ...sink(width, 0.49, steel),
          block(0.49, 0.625, 0.045, 0.791, 0.165, 0.55, steel, "metal"),
          block(0.49, 0.572, 0.045, 0.7, 0.093, 0.48, shadow, "metal"),
        ]
      : [part([0, 0.87, 0], [width, 0.1, 0.9], "#b6c5d4", "metal")]),
    block(0, 0.791, 0.42, width - 0.12, 0.014, 0.005, chrome, "metal"),
  ];
}

type Style =
  "vintage" | "provence" | "ceria" | "santorini" | "abu" | "mewah" | "roy" | "mocha" | "liv";
export interface Cabinet {
  body: string;
  inset: string;
  stone: string;
  trim: string;
  style: Style;
}
function frontPanel({ style, body, inset, trim }: Cabinet) {
  if (style === "vintage" || style === "ceria") {
    const rows = style === "ceria" ? 3 : 2;
    return Array.from({ length: rows }, (_, i) => {
      const h = 0.714 / rows,
        y = 0.086 + (i + 0.5) * h;
      const drawer = (x: number, w: number, cy: number, dh: number) => [
        block(x, cy, 0.403, w, dh, 0.035, body),
        ...sides.map((s) =>
          part(
            [x + s * w * 0.31, cy, 0.424],
            [0.048, 0.05, 0.048],
            trim,
            "metal",
            "cylinder",
            front,
          ),
        ),
      ];
      if (style === "ceria")
        return [
          block(0, y, 0.402, 1.325, h - 0.016, 0.044, body),
          part([0, y, 0.436], [0.55, 0.029, 0.028], trim, "metal"),
        ];
      return [
        ...drawer(-0.337, 0.646, y, h - 0.022),
        ...drawer(0.337, 0.646, y - h / 4, h / 2 - 0.021),
        ...drawer(0.337, 0.646, y + h / 4, h / 2 - 0.021),
      ];
    }).flat();
  }
  if (style === "abu" || style === "provence")
    return [
      part([0, 0.442, 0.398], [1.26, 0.604, 0.036], trim),
      part([0, 0.442, 0.418], [1.204, 0.548, 0.024], body),
      part([0, 0.442, 0.431], [1.116, 0.461, 0.009], inset),
      ...sides.flatMap((s) => [
        block(s * 0.683, 0.442, -0.016, 0.014, 0.586, 0.679, trim),
        block(s * 0.691, 0.442, -0.016, 0.008, 0.539, 0.625, body),
      ]),
    ];
  return sides.flatMap((s) => {
    const x = s * 0.337;
    const pieces = [block(x, 0.442, 0.401, 0.66, 0.694, 0.039, body)];
    if (style === "santorini" || style === "mocha") {
      pieces.push(part([x, 0.442, 0.424], [0.57, 0.547, 0.012], inset));
      if (style === "mocha") {
        pieces.push(part([x, 0.442, 0.431], [0.534, 0.511, 0.009], body));
        pieces.push(part([s * 0.683, 0.442, 0], [0.015, 0.551, 0.7], inset));
        pieces.push(part([s * 0.69, 0.442, 0], [0.012, 0.513, 0.662], body));
      }
    }
    if (style === "liv") {
      pieces.push(block(s * 0.09, 0.752, 0.424, 0.135, 0.019, 0.01, trim));
    } else if (style === "mocha" || style === "santorini") {
      pieces.push(
        part([s * 0.065, 0.46, 0.434], [0.044, 0.029, 0.044], trim, "metal", "cylinder", front),
      );
    } else {
      pieces.push(part([s * 0.061, 0.446, 0.436], [0.023, 0.303, 0.026], trim, "metal"));
      for (const j of sides)
        pieces.push(block(s * 0.061, 0.446 + j * 0.122, 0.433, 0.023, 0.026, 0.028, trim, "metal"));
    }
    return pieces;
  });
}
function holly() {
  return [
    part([-0.485, 0.952, -0.3], [0.202, 0.065, 0.14], porcelain, "plastic", "bevel"),
    ...sides.map((s) =>
      part(
        [-0.485 + s * 0.06, 1.033, -0.307],
        [0.062, 0.174, 0.071],
        "#22754a",
        "plastic",
        "sphere",
        { rz: -s * 0.85 },
      ),
    ),
    ...[-1, 0, 1].map((s) =>
      part(
        [-0.485 + s * 0.048, 1.078 - s * s * 0.048, -0.278],
        [0.081, 0.083, 0.081],
        "#d9283a",
        "plastic",
        "sphere",
      ),
    ),
  ];
}
export function cabinet(spec: Cabinet, wet: boolean, panel = frontPanel) {
  const { style, body, stone, inset, trim } = spec;
  const framed = style === "vintage" || style === "ceria";
  return [
    block(0, 0.045, -0.012, 1.273, 0.09, 0.774, style === "mewah" ? brass : inset),
    block(0, 0.39, -0.026, 1.365, 0.615, 0.81, body),
    ...sides.map((s) => block(s * 0.665, 0.747, -0.026, 0.035, 0.106, 0.81, body)),
    block(0, 0.747, -0.41, 1.33, 0.106, 0.04, body),
    block(0, 0.442, 0.38, 1.356, 0.716, 0.014, framed ? trim : inset),
    ...panel(spec),
    ...(wet
      ? sink(
          1.4,
          style === "vintage" ? 0.11 : 0,
          stone,
          style === "ceria" ? brass : chrome,
          style === "vintage",
        )
      : [block(0, 0.86, 0, 1.4, 0.12, 0.9, stone, "plastic")]),
    ...(style === "ceria" && wet ? holly() : []),
  ];
}
export const finishes: Record<string, Cabinet> = {
  ceria: { style: "ceria", body: "#cf2341", inset: "#8b2031", stone: "#71cb40", trim: brass },
  santorini: {
    style: "santorini",
    body: "#345ce7",
    inset: "#213fbf",
    stone: porcelain,
    trim: brass,
  },
  abu: { style: "abu", body: "#383f45", inset: "#2b343b", stone: "#efe8d7", trim: "#888c85" },
  mewah: { style: "mewah", body: "#291e26", inset: "#160e1c", stone: "#3a2d37", trim: brass },
  roy: { style: "roy", body: "#303245", inset: "#17182a", stone: "#fffbf1", trim: chrome },
  mocha: { style: "mocha", body: "#b57956", inset: "#764533", stone: ivory, trim: brass },
  liv: { style: "liv", body: "#f3eee6", inset: "#c4c4c5", stone: "#fffcf5", trim: "#b6b9c5" },
};

export const kitchenParts: Record<string, AssetPart[]> = {
  restodua: restaurant(2),
  restosatu: restaurant(1),
  bakresto: restaurant(2, true),
  provmint: cabinet(
    { style: "provence", body: "#4fdbce", inset: "#42c6c6", trim: porcelain, stone: "#e4fffb" },
    false,
  ),
  ...bakeryParts,
};
export const vintageFinishes: Record<string, Cabinet> = Object.fromEntries(
  Object.entries({
    hitam: "#292434",
    kuning: "#ffbf1b",
    merah: "#dc3039",
    biru: "#2859d7",
  }).map(([name, body]) => [
    name,
    { style: "vintage" as const, body, inset: dark, stone: porcelain, trim: porcelain },
  ]),
);
for (const [name, spec] of Object.entries(vintageFinishes)) {
  kitchenParts["vint" + name] = cabinet(spec, true);
}
for (const [name, spec] of Object.entries(finishes)) {
  kitchenParts["bak" + name] = cabinet(spec, true);
  kitchenParts["meja" + name] = cabinet(spec, false);
}
