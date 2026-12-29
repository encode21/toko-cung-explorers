import type { Group } from "three";
import type { CatCoat } from "./catCoats";
import { Pieces } from "./pieces";

export const hex = (c: number) => "#" + c.toString(16).padStart(6, "0");
const sides = [-1, 1];
const pink = "#ffb6bd";
const rose = "#dc7484";

function face(coat: CatCoat) {
  const p = new Pieces(),
    { pattern } = coat;
  const mark = hex(coat.mark),
    light = hex(coat.accent);
  // The cheek markings and the three lines across the forehead share the
  // skull's own surface so that they stay flush in profile and when blinking.
  p.loft(
    hex(coat.base),
    [
      [0, 0.256, 0, 0, 0],
      [0, 0.245, 0, 0.1, 0.082],
      [0, 0.217, 0, 0.18, 0.148],
      [0, 0.17, 0, 0.238, 0.196],
      [0, 0.133, 0, 0.268, 0.221],
      [0, 0.095, 0, 0.289, 0.235],
      [0, 0.057, 0, 0.302, 0.245],
      [0, 0.014, 0, 0.313, 0.25],
      [0, -0.031, 0, 0.318, 0.251],
      [0, -0.068, 0, 0.319, 0.248],
      [0, -0.103, 0, 0.315, 0.243],
      [0, -0.137, 0, 0.302, 0.231],
      [0, -0.172, 0, 0.274, 0.214],
      [0, -0.204, 0, 0.219, 0.18],
      [0, -0.232, 0, 0.15, 0.12],
      [0, -0.25, 0, 0, 0],
    ],
    60,
    (x, y, z) => {
      const ax = Math.abs(x);
      if (pattern === "tabby") {
        const browY = (z > 0 ? 0.075 : 0.028) + (ax > 0.042 ? 0.044 : 0);
        const edge = Math.hypot(ax > 0.042 ? ax - 0.086 : ax, Math.max(0, browY - y));
        if (edge < 0.035) return [mark, (0.035 - edge) / 0.016];
        if (z > -0.048 && z < 0.197) {
          const d = Math.min(Math.abs(y + 0.018 + z * 0.135), Math.abs(y + 0.085 + z * 0.144));
          const rim = 0.032 - Math.hypot(d, Math.max(0, -0.006 - z, z - 0.16));
          if (rim > 0) return [mark, rim / 0.014];
        }
      }
      if (pattern === "tuxedo" || pattern === "bicolor") {
        if ((ax < 0.022 + 0.98 * Math.max(0, 0.068 - y) && z > 0) || (y < -0.125 && z > 0.015))
          return [light, 1];
        if (pattern === "bicolor" && y > 0.082 && (ax < 0.024 || Math.abs(ax - 0.086) < 0.023))
          return [mark, 1];
      }
      if (pattern === "calico") {
        if (ax > 0.055 && y > -0.134 + z * 0.137 && z > -0.152) return [x < 0 ? mark : light, 1];
      }
      if (pattern === "siam" || pattern === "persia") {
        const mask = 0.263 - Math.hypot(x, (y + 0.061) * 1.045);
        if (z > 0 && mask > 0) return [mark, mask / (pattern === "siam" ? 0.113 : 0.3)];
      }
      return undefined;
    },
  );
  if (pattern === "persia") {
    for (const i of sides)
      for (const j of [0, 1, 2]) {
        p.plume(
          hex(coat.base),
          [i * 0.217, -0.021 - j * 0.04, 0.071],
          [i * 0.328, -0.053 - j * 0.048, 0.015],
          [i * (0.366 - 0.021 * j), -0.005 - j * 0.079, -0.08],
          0.052,
          0.839,
        );
      }
  }
  const muzzle = pattern === "solid" ? hex(coat.base) : pattern === "siam" ? mark : "#fff9ec";
  for (const i of sides) {
    p.ball(muzzle, [i * 0.027, -0.143, 0.215], [0.048, 0.042, 0.029]);
    p.loft(
      rose,
      [
        [0, -0.132, 0.245, 0.004, 0.004],
        [i * 0.011, -0.145, 0.244, 0.005, 0.004],
        [i * 0.031, -0.15, 0.244, 0.004, 0.004],
        [i * 0.049, -0.141, 0.241, 0, 0],
      ],
      8,
    );
  }
  p.loft(
    rose,
    [
      [0, -0.092, 0.245, 0.017, 0.009],
      [0, -0.099, 0.249, 0.032, 0.014],
      [0, -0.111, 0.248, 0.023, 0.012],
      [0, -0.124, 0.245, 0.006, 0.007],
      [0, -0.137, 0.244, 0.004, 0.004],
    ],
    12,
  );
  p.ball("#ffd6d2", [-0.009, -0.098, 0.261], [0.008, 0.003, 0.002]);
  return p;
}

function catEar(head: Group, coat: CatCoat, i: number, stage: number) {
  const p = new Pieces(),
    { pattern } = coat;
  const edge =
    pattern === "solid" || pattern === "tuxedo"
      ? hex(coat.base)
      : pattern === "calico" && i > 0
        ? hex(coat.accent)
        : hex(coat.mark);
  const tip = [0.194, 0.285, 0.253, 0.239][stage]! * (pattern === "persia" ? 0.826 : 1);
  p.loft(
    edge,
    [
      [0, -0.055, 0, 0.139, 0.073],
      [i * 0.009, 0.018, 0, 0.124, 0.075],
      [i * 0.052, tip * 0.54, 0, 0.073, 0.05],
      [i * 0.089, tip * 0.921, 0, 0.024, 0.021],
      [i * 0.095, tip, 0, 0, 0],
    ],
    18,
  );
  p.loft(
    pink,
    [
      [0, -0.023, 0.064, 0.101, 0.021],
      [i * 0.022, 0.025, 0.06, 0.092, 0.022],
      [i * 0.053, tip * 0.49, 0.043, 0.061, 0.016],
      [i * 0.085, tip * 0.86, 0.018, 0.014, 0.009],
      [i * 0.087, tip * 0.903, 0.014, 0, 0],
    ],
    18,
  );
  if (pattern === "persia")
    p.plume(
      "#fff7eb",
      [0, 0.05, 0.069],
      [i * 0.062, 0.101, 0.055],
      [i * 0.094, tip + 0.018, 0],
      0.029,
      0.387,
      [1, 0, 0],
    );
  const ear = p.attach(head, [i * 0.158, 0.138, 0.008]);
  ear.name = i > 0 ? "LeftEar" : "RightEar";
  return ear;
}
export function felineHead(body: Group, coat: CatCoat, stage: number, z: number, y: number) {
  const head = face(coat).attach(body, [0, y, z]),
    eyes = new Pieces();
  head.name = "Head";
  head.scale.setScalar([1.137, 1.056, 0.961, 1][stage]!);
  for (const i of sides) {
    const x = 0.128 * i,
      tilt = 0.343 * i,
      r = [1.116, 1.066, 1, 1][stage]!;
    eyes.ball("#fffdf3", [x, 0, 0.204], [0.109 * r, 0.104 * r, 0.037], [0, tilt, 0]);
    eyes.ball(
      hex(i < 0 ? coat.eye : coat.otherEye),
      [x + 0.003 * i, 0, 0.218],
      [0.086 * r, 0.084 * r, 0.029],
      [0, tilt, 0],
    );
    eyes.ball("#1d1a27", [x + 0.001 * i, 0, 0.233], [0.062 * r, 0.068 * r, 0.021], [0, tilt, 0]);
    eyes.ball("#fffdfb", [x - 0.014, 0.03, 0.252 + 0.004 * i], [0.012, 0.012, 0.004]);
    eyes.ball("#fffdfb", [x + 0.026, -0.032, 0.248 - 0.009 * i], [0.005, 0.005, 0.003]);
  }
  const gaze = eyes.attach(head, [0, -0.029, 0]);
  gaze.name = "Eyes";
  return { head, gaze, ears: sides.map((side) => catEar(head, coat, side, stage)) };
}
