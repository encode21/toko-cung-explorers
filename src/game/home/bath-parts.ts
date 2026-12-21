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
  sides,
  steel,
  tap,
  water,
} from "./bath-details";
import { bathSinks } from "./bath-sinks";
import { bathStorage } from "./bath-storage";

const blue = "#2464b9";
const violet = "#9c68cc";

function tub(lavender: boolean): AssetPart[] {
  const w = lavender ? 2.08 : 1.896,
    d = lavender ? 1.081 : 0.984;
  return [
    part([0, 0.345, 0], [w, 0.69, d], lavender ? "#c69ae5" : porcelain, "paint", "basin"),
    ...(lavender
      ? [part([0, 0.389, 0], [w * 0.961, 0.617, d * 0.961], porcelain, "paint", "basin")]
      : []),
    part([0, 0.554, 0], [w * 0.93, 0.022, d * 0.93], water, "glass", "cylinder"),
    ...[-0.162, 0.168].map((x, i) =>
      part([x, 0.567, i ? 0.18 : -0.14], [0.28, 0.036, 0.07], "#c8f8fc", "paint", "rim", front),
    ),
    ...(lavender
      ? [
          ...[-1, 0, 1].map((i) =>
            part([-0.511 + i * 0.109, 0.714, 0], [0.103, 0.035, 0.98], "#dc9763", "wood"),
          ),
          ...sides.map((s) => part([-0.511, 0.751, s * 0.448], [0.334, 0.05, 0.057], oak, "wood")),
          ...[-0.232, -0.052, 0.135].map((z, i) =>
            part(
              [-0.508, i === 1 ? 0.784 : 0.772, z],
              [0.114, i === 1 ? 0.11 : 0.09, 0.114],
              i === 1 ? violet : porcelain,
              "plastic",
              "cylinder",
            ),
          ),
          ...[0.294, 0.461].map((x) =>
            part(
              [x, 0.632, x > 0.4 ? -0.397 : -0.428],
              [0.078, 0.099, 0.078],
              violet,
              "metal",
              "cylinder",
              front,
            ),
          ),
        ]
      : [
          part([0, 0.697, -0.438], [0.115, 0.073, 0.103], chrome, "metal", "cylinder"),
          ...tap(0, 0.723, -0.438),
        ]),
  ];
}

function santorini(): AssetPart[] {
  const sand = "#d5c9bb";
  return [
    part([0, 0.068, 0], [2.04, 0.136, 1.085], blue, "paint"),
    box(0, 0.309, 0, 2.014, 0.396, 1.06, porcelain),
    ...sides.flatMap((s) => [
      part([s * 0.942, 0.572, 0], [0.204, 0.228, 1.093], porcelain, "paint"),
      part([0, 0.572, s * 0.484], [1.698, 0.228, 0.131], porcelain, "paint"),
      ...[0, 1, 2].flatMap((row) =>
        Array.from({ length: 5 }, (_, i) =>
          part(
            [s * 1.009, 0.21 + row * 0.116, -0.408 + i * 0.204],
            [0.016, 0.108, 0.19],
            (i + row) % 3 === 0 ? sand : "#e8e1d6",
            "terrazzo",
            "box",
          ),
        ),
      ),
    ]),
    ...[0, 1, 2].flatMap((row) =>
      Array.from({ length: 9 }, (_, i) =>
        part(
          [-0.881 + i * 0.22, 0.21 + row * 0.116, 0.534],
          [0.205, 0.108, 0.016],
          (i + row) % 3 === 0 ? sand : "#e8e1d6",
          "terrazzo",
          "box",
        ),
      ),
    ),
    box(0, 0.543, 0, 1.695, 0.09, 0.851, water, "glass"),
    part([0, 0.663, -0.513], [1.102, 0.078, 1.102], blue, "paint", "cylinder", front),
    part([0, 0.663, -0.469], [1.112, 1.112, 0.364], porcelain, "paint", "arch"),
    ...[-2, -1, 0, 1, 2].map((i) =>
      part(
        [0.251 * Math.sin(i * 0.53), 0.668 + 0.251 * Math.cos(i * 0.53), -0.467],
        [0.029, 0.526, 0.02],
        porcelain,
        "paint",
        "box",
        { rz: -i * 0.53 },
      ),
    ),
    box(-0.456, 0.688, 0.429, 0.379, 0.024, 0.268, blue, "fabric"),
    part([-0.456, 0.504, 0.557], [0.379, 0.39, 0.045], blue, "fabric"),
    ...[0.364, 0.415].map((y) => box(-0.456, y, 0.579, 0.378, 0.028, 0.009, "#ffcb49", "fabric")),
    ...[-1, 0, 1].map((i) =>
      part(
        [0.938, 0.728 + i * 0.013, -0.073 + i * 0.154],
        [0.104, 0.112 + i * 0.026, 0.104],
        i === 1 ? "#ffc34d" : "#fff5db",
        "paint",
        "cylinder",
      ),
    ),
  ];
}

function drain() {
  return [
    part([0, 0.101, 0.096], [0.151, 0.01, 0.151], steel, "metal", "cylinder"),
    ...[-1, 0, 1].map((i) => box(i * 0.03, 0.107, 0.096, 0.011, 0.005, 0.087, "#445459", "metal")),
  ];
}

function shower(tropical: boolean): AssetPart[] {
  const c = tropical ? "#ba7544" : chrome;
  return [
    part(
      [0, 0.05, 0],
      [tropical ? 1.034 : 1.14, 0.1, 1.148],
      tropical ? oak : porcelain,
      tropical ? "wood" : "paint",
    ),
    ...drain(),
    part([0, 1.096, -0.423], [0.052, 1.996, 0.052], c, "metal", "cylinder"),
    part([0, 2.094, -0.203], [0.5, 0.412, 0.475], c, "metal", "arch", { ry: Math.PI / 2 }),
    part([0, 2.08, 0.017], [0.064, 0.082, 0.064], c, "metal", "cylinder"),
    part([0, 0.971, -0.422], [0.096, 0.566, 0.096], c, "metal", "cylinder", across),
    ...sides.map((s) =>
      part(
        [s * 0.211, 0.971, -0.374],
        [0.103, 0.12, 0.103],
        s === 1 ? "#88d8e4" : "#ffa68e",
        "paint",
        "cylinder",
        front,
      ),
    ),
    ...(tropical
      ? [
          ...Array.from({ length: 10 }, (_, i) =>
            box(
              0,
              0.099,
              (i - 4.5) * 0.112,
              1.013,
              0.008,
              0.102,
              i % 2 ? "#edaf5e" : "#e2a254",
              "wood",
            ),
          ),
          part([0, 1.943, 0.017], [0.529, 0.306, 0.529], oak, "wood", "dome"),
          ...[0.55, 0.518, 0.435].map((w, i) =>
            part([0, 1.956 + i * 0.043, 0.017], [w, w, 0.811], "#eaae62", "wood", "rim", front),
          ),
          part([0, 1.942, 0.017], [0.477, 0.025, 0.477], brass, "metal", "cylinder"),
          ...sides.flatMap((s) => [
            part([s * 0.129, 2.115, 0.017], [0.315, 0.082, 0.143], "#51904d", "plastic", "sphere", {
              rz: s * 0.23,
            }),
            part([s * 0.074, 2.139, 0.111], [0.108, 0.081, 0.29], "#94bc48", "plastic", "sphere", {
              ry: s * 0.65,
              rx: -0.34,
            }),
            ...[0, 1, 2].map((i) =>
              part(
                [s * (0.069 + i * 0.02), 1.727 + i * 0.138, -0.382],
                [0.15, 0.246, 0.058],
                i === 1 ? "#488d53" : "#8bbd55",
                "plastic",
                "sphere",
                { rz: s * (0.52 + i * 0.26) },
              ),
            ),
          ]),
        ]
      : [
          box(0, 1.147, -0.535, 1.101, 2.145, 0.064, "#6bcace", "paint"),
          box(0, 0.487, -0.499, 1.084, 0.819, 0.019, "#399fae", "glass"),
          ...sides.flatMap((s) => [
            box(s * 0.536, 1.159, 0, 0.024, 2.137, 1.066, "#88ecef", "window"),
            box(s * 0.536, 2.241, 0, 0.068, 0.084, 1.14, porcelain),
            ...sides.map((t) => box(s * 0.536, 1.16, t * 0.539, 0.066, 2.217, 0.066, porcelain)),
          ]),
          box(0, 2.242, -0.539, 1.08, 0.082, 0.06, porcelain),
          part([0, 2.042, 0.017], [0.353, 0.091, 0.353], chrome, "metal", "cylinder"),
          part([0, 1.991, 0.017], [0.304, 0.021, 0.304], steel, "metal", "cylinder"),
        ]),
  ];
}

function toilet(tank: boolean): AssetPart[] {
  const c = tank ? porcelain : chrome;
  const y = tank ? 0.444 : 0.419;
  const z = tank ? 0.057 : 0.023;
  return [
    part([0, 0.116, -0.054], [0.393, 0.232, 0.532], c, tank ? "paint" : "metal", "taper"),
    part([0, 0.029, -0.054], [0.409, 0.058, 0.549], c, "paint", "coach"),
    part([0, y - 0.122, z], [0.564, 0.261, 0.732], c, tank ? "paint" : "metal", "basin"),
    part([0, y - 0.138, z], [0.431, 0.02, 0.56], "#a4e0eb", "glass", "cylinder"),
    part(
      [0, y + 0.002, z],
      [0.586, 0.762, 0.296],
      tank ? "#f3e5cf" : "#687886",
      "plastic",
      "ring",
      front,
    ),
    ...(tank
      ? [
          part([0, 0.528, -0.338], [0.575, 0.718, 0.234], c, "paint", "coach"),
          part([0, 0.884, -0.335], [0.609, 0.062, 0.246], "#f5f5ed", "paint", "coach"),
          part([0, 0.919, -0.339], [0.108, 0.019, 0.081], chrome, "metal", "cylinder"),
          ...sides.map((s) => box(s * 0.132, 0.444, -0.262, 0.079, 0.037, 0.119, chrome, "metal")),
        ]
      : [
          part([0, 0.24, -0.311], [0.462, 0.417, 0.236], "#91a1af", "metal", "coach"),
          part([0, 0.442, -0.362], [0.093, 0.032, 0.092], steel, "metal", "cylinder"),
        ]),
  ];
}

export const bathroomParts: Record<string, AssetPart[]> = {
  ...bathSinks,
  ...bathStorage,
  baklavender: tub(true),
  bakmandi: tub(false),
  baksantorinibiru: santorini(),
  pancurtropis: shower(true),
  showerbox: shower(false),
  kloset: toilet(true),
  klosetbaja: toilet(false),
  urinoir: [
    part([0, 0.46, -0.134], [0.47, 0.791, 0.162], porcelain, "paint", "coach"),
    part([0, 0.457, -0.055], [0.371, 0.643, 0.047], "#dfe7e6", "paint", "coach"),
    ...sides.map((s) =>
      part([s * 0.196, 0.421, -0.025], [0.086, 0.638, 0.2], porcelain, "paint", "coach"),
    ),
    part([0, 0.121, 0.002], [0.49, 0.242, 0.422], porcelain, "paint", "basin"),
    part([0, 0.052, 0.058], [0.078, 0.021, 0.075], chrome, "metal", "cylinder"),
    part([0, 0.761, -0.057], [0.098, 0.041, 0.098], chrome, "metal", "cylinder", front),
  ],
};
