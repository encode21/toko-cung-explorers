import type { AssetPart } from "@/game/assets/parts";
import { part } from "./decor-part";
import {
  box,
  brass,
  chrome,
  front,
  oak,
  porcelain,
  roll,
  sides,
  steel,
  tap,
  vase,
} from "./bath-details";

const navy = "#2453a9";
const peach = "#f0b88d";
const violet = "#945abd";

// An open rectangular sink with a wider shelf behind its bowl for taps.
function sink(w: number, d: number, y: number, c: string, metal = false): AssetPart[] {
  const finish = metal ? "metal" : "paint";
  return [
    part([0, y - 0.125, 0], [w, 0.05, d], c, finish),
    ...sides.map((s) => part([s * (w / 2 - 0.036), y - 0.052, 0], [0.072, 0.105, d], c, finish)),
    part([0, y - 0.052, d / 2 - 0.031], [w - 0.14, 0.105, 0.062], c, finish),
    part([0, y - 0.052, 0.088 - d / 2], [w - 0.14, 0.105, 0.176], c, finish),
    part([0, y - 0.098, 0.013], [0.073, 0.01, 0.073], steel, "metal", "cylinder"),
    part([0, y - 0.093, 0.013], [0.031, 0.009, 0.031], "#3a4a55", "metal", "cylinder"),
  ];
}

function tripod(pink: boolean): AssetPart[] {
  const trim = pink ? brass : chrome;
  return [
    ...[-1, 0, 1].flatMap((i) => {
      const x = Math.sin((i * 2 * Math.PI) / 3),
        z = -Math.cos((i * 2 * Math.PI) / 3);
      return [
        part([x * 0.259, 0.323, z * 0.259], [0.041, 0.615, 0.041], trim, "metal", "cylinder"),
        part([x * 0.259, 0.023, z * 0.259], [0.051, 0.046, 0.051], "#303242", "rubber", "cylinder"),
      ];
    }),
    part([0, 0.218, 0], [0.55, 0.55, 0.48], trim, "metal", "rim", front),
    part([0, 0.617, 0], [0.564, 0.059, 0.564], trim, "metal", "cylinder"),
    part([0, 0.764, 0], [0.752, 0.285, 0.752], pink ? "#ff9aad" : porcelain, "paint", "basin"),
    part([0, 0.667, 0], [0.073, 0.008, 0.073], trim, "metal", "cylinder"),
    ...tap(0, 0.901, -0.347, trim),
  ];
}

function vanity(blue: boolean): AssetPart[] {
  const c = blue ? navy : peach;
  const counter = blue ? 0.472 : 0.891;
  const shelf = blue ? 0.74 : 0.742;
  return [
    box(0, counter - 0.08, 0, 1.187, 0.094, shelf - 0.016, c, "wood"),
    ...sides.map((s) =>
      box(s * 0.562, (counter - 0.07) / 2, 0, 0.064, counter - 0.07, shelf, c, "wood"),
    ),
    part([0, counter - 0.251, 0], [1.098, 0.301, 0.69], blue ? "#193d7e" : oak, "wood"),
    part([0, counter - 0.25, 0.334], [1.029, 0.249, 0.042], blue ? "#3974cc" : "#f7cdaa", "wood"),
    part([0, counter - 0.221, 0.358], [0.31, 0.028, 0.022], blue ? porcelain : brass, "metal"),
    part([0, counter - 0.032, 0], [1.239, 0.064, shelf], blue ? porcelain : "#fac59e", "paint"),
    ...tap(-0.232, counter, -0.298, blue ? chrome : violet),
    part(
      [-0.231, counter + 0.101, 0.086],
      [0.629, 0.213, 0.5],
      blue ? "#3f91d4" : "#cb93e5",
      "paint",
      "basin",
    ),
    part([-0.231, counter + 0.031, 0.086], [0.058, 0.008, 0.058], chrome, "metal", "cylinder"),
    ...vase(0.395, counter, -0.22, blue ? "#48c0c9" : "#56445b", blue ? "#e54350" : "#ff72a5"),
    ...(blue
      ? [
          part([0.363, counter + 0.016, 0.142], [0.394, 0.034, 0.369], "#32476f", "wood"),
          ...roll(0.294, counter + 0.094, 0.144, porcelain, navy),
          ...roll(0.432, counter + 0.094, 0.144, porcelain, navy),
        ]
      : [
          box(0, 0.06, 0, 1.099, 0.068, 0.661, peach, "wood"),
          part([0, 0.322, 0.226], [0.034, 1.094, 0.034], oak, "wood", "cylinder", {
            rz: Math.PI / 2,
          }),
          part([-0.145, 0.232, 0.227], [0.463, 0.238, 0.061], "#f5dfef", "fabric"),
          part(
            [0.225, counter + 0.08, -0.216],
            [0.101, 0.16, 0.097],
            porcelain,
            "plastic",
            "coach",
          ),
          box(0.225, counter + 0.17, -0.216, 0.059, 0.046, 0.056, violet),
          part(
            [0.363, counter + 0.016, 0.133],
            [0.065, 0.032, 0.34],
            "#ec81a1",
            "plastic",
            "coach",
            { ry: -0.42 },
          ),
          part(
            [0.328, counter + 0.042, 0.21],
            [0.12, 0.049, 0.172],
            "#ffb2c1",
            "plastic",
            "coach",
            { ry: -0.42 },
          ),
          ...[-1, 0, 1].map((i) =>
            box(0.325 + i * 0.03, counter + 0.071, 0.205, 0.009, 0.02, 0.076, "#af5481"),
          ),
        ]),
  ];
}

export const bathSinks: Record<string, AssetPart[]> = {
  basinrs: [
    box(0, 0.39, 0, 1.223, 0.78, 0.633, steel, "metal"),
    box(0, 1.057, -0.321, 1.306, 0.493, 0.061, chrome, "metal"),
    ...sink(1.31, 0.695, 0.92, chrome, true),
    ...sides.flatMap((s) => [
      part([s * 0.302, 0.392, 0.318], [0.577, 0.698, 0.049], "#91a6af", "metal"),
      box(s * 0.109, 0.671, 0.343, 0.13, 0.026, 0.023, chrome, "metal"),
      ...tap(s * 0.31, 0.92, -0.228, "#308e8b"),
      part(
        [s * 0.31, 1.059, -0.272],
        [0.117, 0.067, 0.117],
        "#1bb9a7",
        "plastic",
        "cylinder",
        front,
      ),
      part([s * 0.31, 1.059, -0.235], [0.04, 0.01, 0.04], porcelain, "plastic", "cylinder", front),
    ]),
  ],
  basinlavender: vanity(false),
  basinsantorini: vanity(true),
  basinbaja: [
    part([0, 0.335, -0.03], [0.467, 0.67, 0.402], "#82909d", "metal", "taper"),
    part([0, 0.034, -0.03], [0.413, 0.068, 0.339], steel, "metal"),
    ...sink(0.718, 0.595, 0.811, chrome, true),
    box(0, 0.949, -0.265, 0.708, 0.324, 0.053, "#99adb5", "metal"),
    ...tap(0, 0.81, -0.198, steel),
  ],
  basinhotel: [
    ...sides.flatMap((s) => [
      ...sides.map((t) =>
        part([s * 0.761, 0.113, t * 0.309], [0.077, 0.226, 0.077], brass, "metal", "taper"),
      ),
      part([s * 0.417, 0.422, 0], [0.833, 0.445, 0.711], "#d1ae81", "wood"),
      part([s * 0.417, 0.429, 0.353], [0.812, 0.413, 0.055], porcelain, "paint"),
      box(s * 0.417, 0.513, 0.383, 0.235, 0.024, 0.023, brass, "metal"),
    ]),
    part([0, 0.643, 0], [1.73, 0.058, 0.775], brass, "metal"),
    part([0, 0.69, 0], [1.745, 0.067, 0.78], "#fff0da", "terrazzo"),
    part([0, 0.809, 0.056], [1.201, 0.188, 0.599], porcelain, "paint", "basin"),
    part([0, 0.745, 0.045], [0.069, 0.011, 0.069], brass, "metal", "cylinder"),
    ...tap(-0.325, 0.89, -0.241, brass),
    part([-0.325, 0.804, -0.241], [0.059, 0.17, 0.059], brass, "metal", "cylinder"),
  ],
  basinpink: tripod(true),
  basinputih: tripod(false),
  basinkeramik: [
    part([0, 0.339, 0], [0.241, 0.678, 0.223], "#edeae2", "paint", "taper"),
    part([0, 0.034, 0], [0.314, 0.068, 0.292], porcelain, "paint", "coach"),
    ...sink(0.733, 0.586, 0.82, porcelain),
    ...tap(0, 0.82, -0.206, steel),
  ],
};
