import type { AssetPart } from "@/game/assets/parts";
import { part } from "./decor-part";

const sides = [-1, 1],
  honey = "#d89559",
  cocoa = "#603427",
  crust = "#b55727",
  golden = "#ef9b45",
  cream = "#fff2ce",
  berry = "#eb3755",
  navy = "#272334",
  metal = "#abbccb";
function board(x: number, y: number, z: number, w: number, h: number, d: number, c: string) {
  return part([x, y, z], [w, h, d], c, "wood", "box");
}
function cake(x: number, base: number, z: number, chocolate = false) {
  const layer = (y: number, diameter: number, h: number, c: string) =>
    part([x, base + y, z], [diameter, h, diameter], c, "plastic", "cylinder");
  const sponge = chocolate ? "#602a25" : "#ffc275";
  const filling = chocolate ? "#fff3cf" : "#ef5c74";
  return [
    layer(0.012, 0.338, 0.024, "#fcfbf1"),
    layer(0.026, 0.31, 0.009, "#e2b56e"),
    layer(0.052, 0.234, 0.046, sponge),
    layer(0.085, 0.234, 0.022, filling),
    layer(0.119, 0.234, 0.048, sponge),
    layer(0.149, 0.246, 0.024, chocolate ? "#91452d" : cream),
    ...[-1, 0, 1].map((i) =>
      part(
        [x + 0.067 * i, base + 0.169, z - 0.028 + Math.abs(i) * 0.042],
        [0.067, 0.037, 0.068],
        cream,
        "plastic",
        "dome",
      ),
    ),
    part([x, base + 0.199, z + 0.023], [0.076, 0.077, 0.074], berry, "plastic", "sphere"),
    ...sides.map((s) =>
      part(
        [x + s * 0.032, base + 0.19, z + 0.011],
        [0.047, 0.014, 0.024],
        "#64a554",
        "plastic",
        "box",
        { rz: s * 0.5 },
      ),
    ),
  ];
}
function roll(x: number, y: number, z: number) {
  // Soft loaf and three diagonal scores in the crust.
  const w = 0.304,
    d = 0.174;
  return [
    part([x, y + 0.038, z], [w, 0.069, d], crust, "plastic", "bevel"),
    part([x, y + 0.054, z], [w + 0.005, 0.134, d + 0.005], golden, "plastic", "dome"),
    ...[-1, 0, 1].map((i) =>
      part(
        [x + i * 0.068, y + 0.113 - 0.008 * Math.abs(i), z],
        [0.085, 0.018, 0.026],
        "#ffe2a3",
        "plastic",
        "box",
        { ry: 1.15 },
      ),
    ),
  ];
}
function stripedCounter(width: number, depth: number) {
  return [
    board(0, 0.045, 0, width - 0.105, 0.09, depth - 0.104, cocoa),
    ...Array.from({ length: 5 }, (_, i) =>
      board(0, 0.162 + i * 0.144, 0, width - 0.028, 0.144, depth - 0.03, i % 2 ? "#b77345" : cocoa),
    ),
    board(0, 0.831, 0, width, 0.042, depth, "#482a26"),
    board(0, 0.886, 0, width, 0.068, depth, honey),
  ];
}

function breadDisplay() {
  return [
    ...stripedCounter(1.6, 0.9),
    board(0, 1.247, -0.307, 1.52, 0.65, 0.042, cream),
    board(0, 1.545, -0.059, 1.56, 0.07, 0.544, honey),
    ...sides.flatMap((s) => [
      board(s * 0.751, 1.222, -0.285, 0.053, 0.61, 0.064, cocoa),
      part([s * 0.748, 1.239, 0.291], [0.05, 0.662, 0.044], honey, "wood", "box", { rx: -0.29 }),
    ]),
    ...sides.map((s) =>
      part([s * 0.681, 1.233, 0.29], [0.081, 0.625, 0.004], "#ddf8ff", "window", "box", {
        rx: -0.29,
      }),
    ),
    part([0, 1.234, 0.29], [0.033, 0.63, 0.03], honey, "wood", "box", { rx: -0.29 }),
    board(0, 1.193, 0.002, 1.502, 0.052, 0.597, honey),
    ...[0.922, 1.22].flatMap((y, i) => [
      ...sides.flatMap((s) => [
        board(s * 0.369, y + 0.019, 0.008, 0.68, 0.038, 0.432, "#573225"),
        board(s * 0.369, y + 0.042, 0.008, 0.648, 0.009, 0.392, cream),
        ...(i === 1
          ? [-1, 1].flatMap((j) => roll(s * 0.369 + j * 0.161, y + 0.045, 0.008))
          : [-1, 0, 1].flatMap((j) => [
              part(
                [s * 0.369 + j * 0.182, y + 0.108, 0],
                [0.139, 0.111, 0.302],
                s < 0 ? "#f1c267" : cocoa,
                "plastic",
                "bevel",
              ),
              board(
                s * 0.369 + j * 0.182,
                y + 0.166,
                0,
                0.048,
                0.012,
                0.249,
                s < 0 ? cream : "#b97152",
              ),
            ])),
        board(s * 0.367, y + 0.03, i ? 0.306 : 0.418, 0.145, 0.078, 0.025, "#ffedbd"),
        board(s * 0.367, y + 0.03, i ? 0.321 : 0.433, 0.094, 0.016, 0.006, cocoa),
      ]),
    ]),
  ];
}

function bun(x: number, y: number, z: number) {
  return [
    part([x, y + 0.023, z], [0.198, 0.046, 0.198], "#bd622d", "plastic", "cylinder"),
    part([x, y + 0.04, z], [0.207, 0.18, 0.207], "#f5ab52", "plastic", "dome"),
    ...sides.map((s) =>
      part([x, y + 0.124, z], [0.112, 0.013, 0.021], cream, "plastic", "box", { ry: s * 0.74 }),
    ),
  ];
}

function rollingRack() {
  return [
    ...sides.flatMap((i) =>
      sides.flatMap((j) => [
        part(
          [i * 0.427, 0.074, j * 0.355],
          [0.148, 0.073, 0.148],
          "#343848",
          "rubber",
          "cylinder",
          { rz: Math.PI / 2 },
        ),
        part([i * 0.427, 0.074, j * 0.355], [0.066, 0.081, 0.066], metal, "metal", "cylinder", {
          rz: Math.PI / 2,
        }),
        board(i * 0.441, 0.58, j * 0.39, 0.061, 0.938, 0.058, metal),
        board(i * 0.44, 0.15, j * 0.376, 0.084, 0.09, 0.102, "#8394a2"),
      ]),
    ),
    board(0, 0.19, 0, 0.964, 0.061, 0.84, "#c2cfdb"),
    part([0, 1.045, 0], [1, 0.07, 0.9], "#dfebef", "metal"),
    ...Array.from({ length: 4 }, (_, i) => {
      const y = 0.28 + i * 0.19;
      return [
        board(0, y, 0, 0.816, 0.027, 0.768, "#414c5a"),
        board(0, y + 0.023, 0.377, 0.826, 0.026, 0.019, "#8598af"),
        ...sides.map((s) => board(s * 0.412, y - 0.006, 0, 0.038, 0.043, 0.777, "#778491")),
        ...(i % 2
          ? [-1, 0, 1].flatMap((s) => bun(s * 0.237, y + 0.014, 0.232))
          : roll(i === 0 ? 0.116 : -0.179, y + 0.014, 0.233)),
      ];
    }).flat(),
  ];
}

function sweetCase() {
  // Bent glazing follows the timber end ribs from the shelf to the rear rail.
  const segments = [
    [0.233, 0.208, 0.332, 0],
    [0.211, 0.433, 0.141, -0.32],
    [0.146, 0.553, 0.146, -0.785],
    [0.026, 0.61, 0.135, -1.25],
    [-0.131, 0.627, 0.188, -Math.PI / 2],
  ] as const;
  return [
    board(0, 0.035, 0, 1.12, 0.07, 0.514, "#ae6345"),
    board(0, 0.058, 0.252, 1.12, 0.019, 0.016, "#ffc876"),
    board(0, 0.348, -0.215, 1.083, 0.023, 0.03, navy),
    board(0, 0.357, -0.013, 1.067, 0.041, 0.441, honey),
    ...sides.flatMap((s) => [
      board(s * 0.531, 0.348, -0.222, 0.041, 0.599, 0.045, navy),
      ...segments.map(([z, y, l, rx]) =>
        part([s * 0.531, y, z], [0.039, l, 0.036], navy, "metal", "box", { rx }),
      ),
      ...cake(s * 0.262, 0.071, -0.002),
      ...cake(s * 0.262, 0.378, -0.017, true),
    ]),
    ...segments
      .slice(-2)
      .map(([z, y, l, rx]) =>
        part([0, y, z], [1.036, l, 0.003], "#faffff", "window", "box", { rx }),
      ),
    board(0, 0.627, -0.219, 1.097, 0.038, 0.031, navy),
  ];
}
export const bakeryParts: Record<string, AssetPart[]> = {
  displayroti: breadDisplay(),
  mejaroti: stripedCounter(1.4, 0.9),
  rakroti: rollingRack(),
  showkue: sweetCase(),
};
