import { Group, MeshBasicMaterial } from "three";
import { Pieces } from "./pieces";

export const midnight = "#101323";
const shadow = "#080a15",
  mane = "#1d2237",
  sky = "#40b9fb",
  ice = "#62faff",
  cobalt = "#386ae4";
const shine = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const sides = [-1, 1];

function scale(b: Pieces, x: number, y: number, z: number, size: number) {
  b.box(sky, [x, y, z], [0.009, size, size], 0.002, [0.72, 0, 0]);
}

export function dragonBody(b: Pieces, mounted: boolean, stage: number) {
  const waist = [0.218, 0.19, 0.146, 0.156][stage]!;
  b.loft(
    midnight,
    [
      [0, -0.01, -0.64, 0, 0],
      [0, 0.025, -0.54, 0.173, 0.154],
      [0, 0.035, -0.38, 0.222, 0.204],
      [0, 0.05, -0.17, waist, waist * 0.96],
      [0, 0.04, 0.04, 0.184, 0.185],
      [0, 0.005, 0.28, 0.181 + stage * 0.019, 0.201 + stage * 0.019],
      [0, 0.01, 0.39, 0.209, 0.232],
      [0, 0.03, 0.51, 0.116, 0.135],
      [0, 0.046, 0.55, 0, 0],
    ],
    16,
  );
  // Arching neck and raised, overlapping throat scales.
  b.loft(midnight, [
    [0, 0.01, 0.27, 0.19, 0.192],
    [0, 0.2, 0.37, 0.185, 0.208],
    [0, 0.36, 0.422, 0.156, 0.159],
    [0, 0.51, 0.48, 0.15, 0.158],
    [0, 0.55, 0.53, 0.07, 0.07],
  ]);
  for (let j = 0; j < 6; j++) {
    const y = 0.395 - 0.096 * j,
      z = 0.583 - 0.004 * j - 0.005 * (j - 2) ** 2,
      w = 0.081 + 0.048 * Math.sin(j * 0.58);
    b.ball(j < 2 ? sky : cobalt, [0, y, z], [w, 0.069, 0.035], [0.2, 0, 0]);
    b.ball(j < 2 ? ice : sky, [0, y + 0.009, z + 0.011], [w * 0.89, 0.055, 0.033], [0.2, 0, 0]);
  }
  for (const i of sides) {
    for (let j = 0; j <= stage; j++) {
      const y = 0.54 - j * 0.092;
      b.plume(
        j % 2 ? shadow : mane,
        [0.082 * i, y, 0.425],
        [0.15 * i, y + 0.01, 0.303],
        [i * 0.084, y + 0.047, 0.125 - j * 0.05],
        0.095,
      );
    }
    b.plume(
      midnight,
      [i * 0.14, 0.245, 0.39],
      [i * 0.17, 0.216, 0.559],
      [i * 0.075, 0.036, 0.582],
      0.068,
      0.53,
      [1, 0, 0],
    );
    b.plume(
      sky,
      [i * 0.163, 0.209, 0.465],
      [i * 0.17, 0.146, 0.551],
      [i * 0.073, 0.055, 0.569],
      0.021,
      0.46,
      [1, 0, 0],
    );
    for (const z of [-0.46, -0.385, 0.235, 0.313])
      scale(b, i * (z < 0 ? 0.177 : 0.194), 0.119, z, 0.032);
  }
  if (!mounted && stage > 0)
    for (let j = 0; j < stage * 2 + 1; j++) {
      const z = 0.158 - 0.113 * j,
        y = 0.209 + 0.018 * Math.cos(8 * z) - Math.max(0, -z - 0.46) * 0.45;
      b.plume(
        j < 3 ? mane : j > 4 ? sky : cobalt,
        [0, y - 0.024, z],
        [0, y + stage * 0.047, z - 0.046],
        [0, y + 0.031 * stage, z - 0.056 * stage],
        0.061,
        0.47,
      );
    }
}

export function dragonHead(body: Group, stage: number) {
  const b = new Pieces(),
    markings = new Pieces(),
    iris = new Pieces();
  b.loft(
    midnight,
    [
      [0, 0.015, -0.265, 0, 0],
      [0, 0.017, -0.185, 0.164, 0.15],
      [0, 0.016, -0.056, 0.213, 0.211],
      [0, 0.022, 0.066, 0.2, 0.188],
      [0, 0.005, 0.165, 0.147, 0.13],
      [0, -0.041, 0.23, 0.123, 0.079],
      [0, -0.049, 0.342, 0.112, 0.082],
      [0, -0.052, 0.388, 0.074, 0.059],
      [0, -0.058, 0.405, 0, 0],
    ],
    16,
  );
  b.ball(shadow, [0, -0.11, 0.231], [0.112, 0.052, 0.146]);
  b.plume(mane, [0, 0.074, 0.136], [0, 0.01, 0.262], [0, 0.023, 0.352], 0.066, 0.37, [1, 0, 0]);
  for (const i of sides) {
    b.ball(shadow, [i * 0.066, 0.008, 0.36], [0.017, 0.008, 0.024], [0.38, 0, 0]);
    if (stage > 0) {
      b.plume(
        shadow,
        [0.14 * i, 0.063, -0.043],
        [0.28 * i, 0.155, -0.178],
        [0.255 * i, 0.202, -0.353],
        0.094,
        0.59,
      );
      b.plume(
        mane,
        [0.16 * i, 0.083, -0.052],
        [0.271 * i, 0.146, -0.159],
        [0.251 * i, 0.186, -0.294],
        0.06,
        0.45,
      );
    }
    for (let k = 0; k < stage; k++) {
      const y = 0.049 - k * 0.069;
      b.plume(
        k === 1 ? midnight : mane,
        [0.104 * i, y, -0.03],
        [0.2 * i, y - 0.024, -0.181],
        [i * (0.27 - 0.027 * k), y + 0.08, -0.342 - 0.026 * k],
        0.092,
        0.62,
      );
    }
    // Rounded horn buds become short points, swept scythes and finally forked crowns.
    if (stage === 0) {
      markings.ball(sky, [i * 0.096, 0.197, -0.032], [0.055, 0.068, 0.06]);
    } else if (stage === 1) {
      markings.plume(
        sky,
        [i * 0.093, 0.14, 0.04],
        [i * 0.131, 0.309, -0.012],
        [i * 0.137, 0.309, -0.151],
        0.063,
        0.87,
        [1, 0, 0],
      );
    } else {
      markings.loft(
        sky,
        [
          [0.087 * i, 0.143, 0.062, 0.052, 0.043],
          [0.109 * i, 0.237, -0.033, 0.069, 0.054],
          [0.129 * i, 0.284, -0.146, 0.055, 0.048],
          [0.156 * i, 0.268, -0.255, 0.038, 0.034],
          [0.19 * i, 0.27, -0.34, 0.022, 0.025],
          [0.202 * i, 0.351, -0.405, 0, 0],
        ],
        10,
      );
      markings.plume(
        ice,
        [0.069 * i, 0.191, 0.051],
        [0.082 * i, 0.394, -0.13],
        [0.15 * i, 0.301, -0.23],
        0.019,
        0.6,
        [1, 0, 0],
      );
      for (const [x, y, z, r] of [
        [0.12, 0.267, -0.093, 0.063],
        [0.156, 0.269, -0.252, 0.039],
      ] as const) {
        b.tube(cobalt, [x * i, y, z], r, r, 0.012, [1.56, 0, 0], 12);
      }
    }
    if (stage === 3) {
      markings.plume(
        ice,
        [0.124 * i, 0.254, -0.127],
        [0.176 * i, 0.338, -0.155],
        [0.202 * i, 0.437, -0.275],
        0.038,
        0.94,
        [1, 0, 0],
      );
      b.plume(
        "#fff4e4",
        [i * 0.094, -0.075, 0.29],
        [i * 0.119, -0.165, 0.297],
        [i * 0.092, -0.205, 0.229],
        0.028,
        0.94,
        [1, 0, 0],
      );
    }
    const slope = stage * 0.136;
    const eyeHeight = 0.079 - 0.012 * stage;
    b.ball(
      shadow,
      [0.174 * i, 0.035, 0.117],
      [0.044, eyeHeight + 0.022, 0.101],
      [slope, -0.51 * i, 0],
    );
    iris.ball(ice, [0.193 * i, 0, 0.126], [0.034, eyeHeight, 0.082], [slope, -0.51 * i, 0]);
    iris.ball(
      "#0779b7",
      [0.201 * i, 0.002, 0.145],
      [0.027, eyeHeight * 0.9, 0.045],
      [slope, -0.51 * i, 0],
    );
    iris.ball(
      shadow,
      [0.22 * i, 0.003, 0.14],
      [0.019, eyeHeight * 0.88, 0.039 - 0.008 * stage],
      [0.11, -0.42 * i, 0],
    );
    iris.ball("#ffffff", [0.236 * i, 0.022, 0.138], [0.011, 0.013, 0.012]);
    if (stage >= 2)
      b.plume(
        mane,
        [0.132 * i, 0.064, 0.213],
        [0.218 * i, 0.125, 0.097],
        [0.241 * i, 0.131, -0.063],
        0.04,
        0.55,
      );
    for (let j = 0; j < stage; j++) {
      markings.plume(
        j === 1 ? ice : sky,
        [(0.17 - 0.013 * j) * i, -0.012 - 0.028 * j, 0.164],
        [0.223 * i, -0.018 - 0.036 * j, 0.045],
        [(0.251 - 0.018 * j) * i, 0.032 - 0.048 * j, -0.113 - 0.034 * j],
        0.009,
        0.56,
      );
      markings.ball(
        j === 1 ? ice : sky,
        [(0.158 + 0.021 * j) * i, 0.129 + 0.014 * j, 0.141 - 0.05 * j],
        [0.014, 0.011, 0.032],
        [0.23, -0.41 * i, 0],
      );
    }
  }
  const head = b.attach(body, [0, 0.562, 0.545]);
  head.add(markings.mesh(shine));
  const eyes = new Group();
  eyes.position.y = 0.037;
  eyes.add(iris.mesh(shine));
  head.add(eyes);
  return { head, eyes };
}

export function dragonTail(body: Group, stage: number) {
  const base = new Pieces();
  base.loft(midnight, [
    [0, 0, 0, 0.136, 0.126],
    [0, -0.03, -0.16, 0.101, 0.094],
    [0, -0.1, -0.33, 0.067, 0.061],
    [0, -0.123, -0.53, 0.046, 0.044],
  ]);
  for (let k = 0; k <= stage; k++) {
    const y = 0.091 - k * 0.046,
      z = -0.04 - k * 0.095;
    base.plume(
      k < 2 ? sky : cobalt,
      [0, y, z],
      [0, y + 0.077, z - 0.054],
      [0, y + 0.059, z - 0.163],
      0.04,
      0.4,
    );
  }
  for (const i of sides) scale(base, i * 0.081, -0.066, -0.238, 0.027);
  base.ball(midnight, [0, -0.123, -0.516], [0.046, 0.046, 0.046]);
  const tail = base.attach(body, [0, 0.039, -0.485]);
  const end = new Pieces(),
    blue = new Pieces();
  end.loft(midnight, [
    [0, 0, 0.041, 0.047, 0.045],
    [0, 0.008, -0.16, 0.041, 0.038],
    [0, 0.042, -0.365, 0.04, 0.047],
    [0, 0.077, -0.642, 0, 0],
  ]);
  if (stage > 1)
    end.plume(shadow, [0, 0.047, -0.21], [0, 0.119, -0.312], [0, 0.257, -0.349], 0.065);
  end.plume(midnight, [0, 0.046, -0.22], [0, -0.019, -0.471], [0, -0.023, -0.666], 0.069);
  blue.plume(sky, [0, 0.05, -0.295], [0, 0.218, -0.503], [0, 0.184, -0.758], 0.105, 0.63);
  if (stage >= 2)
    blue.plume(ice, [0, 0.147, -0.453], [0, 0.268, -0.651], [0, 0.161, -0.837], 0.074, 0.67);
  if (stage === 3)
    blue.plume(cobalt, [0, 0.013, -0.278], [0, 0.051, -0.438], [0, 0.129, -0.587], 0.061, 0.96);
  const tip = end.attach(tail, [0, -0.123, -0.515]);
  tip.add(blue.mesh(shine));
  return { tail, tip };
}

export function dragonWings(body: Group) {
  return sides.map((i) => {
    const w = new Pieces();
    w.membrane("#2051a1", i);
    w.plume(midnight, [0, 0, 0], [i * 0.228, 0.38, 0.017], [i * 0.435, 0.392, -0.117], 0.069, 0.74);
    for (let j = 0; j < 5; j++) {
      const f = j / 4;
      w.plume(
        j ? sky : midnight,
        [i * 0.37, 0.37, -0.1],
        [i * (0.814 - 0.42 * f), 0.51 - 0.38 * f, -0.128 - 0.35 * f],
        [i * (1.15 - 0.94 * f), 0.48 - 0.75 * f, -0.18 - 0.57 * f],
        j ? 0.018 : 0.049,
        0.75,
      );
    }
    const wing = w.attach(body, [i * 0.165, 0.144, 0.23]);
    wing.name = i > 0 ? "WingLeft" : "WingRight";
    wing.visible = false;
    return wing;
  });
}
