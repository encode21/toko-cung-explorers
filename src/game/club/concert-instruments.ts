import type { AssetPart } from "@/game/assets/parts";

// Stage-local coordinates. The players look towards +Z, the audience sees the backs of the keys.
export const instruments: AssetPart[] = [];
const steel = "#c6d4da",
  gold = "#ffbd51",
  ivory = "#fff3dc",
  teal = "#13b5b9";
const coal = "#151d2c",
  slate = "#37465c",
  coral = "#ef593f";
const sides = [-1, 1];
const front = { rx: Math.PI / 2 };

function at(x: number, z: number) {
  return (
    dx: number,
    y: number,
    dz: number,
    size: AssetPart["s"],
    color: string,
    shape: NonNullable<AssetPart["shape"]> = "box",
    rotation: Pick<AssetPart, "rx" | "ry" | "rz"> = {},
  ) => {
    instruments.push({
      p: [x + dx, 0.4 + y, z + dz],
      s: size,
      shape,
      color,
      ...rotation,
      finish: color === steel || color === gold ? "metal" : "paint",
    });
  };
}

const drum = at(3.45, -10.6);
drum(0, 0.4, 0.27, [0.74, 0.65, 0.74], teal, "cylinder", front);
for (const sign of sides) {
  drum(0, 0.4, 0.27 + sign * 0.32, [0.79, 0.06, 0.79], steel, "cylinder", front);
  drum(0, 0.4, 0.27 + sign * 0.355, [0.715, 0.022, 0.715], coal, "cylinder", front);
  drum(sign * 0.39, 0.136, 0.48, [0.033, 0.29, 0.033], steel, "box", { rz: sign * 0.52 });
}
// Small wave motif on the kick head and the same chrome hoops on the toms.
[0.08, 0.17, 0.29, 0.13, 0.2, 0.09, 0.05].forEach((h, i) =>
  drum((i - 3) * 0.054, 0.4, 0.641, [0.033, h, 0.012], i === 3 ? gold : ivory),
);
function tom(x: number, y: number, z: number, d: number, h: number) {
  drum(x, y, z, [d, h, d], teal, "cylinder");
  for (const sign of sides) {
    drum(x, y + (sign * h) / 2, z, [d + 0.03, 0.033, d + 0.03], steel, "cylinder");
    for (const back of sides)
      drum(x + sign * d * 0.35, y, z + back * d * 0.35, [0.026, h, 0.026], steel);
  }
  drum(x, y + h / 2 + 0.018, z, [d - 0.025, 0.012, d - 0.025], ivory, "cylinder");
}
drum(0, 0.81, 0.22, [0.04, 0.22, 0.04], steel);
drum(0, 0.89, 0.22, [0.47, 0.032, 0.032], steel);
for (const sign of sides) {
  tom(sign * 0.217, 0.965, 0.22, 0.37, 0.283);
  tom(sign * 0.652, 0.592, -0.055, 0.485, sign < 0 ? 0.432 : 0.188);
  for (const leg of sides)
    drum(sign * 0.652 + leg * 0.184, 0.273, -0.055, [0.03, 0.546, 0.03], steel);
}
drum(0, 0.275, -0.638, [0.058, 0.55, 0.058], steel);
drum(0, 0.034, -0.638, [0.33, 0.068, 0.33], slate, "cylinder");
drum(0, 0.54, -0.638, [0.423, 0.12, 0.423], coal, "cylinder");

function cymbal(x: number, z: number, h: number, d: number, tilt: number) {
  drum(x, h / 2 + 0.03, z, [0.03, h + 0.06, 0.03], steel);
  for (const s of sides)
    drum(x + s * 0.099, 0.078, z, [0.025, 0.24, 0.035], steel, "box", { rz: s * 0.92 });
  drum(x, 0.023, z, [0.04, 0.046, 0.382], slate);
  drum(x, h, z, [d, 0.024, d], gold, "cylinder", { rz: tilt });
  drum(x, h + 0.02, z, [d * 0.31, 0.086, d * 0.31], gold, "dome", { rz: tilt });
  drum(x, h + 0.064, z, [0.055, 0.043, 0.055], coal, "cylinder");
  if (!tilt) drum(x, h - 0.05, z, [d, 0.018, d], gold, "cylinder");
}
cymbal(-0.866, 0.438, 1.44, 0.74, -0.19);
cymbal(0.83, 0.46, 1.324, 0.686, 0.21);
cymbal(0.749, -0.532, 1.028, 0.455, 0);

const keys = at(-3.616, -10.6);
for (const s of sides) {
  keys(0, 0.436, s * 0.029, [0.058, 1.286, 0.054], coal, "box", { rz: s * 0.902 });
  keys(s * 0.494, 0.036, 0, [0.072, 0.072, 0.51], slate);
  keys(s * 0.494, 0.849, 0, [0.06, 0.06, 0.41], coal);
}
keys(0, 0.436, 0.075, [0.125, 0.054, 0.125], steel, "cylinder", front);
keys(0, 0.922, 0, [1.637, 0.144, 0.488], coral, "bevel");
keys(0, 0.997, 0.102, [1.39, 0.024, 0.243], coal);
keys(0, 0.93, 0.244, [1.363, 0.05, 0.009], coal);
keys(0, 0.93, 0.251, [0.262, 0.029, 0.01], ivory);
for (let i = 0; i < 28; i++) {
  keys((i - 13.5) * 0.05, 1, -0.124, [0.047, 0.04, 0.228], ivory);
  if (![2, 6].includes(i % 7)) keys((i - 13) * 0.05, 1.032, -0.077, [0.029, 0.042, 0.14], coal);
}
for (let i = 0; i < 5; i++)
  keys(-0.562 + i * 0.081, 1.033, 0.1, [0.044, 0.055, 0.044], steel, "cylinder");
keys(0, 1.014, 0.1, [0.226, 0.014, 0.1], teal);

const amp = at(-4.928, -10.6);
amp(0, 0.402, 0, [0.75, 0.804, 0.51], coal, "bevel");
amp(0, 0.36, 0.257, [0.681, 0.616, 0.019], slate);
amp(0, 0.731, 0.26, [0.66, 0.09, 0.019], gold);
for (let i = 0; i < 5; i++)
  amp(-0.231 + i * 0.091, 0.73, 0.281, [0.046, 0.033, 0.046], coal, "cylinder", front);
amp(0, 0.352, 0.275, [0.546, 0.023, 0.546], coal, "cylinder", front);
amp(0, 0.352, 0.29, [0.402, 0.019, 0.402], slate, "cylinder", front);
amp(0, 0.352, 0.3, [0.164, 0.04, 0.164], coal, "cylinder", front);

const guitar = at(-2.286, -10.6);
// A double cutaway, contrasting pickguard, frets and a six-in-line headstock.
guitar(0, 0.402, -0.102, [0.044, 0.804, 0.044], coal);
guitar(0, 0.023, -0.213, [0.05, 0.046, 0.35], coal);
guitar(0, 0.163, -0.032, [0.172, 0.032, 0.165], coal);
guitar(0, 0.781, -0.044, [0.149, 0.044, 0.149], coal);
guitar(0, 0.32, 0, [0.473, 0.099, 0.433], coral, "cylinder", front);
guitar(0, 0.483, 0, [0.316, 0.098, 0.303], coral);
for (const s of sides) {
  guitar(s * 0.124, 0.114, 0.039, [0.038, 0.259, 0.038], coal, "box", { rz: s * 0.67 });
  guitar(s * 0.145, 0.599, 0, [0.124, 0.229 + s * 0.063, 0.096], coral, "bevel", { rz: -s * 0.31 });
}
guitar(0.04, 0.389, 0.053, [0.251, 0.011, 0.31], ivory, "cylinder", front);
guitar(0, 0.881, 0.026, [0.092, 0.071, 0.842], coal, "box", front);
for (let i = 0; i < 12; i++) guitar(0, 0.601 + i * 0.058, 0.064, [0.092, 0.009, 0.008], steel);
for (const y of [0.255, 0.343, 0.437])
  guitar(0, y, 0.069, [0.146, 0.034, 0.026], y === 0.255 ? steel : coal);
for (const dx of [-0.024, 0, 0.024]) guitar(dx, 0.774, 0.083, [0.004, 1.04, 0.004], steel);
guitar(-0.015, 1.393, 0.027, [0.122, 0.23, 0.072], gold, "bevel", { rz: 0.18 });
for (let i = 0; i < 6; i++)
  guitar(-0.07 - i * 0.006, 1.316 + i * 0.033, 0.027, [0.062, 0.019, 0.033], steel);

const mic = at(0, -8.35);
mic(0, 0.025, 0, [0.38, 0.05, 0.38], coal, "cylinder");
mic(0, 0.637, 0, [0.038, 1.245, 0.038], steel, "cylinder");
mic(0, 0.939, 0, [0.06, 0.144, 0.06], coal, "cylinder");
mic(0, 1.262, 0, [0.072, 0.302, 0.072], coal, "cylinder", { rx: 1.77 });
mic(0, 1.283, -0.108, [0.084, 0.034, 0.084], gold, "cylinder", { rx: 1.77 });
mic(0, 1.296, -0.17, [0.125, 0.125, 0.145], steel, "sphere");
for (const sign of sides) {
  const wedge = at(sign * 3.55, -7.32);
  wedge(0, 0.093, 0, [0.93, 0.186, 0.596], coal, "bevel");
  wedge(0, 0.229, 0.182, [0.909, 0.163, 0.217], coal);
  wedge(0, 0.227, 0.018, [0.918, 0.163, 0.58], coal, "box", { rx: -0.51 });
  wedge(0, 0.302, -0.027, [0.801, 0.017, 0.456], slate, "box", { rx: -0.51 });
  wedge(0, 0.159, 0.3, [0.168, 0.026, 0.012], gold);
}
