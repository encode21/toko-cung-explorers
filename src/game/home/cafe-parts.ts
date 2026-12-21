import { part } from "./decor-part";
import { block } from "./kitchen-parts";
import type { KitchenAppliance, PanelLight } from "./kitchen-appliances";

const dark = "#272936",
  black = "#161621",
  milk = "#fff8ec",
  steel = "#9ba8b9",
  silver = "#d5e2e9",
  red = "#e7293b";
const sides = [-1, 1],
  front = { rx: Math.PI / 2 };
function feet(x: number, z: number) {
  return sides.flatMap((s) =>
    sides.map((j) =>
      part([s * x, 0.028, j * z], [0.074, 0.056, 0.074], black, "rubber", "cylinder"),
    ),
  );
}
function grate(x: number, y: number, z: number, w: number, d: number) {
  return [
    block(x, y, z, w, 0.016, d, dark, "metal"),
    ...Array.from({ length: 6 }, (_, i) =>
      block(x, y + 0.009, z + ((i - 2.5) * d) / 6, w - 0.017, 0.006, d / 14, silver, "metal"),
    ),
  ];
}
function cup(x: number, z: number) {
  return [
    part([x, 0.214, z], [0.129, 0.108, 0.129], milk, "plastic", "cylinder"),
    part([x, 0.268, z], [0.103, 0.003, 0.103], "#754127", "plastic", "cylinder"),
    part([x + 0.066, 0.217, z], [0.072, 0.077, 0.068], milk, "plastic", "ring"),
  ];
}
function espresso(color: string, count: number): KitchenAppliance {
  const single = count === 1,
    pro = count === 3,
    w = single ? 0.45 : pro ? 1.12 : 1.19,
    d = single ? 0.48 : pro ? 0.56 : 0.59;
  const z = d / 2 - 0.061,
    h = pro ? 0.49 : 0.582,
    trim = pro ? color : dark;
  const parts = [
    ...feet(w / 2 - 0.063, d / 2 - 0.089),
    part([0, 0.091, 0], [w, 0.107, d], trim, "paint"),
    part([0, 0.289, -d * 0.301], [w, 0.46, d * 0.398], trim, "paint"),
    block(0, 0.278, -d * 0.099, w - 0.032, 0.276, 0.023, pro ? color : steel, "metal"),
    ...grate(0, 0.148, d * 0.172, w - 0.087, d * 0.48),
    part([0, (h + 0.366) / 2, -0.03], [w, h - 0.366, d - 0.06], trim, "paint"),
    block(0, 0.425, z, w - 0.056, 0.083, 0.018, pro ? color : silver, "metal"),
  ];
  if (pro) {
    for (const side of sides) {
      parts.push(
        block(side * (w / 2 - 0.023), 0.25, 0.002, 0.034, 0.271, 0.113, color, "paint"),
        block(side * (w / 2 - 0.046), 0.54, -0.029, 0.017, 0.103, 0.018, silver, "metal"),
      );
      for (const y of [0.534, 0.57])
        parts.push(
          block(0, y, side * 0.147 - 0.033, w - 0.069, 0.014, 0.014, silver, "metal"),
          block(side * (w / 2 - 0.046), y, -0.034, 0.014, 0.014, 0.304, silver, "metal"),
        );
    }
  }
  const lights: PanelLight[] = [];
  for (let i = 0; i < count; i++) {
    const x = (i - (count - 1) / 2) * (pro ? 0.294 : 0.413);
    parts.push(
      part([x, 0.354, 0.096], [0.136, 0.071, 0.136], steel, "metal", "cylinder"),
      part([x, 0.328, 0.096], [0.145, 0.029, 0.145], silver, "metal", "cylinder"),
      part([x, 0.297, 0.096], [0.038, 0.054, 0.038], dark, "metal", "cylinder"),
      block(x, 0.421, z + 0.012, 0.111, 0.047, 0.013, dark, "plastic"),
      ...sides.map((s) =>
        part(
          [x + s * 0.084, 0.422, z + 0.014],
          [0.028, 0.015, 0.028],
          pro ? milk : black,
          "plastic",
          "cylinder",
          front,
        ),
      ),
      part(
        [x, 0.339, 0.185],
        [0.031, single ? 0.103 : 0.168, 0.031],
        black,
        "rubber",
        "cylinder",
        front,
      ),
    );
    if (!pro) parts.push(...cup(x, 0.089));
    lights.push([x, 0.421, z + 0.02, 0.089, 0.025, "#86ffdb"]);
  }
  for (const side of single ? [1] : sides) {
    const x = side * (w / 2 - 0.094);
    parts.push(
      part([x, 0.297, 0.115], [0.021, 0.177, 0.021], silver, "metal", "cylinder", {
        rz: side * 0.42,
      }),
      part([x + side * 0.033, 0.213, 0.115], [0.028, 0.052, 0.028], black, "rubber", "cylinder"),
    );
  }
  return { parts, lights };
}

function toaster(color: string): KitchenAppliance {
  const parts = [
    ...feet(0.123, 0.089),
    part([-0.014, 0.054, 0], [0.33, 0.046, 0.295], steel, "metal"),
    part([-0.014, 0.156, 0], [0.352, 0.213, 0.303], color, "paint", "coach"),
    part([-0.014, 0.256, 0], [0.268, 0.019, 0.209], silver, "metal"),
    block(0.163, 0.159, 0, 0.009, 0.113, 0.015, dark, "rubber"),
    part([0.175, 0.201, 0], [0.03, 0.025, 0.058], silver, "metal"),
    part([0.076, 0.134, 0.154], [0.045, 0.01, 0.045], silver, "metal", "cylinder", front),
    block(-0.044, 0.133, 0.153, 0.082, 0.023, 0.006, dark, "plastic"),
  ];
  for (const s of sides) {
    const z = s * 0.05;
    parts.push(
      block(-0.015, 0.266, z, 0.233, 0.008, 0.064, black),
      part([-0.013, 0.285, z], [0.181, 0.083, 0.04], "#be6830", "plastic", "coach"),
      part([-0.013, 0.319, z], [0.197, 0.061, 0.05], "#d48c44", "plastic", "coach"),
      part([-0.013, 0.304, z + 0.009], [0.161, 0.073, 0.036], "#ffd794", "plastic", "coach"),
    );
  }
  return { parts, lights: [[-0.044, 0.133, 0.157, 0.069, 0.014, "#ff6336"]] };
}

function grinder(): KitchenAppliance {
  return {
    parts: [
      part([0, 0.032, 0], [0.327, 0.064, 0.38], dark, "plastic", "cylinder"),
      part([0, 0.203, -0.056], [0.285, 0.341, 0.245], dark, "plastic", "coach"),
      part([0, 0.323, -0.018], [0.307, 0.107, 0.312], dark, "plastic", "cylinder"),
      part([0, 0.39, -0.02], [0.11, 0.049, 0.11], steel, "metal", "cylinder"),
      part([0, 0.523, -0.02], [0.34, 0.239, 0.34], "#fff4e4", "window", "cone", { rx: Math.PI }),
      part([0, 0.48, -0.02], [0.2, 0.155, 0.2], "#5e3022", "wood", "cone", { rx: Math.PI }),
      part([0, 0.642, -0.02], [0.337, 0.036, 0.337], dark, "plastic", "cylinder"),
      part([0, 0.15, 0.105], [0.154, 0.171, 0.154], steel, "metal", "cylinder"),
      part([0, 0.239, 0.105], [0.166, 0.016, 0.166], silver, "metal", "cylinder"),
      part([0, 0.249, 0.105], [0.138, 0.012, 0.138], black, "plastic", "cylinder"),
      block(0, 0.323, 0.139, 0.092, 0.047, 0.009, "#4b5662", "plastic"),
      ...sides.map((s) =>
        part([s * 0.084, 0.323, 0.112], [0.028, 0.022, 0.028], silver, "metal", "cylinder", front),
      ),
    ],
    lights: [[0, 0.323, 0.145, 0.072, 0.028, "#a0fafa"]],
  };
}

function microwave(): KitchenAppliance {
  return {
    parts: [
      ...feet(0.249, 0.156),
      part([0, 0.237, -0.016], [0.68, 0.386, 0.478], milk, "paint"),
      part([-0.069, 0.235, 0.222], [0.512, 0.334, 0.027], dark, "plastic"),
      block(-0.083, 0.235, 0.236, 0.419, 0.253, 0.009, "#37465d", "plastic"),
      block(-0.083, 0.138, 0.242, 0.391, 0.008, 0.005, "#72839e", "metal"),
      part([0.161, 0.236, 0.241], [0.025, 0.266, 0.028], silver, "metal"),
      block(0.256, 0.342, 0.225, 0.114, 0.051, 0.01, black, "plastic"),
      ...[0, 1, 2].flatMap((i) =>
        [0, 1, 2, 3].map((j) =>
          block(0.217 + 0.039 * i, 0.282 - j * 0.038, 0.227, 0.028, 0.025, 0.012, steel),
        ),
      ),
      part([0.257, 0.123, 0.228], [0.084, 0.031, 0.011], dark, "plastic"),
      ...Array.from({ length: 8 }, (_, i) =>
        block(0.34, 0.299, -0.178 + i * 0.027, 0.001, 0.119, 0.009, steel),
      ),
    ],
    lights: [
      [0.256, 0.342, 0.232, 0.085, 0.029, "#55ffbb"],
      [-0.083, 0.155, 0.242, 0.386, 0.022, "#ffad52"],
    ],
  };
}

function iceCream(pink: boolean): KitchenAppliance {
  const color = pink ? "#ffb9c2" : "#a4b4c4",
    x = pink ? 0.073 : 0,
    w = pink ? 0.514 : 0.63,
    d = pink ? 0.59 : 0.66,
    h = pink ? 0.87 : 0.92;
  const border = pink ? milk : dark,
    z = d / 2 - 0.116;
  const parts = [
    part([x, 0.046, 0], [w, 0.092, d], color, "paint"),
    part([x, h * 0.51, -0.075], [w, h - 0.106, d - 0.15], color, "paint"),
    part([x, h * 0.622, -0.055], [w, h * 0.654, d - 0.11], color, "paint"),
    part([x, h - 0.034, -0.07], [w * 0.74, 0.067, d * 0.54], border, "plastic"),
    part([x, h - 0.052, z], [w, 0.043, 0.041], pink ? milk : silver, "metal"),
    block(x, h - 0.184, z, 0.361, 0.139, 0.018, dark, "plastic"),
    block(x, 0.413, z, 0.279, 0.207, 0.033, pink ? milk : dark, "metal"),
    part([x, 0.297, z], [0.113, 0.073, 0.112], steel, "metal", "cylinder"),
    part([x, 0.251, z], [0.053, 0.041, 0.053], dark, "metal", "cylinder"),
    part([x, 0.471, z + 0.029], [0.109, 0.083, 0.109], silver, "metal", "cylinder", front),
    part([x, 0.517, z + 0.073], [0.029, 0.174, 0.029], dark, "metal", "cylinder"),
    part([x, 0.613, z + 0.073], [0.053, 0.111, 0.053], black, "rubber", "cylinder"),
    ...grate(x, 0.097, d * 0.329, w * 0.73, 0.185),
  ];
  if (pink) {
    parts.push(
      part([-0.246, 0.443, 0], [0.149, 0.506, 0.149], "#fff2df", "window", "cylinder"),
      ...[0.244, 0.721].map((y) =>
        part([-0.246, y, 0], [0.168, 0.054, 0.168], dark, "metal", "cylinder"),
      ),
      ...Array.from({ length: 5 }, (_, i) =>
        part([-0.246, 0.319 + i * 0.061, 0], [0.126, 0.16, 0.126], "#eda75a", "wood", "cone", {
          rx: Math.PI,
        }),
      ),
    );
  } else {
    for (let i = 0; i < 6; i++)
      parts.push(block(0.315, 0.21 + i * 0.044, -0.118, 0.001, 0.019, 0.278, "#495865"));
  }
  return { parts, lights: [[x, h - 0.184, z + 0.012, 0.202, 0.055, "#83e7ff"]] };
}

function dispenser(): KitchenAppliance {
  const parts = [
    part([0, 0.068, 0], [0.724, 0.136, 0.58], dark, "plastic"),
    part([0, 0.465, -0.122], [0.724, 0.808, 0.336], red, "paint"),
    part([0, 0.739, 0], [0.73, 0.302, 0.566], red, "paint", "coach"),
    ...grate(0, 0.142, 0.165, 0.653, 0.224),
    block(0, 0.372, 0.047, 0.681, 0.461, 0.022, silver, "metal"),
    ...sides.map((s) =>
      part([s * 0.362, 0.408, -0.129], [0.006, 0.593, 0.054], milk, "paint", "box", { rx: -0.29 }),
    ),
    ...sides.map((s) =>
      part([s * 0.156, 0.752, 0.284], [0.312, 0.046, 0.012], milk, "paint", "box", {
        rz: s * 0.18,
      }),
    ),
  ];
  const lights: PanelLight[] = [];
  for (const [i, color] of ["#a575ff", "#4fe09b", "#ff6277", "#ffb637"].entries()) {
    const x = (i - 1.5) * 0.153;
    parts.push(
      part([x, 0.565, 0.18], [0.133, 0.157, 0.154], dark, "plastic"),
      block(x, 0.561, 0.259, 0.096, 0.103, 0.009, color, "paint"),
      part([x, 0.469, 0.184], [0.043, 0.066, 0.043], black, "plastic", "cylinder"),
      block(x, 0.396, 0.115, 0.037, 0.208, 0.012, steel, "metal"),
    );
    lights.push([x, 0.561, 0.265, 0.084, 0.088, color]);
  }
  return { parts, lights };
}

function warmer(): KitchenAppliance {
  const parts = [
    ...feet(0.266, 0.159),
    part([0, 0.126, 0], [0.723, 0.158, 0.482], red, "paint"),
    block(0, 0.12, 0.242, 0.342, 0.084, 0.006, milk),
    part([0, 0.626, 0], [0.73, 0.128, 0.49], red, "paint"),
    block(0, 0.617, 0.244, 0.498, 0.025, 0.002, milk),
    block(0, 0.384, -0.197, 0.594, 0.351, 0.009, "#d9efff", "window"),
    ...sides.flatMap((s) => [
      part([s * 0.258, 0.129, 0.235], [0.081, 0.019, 0.081], dark, "plastic", "cylinder", front),
      block(s * 0.31, 0.382, 0, 0.013, 0.373, 0.396, "#d9efff", "window"),
      ...sides.map((j) => block(s * 0.313, 0.385, j * 0.202, 0.029, 0.369, 0.028, red, "metal")),
    ]),
    ...Array.from({ length: 7 }, (_, i) =>
      part([0, 0.228, -0.171 + i * 0.057], [0.052, 0.647, 0.052], silver, "metal", "cylinder", {
        rz: Math.PI / 2,
      }),
    ),
  ];
  return {
    parts,
    lights: [
      [0, 0.549, 0.191, 0.585, 0.027, "#ffc366"],
      [0, 0.12, 0.246, 0.202, 0.029, "#ff8a56"],
    ],
  };
}

export const cafeMachines: Record<string, KitchenAppliance> = {
  esresto: iceCream(false),
  espink: iceCream(true),
  soda: dispenser(),
  hotdog: warmer(),
  kopitoska: espresso("#3ec7b0", 3),
  kopihitam: espresso("#292734", 3),
  kopikuning: espresso("#ffa930", 3),
  kopimetal: espresso(steel, 1),
  kopimulti: espresso(steel, 2),
  gilingkopi: grinder(),
  toasttoska: toaster("#36d8c2"),
  toastpeach: toaster("#fd725e"),
  toastkrem: toaster("#ffcea7"),
  toastputih: toaster(milk),
  microwave: microwave(),
};
