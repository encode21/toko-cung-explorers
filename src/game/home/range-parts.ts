import { part } from "./decor-part";
import { block, cabinet, finishes, vintageFinishes, type Cabinet } from "./kitchen-parts";
import type { KitchenAppliance, BurnerLight, PanelLight } from "./kitchen-appliances";

const sides = [-1, 1],
  white = "#fff9ec",
  chrome = "#d4e0ec",
  black = "#1b1e2c",
  steel = "#8997a8",
  glass = "#29354b";
const front = { rx: Math.PI / 2 };
function dial(x: number, y: number, color: string, size = 0.074) {
  return [
    part([x, y, 0.423], [size, 0.046, size], color, "metal", "cylinder", front),
    block(
      x,
      y + size * 0.22,
      0.447,
      0.007,
      size * 0.33,
      0.004,
      color === black ? white : black,
      "paint",
    ),
  ];
}

function drawers({ body }: Cabinet) {
  return [
    block(0, 0.965, -0.413, 1.4, 0.09, 0.074, white, "plastic"),
    ...[-1, 0, 1].flatMap((i) => {
      const count = i === 0 ? 3 : 4,
        h = 0.714 / count;
      return Array.from({ length: count }, (_, j) => {
        const y = 0.086 + (j + 0.5) * h,
          x = i * 0.482;
        return [
          block(x, y, 0.403, i === 0 ? 0.56 : 0.365, h - 0.02, 0.038, body, "paint"),
          part([x, y, 0.43], [0.06, 0.04, 0.06], chrome, "metal", "cylinder", front),
        ];
      }).flat();
    }),
  ];
}

function vintageRange({ body }: Cabinet) {
  return [
    block(0, 0.722, 0.402, 1.35, 0.149, 0.036, body, "paint"),
    ...[-0.43, -0.144, 0.144, 0.43].flatMap((x) => dial(x, 0.72, chrome, 0.086)),
    ...sides.flatMap((s) => [
      block(s * 0.337, 0.431, 0.403, 0.63, 0.362, 0.039, body, "paint"),
      block(s * 0.337, 0.166, 0.403, 0.63, 0.114, 0.039, body, "paint"),
      part([s * 0.072, 0.476, 0.43], [0.08, 0.04, 0.08], chrome, "metal", "cylinder", front),
    ]),
  ];
}

function ovenPanel({ body, style, trim }: Cabinet) {
  const vintage = style === "vintage",
    brass = style === "mewah" || style === "mocha";
  const pull = brass ? trim : chrome;
  const width = vintage ? 0.796 : 1.15;
  return [
    block(0, 0.444, 0.396, 1.32, 0.694, 0.023, body),
    ...(vintage
      ? sides.flatMap((s) => [
          block(s * 0.545, 0.37, 0.409, 0.202, 0.505, 0.014, white),
          block(s * 0.545, 0.37, 0.417, 0.166, 0.469, 0.014, body),
        ])
      : []),
    block(0, 0.369, 0.409, width, 0.513, 0.013, vintage ? white : trim, "metal"),
    block(0, 0.369, 0.417, width - 0.055, 0.465, 0.011, black, "plastic"),
    block(0, 0.342, 0.424, width - 0.143, 0.31, 0.007, glass, "plastic"),
    ...[0.22, 0.295].map((y) =>
      block(0, y, 0.429, width - 0.146, 0.012, 0.004, "#566582", "metal"),
    ),
    part([0, 0.564, 0.434], [width - 0.103, 0.032, 0.03], pull, "metal"),
    ...sides.flatMap((s) => [
      block(s * (width * 0.5 - 0.096), 0.564, 0.427, 0.034, 0.039, 0.034, pull, "metal"),
      ...dial(s * 0.518, 0.71, pull, 0.094),
    ]),
    ...(vintage
      ? dial(0, 0.71, chrome, 0.095)
      : [block(0, 0.71, 0.411, 0.36, 0.092, 0.018, black, "plastic")]),
  ];
}

function range(spec: Cabinet, gas: boolean): KitchenAppliance {
  const vintage = spec.style === "vintage",
    blue = spec.style === "santorini";
  const framed = blue && !gas;
  const panel = vintage ? vintageRange : framed ? ovenPanel : undefined;
  const parts = cabinet(spec, false, panel);
  const burners: BurnerLight[] = [];
  const gold = spec.style === "mewah";
  if (blue && gas) {
    for (const i of [-1, 0, 1]) {
      parts.push(block(i * 0.45, 0.442, 0.423, 0.216, 0.704, 0.008, "#4b76ff"));
      for (const s of sides)
        parts.push(block(s * 0.686, 0.441, i * 0.264, 0.009, 0.71, 0.128, "#4b76ff"));
    }
  }
  if (!vintage) {
    parts.push(
      block(0, 0.927, 0, 1.221, 0.014, 0.748, gold ? spec.trim : black, "metal"),
      block(
        0,
        0.934,
        0,
        1.193,
        0.006,
        0.722,
        gas ? "#929bab" : blue ? "#e0e7f5" : black,
        "plastic",
      ),
    );
  }
  for (const side of sides) {
    for (const row of blue ? [0] : sides) {
      const x = side * 0.31,
        z = row * 0.19,
        d = blue ? 0.326 : row === side ? 0.284 : 0.222;
      if (gas) {
        parts.push(
          part([x, 0.95, z], [d * 0.51, 0.064, d * 0.51], black, "metal", "cylinder"),
          part([x, 0.958, z], [d, d, 0.248], black, "metal", "ring", front),
          block(x, 0.993, z, d + 0.038, 0.045, 0.028, black, "metal"),
          block(x, 0.993, z, 0.028, 0.045, d + 0.038, black, "metal"),
        );
        burners.push([x, 0.989, z, d * 0.67, "#3ad9ff"]);
      } else {
        parts.push(
          part([x, 0.938, z], [d, d, 0.04], blue ? "#9aaedd" : "#8596b1", "metal", "rim", front),
        );
        burners.push([x, 0.939, z, d * 0.94, "#ff4933"]);
      }
    }
  }
  if (gas && !vintage) {
    // These controls sit below the worktop.
    parts.push(block(0, 0.757, 0.429, 1.14, 0.086, 0.008, gold ? spec.body : spec.stone, "metal"));
    for (const x of blue ? [-0.23, 0.23] : [0.02, 0.167, 0.314, 0.461]) {
      parts.push(
        part(
          [x, 0.757, 0.439],
          [0.066, 0.017, 0.066],
          blue ? spec.body : gold ? spec.trim : black,
          "metal",
          "cylinder",
          front,
        ),
        block(x, 0.77, 0.448, 0.009, 0.026, 0.002, white),
      );
    }
  }
  return { parts, burners };
}

function deckOven(): KitchenAppliance {
  const parts = [
    part([0, 0.801, -0.02], [1.356, 1.298, 0.89], "#b1bfcc", "metal"),
    block(0, 1.31, 0.422, 1.313, 0.16, 0.022, chrome, "metal"),
    block(-0.501, 1.308, 0.435, 0.224, 0.054, 0.006, glass, "metal"),
  ];
  const lights: PanelLight[] = [];
  for (const s of sides)
    for (const end of sides) {
      parts.push(
        block(s * 0.557, 0.151, end * 0.337, 0.08, 0.115, 0.077, steel, "metal"),
        part([s * 0.557, 0.083, end * 0.337], [0.166, 0.081, 0.166], black, "rubber", "cylinder", {
          rz: Math.PI / 2,
        }),
        part([s * 0.557, 0.083, end * 0.337], [0.078, 0.085, 0.078], chrome, "metal", "cylinder", {
          rz: Math.PI / 2,
        }),
      );
    }
  for (const y of [0.36, 0.706, 1.052]) {
    parts.push(
      block(0, y, 0.424, 1.313, 0.329, 0.018, black, "metal"),
      block(-0.116, y, 0.436, 1.034, 0.279, 0.019, steel, "metal"),
      block(-0.116, y - 0.028, 0.448, 0.892, 0.182, 0.009, glass, "plastic"),
      part([-0.116, y + 0.092, 0.448], [0.98, 0.036, 0.034], chrome, "metal"),
      block(0.521, y + 0.064, 0.438, 0.139, 0.041, 0.018, "#b62739", "paint"),
      ...sides.map((s) =>
        part(
          [0.52 + s * 0.041, y - 0.062, 0.438],
          [0.053, 0.024, 0.053],
          s === 1 ? "#42ce83" : chrome,
          "plastic",
          "cylinder",
          front,
        ),
      ),
    );
    for (const side of sides)
      for (let i = 0; i < 7; i++)
        parts.push(
          block(side * 0.679, y, -0.301 + 0.053 * i, 0.002, 0.133, 0.019, "#485766", "metal"),
        );
    lights.push(
      [0.521, y + 0.064, 0.448, 0.127, 0.035, "#ff6f46"],
      [-0.116, y - 0.082, 0.454, 0.803, 0.016, "#ffa247"],
    );
  }
  return { parts, lights };
}

function oven(spec: Cabinet): KitchenAppliance {
  const width = spec.style === "vintage" ? 0.585 : 0.934;
  return {
    parts: cabinet(spec, false, ovenPanel),
    lights: [
      [0, 0.247, 0.432, width, 0.023, "#fa812a"],
      [0, 0.32, 0.432, width, 0.012, "#ffc163"],
    ],
  };
}

export const ranges: Record<string, KitchenAppliance> = { ovendeck: deckOven() };
for (const [color, spec] of Object.entries(vintageFinishes)) {
  ranges["ovenvint" + color] = oven(spec);
  ranges["mejavint" + color] = { parts: cabinet(spec, false, drawers) };
  ranges["gasvint" + color] = range(spec, true);
}
for (const [name, spec] of Object.entries(finishes)) {
  if (name !== "ceria" && name !== "santorini") ranges["oven" + name] = oven(spec);
  if (name !== "ceria") ranges["gas" + name] = range(spec, true);
  ranges["induksi" + (name === "ceria" ? "natal" : name)] = range(spec, false);
}
