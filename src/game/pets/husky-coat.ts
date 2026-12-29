import { CatmullRomCurve3, type Group, MathUtils, TubeGeometry, Vector3 } from "three";
import { Pieces, articulate } from "./pieces";

// Relative proportions before each stage's uniform world scale.
export const huskyGrowth = [
  { spine: 0.76, head: 1.035, tail: 0.68, paw: 1.36, cuff: 1.435 },
  { spine: 0.87, head: 0.85, tail: 0.8, paw: 1.27, cuff: 1.435 },
  { spine: 1, head: 0.77, tail: 0.9, paw: 1.14, cuff: 1.29 },
  { spine: 0.98, head: 0.775, tail: 0.936, paw: 1.23, cuff: 1.435 },
] as const;
export const fog = "#4c5572",
  snow = "#fffaf6";
const sides = [-1, 1];
const { smoothstep } = MathUtils;

export function huskyBody(b: Pieces, stage: number, accessory: number) {
  const chest = [0.244, 0.232, 0.225, 0.253][stage]!,
    waist = [0.211, 0.195, 0.168, 0.189][stage]!;
  b.loft(
    fog,
    [
      [0, 0.014, -0.542, 0, 0],
      [0, 0.014, -0.497, 0.12, 0.139],
      [0, 0.023, -0.392, 0.196, 0.199],
      [0, 0.032, -0.285, 0.213, 0.216],
      [0, 0.036, -0.096, waist, 0.184],
      [0, 0.054, 0.063, waist + 0.017, 0.211],
      [0, 0.063, 0.205, chest, 0.257],
      [0, 0.082, 0.297, chest, 0.244],
      [0, 0.17, 0.366, 0.232, 0.223],
      [0, 0.256, 0.382, 0.205, 0.182],
      [0, 0.354, 0.414, 0.163, 0.142],
      [0, 0.44, 0.434, 0, 0],
    ],
    24,
    (x, y, z) => {
      const bib = z - 0.159 - Math.abs(x) * 0.69 - y * 0.29;
      const belly = 0.029 - y - Math.abs(x) * 0.43;
      const frost = Math.max(bib, belly);
      if (frost > 0) return [snow, smoothstep(frost, 0, 0.096)];
      return ["#8691aa", 0.31 * (1 - smoothstep(y, -0.11, 0.254))];
    },
    { neckSmoothing: 23, subdivisions: 4 },
  );

  // Layer the white bib like nested leaves, following the curve of the chest.
  b.loft(
    snow,
    [
      [0, 0.213, 0.417, 0.183, 0.107],
      [0, 0.124, 0.45, 0.202, 0.126],
      [0, 0.035, 0.462, 0.186, 0.122],
      [0, -0.073, 0.441, 0.143, 0.103],
      [0, -0.142, 0.394, 0.084, 0.066],
      [0, -0.19, 0.366, 0, 0],
    ],
    18,
  );
  for (const s of sides)
    for (let j = 0; j < 3; j++) {
      const y = 0.14 - 0.067 * j,
        x = 0.147 - 0.02 * j;
      b.plume(
        snow,
        [x * s, y, 0.422],
        [s * (x + 0.087), y - 0.061, 0.423],
        [s * (x + 0.09), y - 0.143, 0.349],
        0.076,
        0.76,
        [1, 0, 0],
      );
    }
  b.plume(snow, [0, 0.078, 0.516], [0, -0.024, 0.599], [0, -0.141, 0.502], 0.105, 0.45, [1, 0, 0]);
  for (const s of sides) {
    b.plume(
      snow,
      [s * 0.059, 0.067, 0.511],
      [s * 0.12, -0.015, 0.559],
      [s * 0.169, -0.075, 0.503],
      0.06,
      0.65,
      [1, 0, 0],
    );
    b.plume(
      snow,
      [s * 0.043, -0.04, 0.477],
      [s * 0.056, -0.113, 0.54],
      [s * 0.022, -0.169, 0.441],
      0.039,
      0.62,
      [1, 0, 0],
    );
  }
  if (accessory < 2) return;
  // The collar follows the sloping nape. Display the blue medal with both rewards.
  const band = accessory === 3 ? "#df3046" : "#1eabb2";
  const loop = new CatmullRomCurve3(
    [
      new Vector3(0, 0.079, 0.581),
      new Vector3(0.151, 0.095, 0.54),
      new Vector3(0.236, 0.169, 0.38),
      new Vector3(0.193, 0.228, 0.227),
      new Vector3(0, 0.313, 0.132),
      new Vector3(-0.193, 0.228, 0.227),
      new Vector3(-0.236, 0.169, 0.38),
      new Vector3(-0.151, 0.095, 0.54),
    ],
    true,
  );
  b.geometry(new TubeGeometry(loop, 36, accessory === 3 ? 0.028 : 0.019, 8, true), band);
  if (accessory === 3) {
    b.plume(
      band,
      [-0.021, 0.081, 0.585],
      [-0.14, 0.005, 0.603],
      [-0.168, -0.124, 0.534],
      0.057,
      0.44,
      [1, 0, 0],
    );
    b.plume(
      "#ff5362",
      [-0.025, 0.086, 0.586],
      [-0.096, 0.019, 0.631],
      [-0.096, -0.136, 0.543],
      0.049,
      0.46,
      [1, 0, 0],
    );
  }
  b.ring("#ffd684", [0, 0.052, 0.612], 0.017, 0.006, [0, Math.PI / 2, 0]);
  b.ball("#233c64", [0, -0.009, 0.618], [0.057, 0.057, 0.022]);
  b.ring("#ffc66b", [0, -0.009, 0.631], 0.046, 0.006, [0, 0, 0]);
  b.ball("#269ce7", [0, -0.009, 0.634], [0.043, 0.043, 0.016]);
  for (let i = 0; i < 3; i++)
    b.box("#ecfcff", [0, -0.009, 0.651], [0.05, 0.006, 0.003], 0.001, [0, 0, (i * Math.PI) / 3]);
}

export function huskyTail(body: Group) {
  const brush = new Pieces();
  brush.loft(
    fog,
    [
      [0, 0, 0.059, 0.046, 0.051],
      [0, 0.024, -0.048, 0.084, 0.088],
      [0, 0.067, -0.168, 0.099, 0.1],
      [0, 0.155, -0.27, 0.116, 0.123],
      [0, 0.28, -0.308, 0.134, 0.134],
      [0, 0.407, -0.273, 0.122, 0.129],
      [0, 0.477, -0.177, 0.099, 0.113],
      [0, 0.485, -0.067, 0.078, 0.087],
      [0, 0.441, 0.027, 0.046, 0.053],
      [0, 0.363, 0.056, 0, 0],
    ],
    18,
    (_x, y, z) => {
      const white = y + 0.34 * z - 0.204 + 0.012 * Math.sin(z * 75 + _x * 28);
      return white > 0
        ? [snow, smoothstep(white, 0, 0.046)]
        : ["#8692ab", 0.63 * smoothstep(y, 0, 0.37)];
    },
  );
  for (const s of sides) {
    brush.plume(
      snow,
      [s * 0.042, 0.415, -0.199],
      [s * 0.106, 0.471, -0.101],
      [s * 0.029, 0.405, 0.024],
      0.043,
      0.6,
    );
  }
  const { skin: tail, bones } = articulate(
    brush,
    [
      [0, 0, 0],
      [0, 0.21, -0.277],
    ],
    (_x, y) => smoothstep(y, 0.063, 0.359),
    0.86,
  );
  tail.name = "Tail";
  tail.position.set(0, 0.064, -0.433);
  body.add(tail);
  return { tail, tip: bones[1]! };
}
