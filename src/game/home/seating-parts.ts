import type { AssetPart } from "@/game/assets/parts";
import { part } from "./decor-part";

const sides = [-1, 1];
const oak = "#cd8d4c",
  teak = "#83472b",
  ink = "#273542",
  ivory = "#fff2d6";
const steel = "#a3b5be",
  gold = "#e7ad52",
  cherry = "#d54139",
  rose = "#e2849c";
const front = { rx: Math.PI / 2 };
function legs(span: number, depth: number, h: number, color: string, metal = false) {
  return sides.flatMap((x) =>
    sides.map((z) =>
      part(
        [x * span, h / 2, z * depth],
        [0.055, h, 0.055],
        color,
        metal ? "metal" : "wood",
        "cylinder",
      ),
    ),
  );
}
function dining(style: "canteen" | "spindle" | "shell") {
  const cafe = style === "canteen",
    wood = style === "spindle";
  const frame = cafe ? steel : oak,
    pad = cafe ? cherry : wood ? "#f6ba59" : "#539cd9";
  return [
    ...legs(0.195, 0.185, 0.43, frame, cafe),
    part([0, 0.43, 0.01], [0.54, 0.08, 0.5], pad, wood ? "wood" : "plastic", "coach"),
    ...sides.map((x) =>
      part(
        [x * 0.2, 0.64, -0.21],
        [0.045, 0.48, 0.04],
        frame,
        cafe ? "metal" : "wood",
        "cylinder",
        { rx: -0.1 },
      ),
    ),
    ...(wood
      ? [
          ...[-0.12, -0.04, 0.04, 0.12].map((x) =>
            part([x, 0.704, -0.222], [0.025, 0.49, 0.022], frame, "wood", "cylinder", { rx: -0.1 }),
          ),
          part([0, 0.93, -0.247], [0.54, 0.12, 0.065], oak),
          ...sides.map((x) =>
            part([x * 0.135, 0.47, 0.02], [0.03, 0.004, 0.42], ivory, "paint", "box"),
          ),
        ]
      : [
          part(
            [0, cafe ? 0.745 : 0.677, -0.216],
            [cafe ? 0.53 : 0.585, cafe ? 0.19 : 0.41, 0.085],
            pad,
            "plastic",
            "coach",
            { rx: -0.11 },
          ),
          ...(cafe
            ? sides.map((x) =>
                part([x * 0.2, 0.75, -0.17], [0.02, 0.02, 0.014], steel, "metal", "sphere"),
              )
            : []),
        ]),
  ];
}
function pedestal(bar: boolean) {
  const metal = bar ? gold : ivory,
    pad = bar ? "#643e33" : cherry;
  return [
    part([0, 0.026, 0], [0.51, 0.052, 0.51], metal, "metal", "cylinder"),
    part([0, 0.07, 0], [0.445, 0.105, 0.445], metal, "metal", "cone"),
    part([0, 0.33, 0], [0.084, 0.53, 0.084], metal, "metal", "cylinder"),
    part([0, 0.23, 0], [0.43, 0.43, 0.43], metal, "metal", "rim", front),
    part([0, 0.226, 0], [0.4, 0.026, 0.023], metal, "metal"),
    part([0, 0.547, 0], [0.55, 0.09, 0.55], metal, "metal", "cylinder"),
    part([0, 0.6, 0], [0.57, bar ? 0.12 : 0.1, 0.57], pad, "fabric", "cylinder"),
    ...(bar
      ? [part([0, 0.755, -0.235], [0.49, 0.295, 0.125], pad, "fabric", "coach", { rx: -0.1 })]
      : []),
  ];
}
const teras = [
  ...legs(0.69, 0.236, 0.465, "#254f48", true),
  ...sides.map((x) =>
    part([x * 0.69, 0.617, -0.259], [0.055, 0.54, 0.045], "#254f48", "metal", "bevel", {
      rx: -0.08,
    }),
  ),
  ...[-0.2, -0.055, 0.09, 0.235].map((z) => part([0, 0.455, z], [1.76, 0.07, 0.13], oak)),
  ...[0.639, 0.81].map((y) => part([0, y, -0.218], [1.76, 0.15, 0.066], teak)),
  ...sides.flatMap((x) =>
    [0.639, 0.81].map((y) =>
      part([x * 0.69, y, -0.18], [0.033, 0.033, 0.014], gold, "metal", "sphere"),
    ),
  ),
];
const halte = [
  part([0, 0.35, 0], [2.01, 0.09, 0.096], steel, "metal"),
  ...sides.flatMap((x) => [
    part([x * 0.77, 0.195, 0], [0.084, 0.375, 0.085], ink, "metal"),
    part([x * 0.77, 0.032, 0], [0.13, 0.064, 0.6], ink, "metal"),
  ]),
  ...[-0.69, 0, 0.69].flatMap((x, i) => {
    const pad = i === 1 ? "#45b7b1" : "#218c99";
    return [
      part([x, 0.432, 0.039], [0.635, 0.076, 0.553], pad, "plastic", "coach"),
      part([x, 0.665, -0.257], [0.635, 0.455, 0.107], pad, "plastic", "coach", { rx: -0.115 }),
      part([x, 0.767, -0.214], [0.17, 0.034, 0.014], ink, "plastic"),
    ];
  }),
];
const studio = [
  ...Array.from({ length: 5 }, (_, i) => {
    const ry = (i * 2 * Math.PI) / 5,
      x = Math.sin(ry),
      z = Math.cos(ry);
    return [
      part([x * 0.315, 0.052, z * 0.315], [0.095, 0.104, 0.09], ink, "rubber", "sphere"),
      part([x * 0.168, 0.115, z * 0.168], [0.065, 0.05, 0.348], steel, "metal", "bevel", { ry }),
    ];
  }).flat(),
  part([0, 0.265, 0], [0.115, 0.29, 0.115], ink, "metal", "cylinder"),
  part([0, 0.441, 0], [0.63, 0.118, 0.633], ink, "fabric", "coach"),
  part([0, 0.722, -0.293], [0.6, 0.61, 0.13], ink, "fabric", "coach", { rx: -0.115 }),
  part([0, 0.659, -0.208], [0.51, 0.19, 0.115], "#ed813e", "fabric", "coach"),
  part([0, 1.047, -0.323], [0.44, 0.17, 0.12], "#414f60", "fabric", "coach"),
  ...sides.flatMap((x) => [
    part([x * 0.331, 0.556, -0.03], [0.042, 0.22, 0.066], steel, "metal"),
    part([x * 0.331, 0.669, -0.01], [0.092, 0.071, 0.371], ink, "plastic"),
  ]),
];
const melati = [
  part([0, 0.111, 0], [0.725, 0.222, 0.725], "#dfac73", "fabric", "cylinder"),
  ...Array.from({ length: 8 }, (_, i) => {
    const ry = (i * Math.PI) / 4;
    return part(
      [Math.sin(ry) * 0.311, 0.283, Math.cos(ry) * 0.311],
      [0.315, 0.354, 0.407],
      ivory,
      "fabric",
      "sphere",
      { ry },
    );
  }),
  part([0, 0.367, 0], [0.575, 0.226, 0.575], "#ffc447", "fabric", "sphere"),
];
function beanbag(penguin: boolean) {
  const pad = penguin ? "#244769" : "#bb2f30",
    inner = penguin ? ivory : "#ea5442";
  return [
    part([0, 0.23, 0], [1.096, 0.46, 1.065], pad, "fabric", "sphere"),
    part([0, 0.536, -0.223], [0.979, 0.831, 0.604], pad, "fabric", "sphere"),
    part([0, 0.394, 0.119], [0.807, 0.132, 0.711], inner, "fabric", "sphere"),
    ...sides.map((x) =>
      part([x * 0.424, 0.464, -0.015], [0.267, 0.319, 0.715], pad, "fabric", "sphere", {
        rx: 0.43,
      }),
    ),
    ...(penguin
      ? [
          part([0, 0.882, -0.249], [0.87, 0.663, 0.598], pad, "fabric", "sphere"),
          ...sides.flatMap((x) => [
            part([x * 0.131, 0.88, -0.053], [0.42, 0.428, 0.218], ivory, "fabric", "sphere"),
            part([x * 0.154, 0.917, 0.052], [0.071, 0.089, 0.039], ink, "plastic", "sphere"),
            part([x * 0.254, 0.139, 0.397], [0.261, 0.127, 0.318], "#f4a330", "fabric", "sphere"),
          ]),
          part([0, 0.82, 0.092], [0.17, 0.093, 0.121], "#f4a330", "fabric", "sphere"),
        ]
      : []),
  ];
}
function sofa(
  width: number,
  count: number,
  frame: string,
  cushion: string,
  accent: string,
  style: "wood" | "steel" | "booth" | "velvet" | "leather",
) {
  const velvet = style === "velvet",
    leather = style === "leather",
    booth = style === "booth",
    steelArm = style === "steel";
  const goldTrim = velvet || leather,
    leg = goldTrim ? gold : steelArm ? steel : teak;
  const inner = width - (booth ? 0.08 : leather ? 0.46 : 0.286),
    section = inner / count;
  const backHeight = booth ? 0.75 : 0.61;
  return [
    ...legs(width / 2 - 0.136, 0.313, 0.22, leg, goldTrim || steelArm),
    part([0, 0.212, 0], [width - 0.092, 0.067, 0.86], leg, goldTrim || steelArm ? "metal" : "wood"),
    part([0, 0.286, 0], [width - 0.025, 0.147, 0.91], frame, "fabric"),
    part(
      [0, 0.311, 0.451],
      [width - 0.062, 0.019, 0.018],
      goldTrim ? gold : accent,
      "fabric",
      "box",
    ),
    part(
      [0, 0.316 + backHeight / 2, -0.344],
      [width - 0.02, backHeight, 0.19],
      frame,
      "fabric",
      "bevel",
    ),
    ...Array.from({ length: count }, (_, i) => {
      const x = section * (i - (count - 1) / 2);
      return [
        part(
          [x, goldTrim ? 0.414 : 0.405, 0.069],
          [section - 0.01, 0.15, 0.756],
          cushion,
          "fabric",
          "coach",
        ),
        ...(!booth && !velvet && !leather
          ? [
              part(
                [x, 0.689, -0.244],
                [section - 0.014, 0.517, 0.227],
                cushion,
                "fabric",
                "coach",
                { rx: -0.133 },
              ),
            ]
          : []),
      ];
    }).flat(),
    ...(booth || velvet
      ? Array.from({ length: count * 3 + 1 }, (_, i) => {
          const step = inner / (count * 3 + 1),
            x = (i - count * 1.5) * step;
          const h = velvet ? 0.748 - 0.163 * Math.abs((2 * x) / inner) : 0.6;
          return part(
            [x, 0.444 + h / 2, -0.239],
            [step + 0.003, h, 0.212],
            cushion,
            "fabric",
            "coach",
            { rx: -0.087 },
          );
        })
      : []),
    ...(leather
      ? [-0.94, -0.63, -0.32, 0, 0.32, 0.63, 0.94].flatMap((x, i) => [
          part([x, 0.734, -0.23], [0.326, 0.493, 0.181], cushion, "fabric", "bevel"),
          part([x, i % 2 ? 0.69 : 0.792, -0.132], [0.046, 0.046, 0.024], gold, "metal", "sphere"),
        ])
      : []),
    ...(!booth
      ? sides.flatMap((side) => {
          const x = side * (width / 2 - (leather ? 0.12 : 0.071));
          if (steelArm)
            return [
              part([x, 0.449, 0.397], [0.044, 0.373, 0.046], leg, "metal"),
              part([x, 0.642, 0.022], [0.055, 0.045, 0.791], leg, "metal"),
              part([x, 0.671, 0.016], [0.079, 0.034, 0.59], frame, "fabric"),
            ];
          return [
            part(
              [x, 0.466, 0.01],
              [leather ? 0.192 : 0.142, 0.375, 0.855],
              frame,
              "fabric",
              "bevel",
            ),
            part(
              [x, 0.654, 0.02],
              [leather ? 0.24 : 0.139, leather ? 0.874 : 0.092, leather ? 0.24 : 0.874],
              leather ? cushion : goldTrim ? gold : leg,
              leather ? "fabric" : velvet ? "metal" : "wood",
              leather ? "cylinder" : "bevel",
              leather ? front : undefined,
            ),
            ...(leather
              ? [part([x, 0.654, 0.459], [0.153, 0.011, 0.153], frame, "fabric", "cylinder", front)]
              : []),
            ...(!goldTrim && count > 1
              ? [
                  part(
                    [x - side * 0.246, 0.629, 0.01],
                    [0.387, 0.356, 0.167],
                    accent,
                    "fabric",
                    "coach",
                    { rx: -0.23, rz: -side * 0.158 },
                  ),
                  part(
                    [x - side * 0.246, 0.639, 0.093],
                    [0.365, 0.04, 0.01],
                    ivory,
                    "fabric",
                    "box",
                    { rx: -0.23, rz: -side * 0.158 },
                  ),
                ]
              : []),
          ];
        })
      : []),
  ];
}
export const seatingParts: Record<string, AssetPart[]> = {
  kantin: dining("canteen"),
  sungkai: dining("spindle"),
  teluk: dining("shell"),
  puding: [
    ...legs(0.166, 0.166, 0.356, teak),
    part([0, 0.35, 0], [0.53, 0.07, 0.53], oak, "wood", "cylinder"),
    part([0, 0.407, 0], [0.576, 0.146, 0.576], "#ec9941", "fabric", "cylinder"),
  ],
  tulip: pedestal(false),
  espresso: pedestal(true),
  teras,
  halte,
  studio,
  melati,
  bara: beanbag(false),
  pingu: beanbag(true),
  lumut: sofa(1.024, 1, "#4b6036", "#8eab5b", oak, "wood"),
  kelopak: sofa(1.12, 1, "#aa4e72", rose, gold, "velvet"),
  malam: sofa(2.094, 2, "#243550", "#3a5374", "#efa955", "wood"),
  kafe: sofa(1.75, 2, "#ae4f60", "#ee99a3", ivory, "booth"),
  arang: sofa(2.052, 2, "#24252d", "#53545b", steel, "steel"),
  ratih: sofa(2.712, 3, "#aa4e72", rose, gold, "velvet"),
  chester: sofa(2.697, 3, "#452721", "#724130", gold, "leather"),
  rotan: sofa(1.94, 2, teak, "#f4d9b3", "#ad5637", "wood"),
};
