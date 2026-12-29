import { Group, MathUtils, MeshBasicMaterial } from "three";
import type { FlightStroke } from "./flight-stroke";
import { Pieces, articulate } from "./pieces";

export const midnight = "#101323";
const shadow = "#080a15",
  mane = "#1d2237",
  sky = "#40b9fb",
  ice = "#62faff",
  cobalt = "#386ae4";
const shine = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const sides = [-1, 1];

export function dragonBody(b: Pieces, mounted: boolean, stage: number) {
  const waist = [0.218, 0.19, 0.146, 0.156][stage]!;
  b.loft(
    midnight,
    [
      [0, -0.01, -0.64, 0, 0],
      [0, 0.025, -0.54, 0.173, 0.154],
      [0, 0.035, -0.38, 0.222, 0.204],
      [0, 0.05, -0.17, waist, waist * 0.96],
      [0, 0.038, 0.033, 0.184, 0.189],
      [0, 0.039, 0.175, 0.183 + 0.016 * stage, 0.214 + 0.018 * stage],
      [0, 0.069, 0.29, 0.19 + 0.014 * stage, 0.235 + 0.014 * stage],
      [0, 0.142, 0.365, 0.202, 0.229],
      [0, 0.255, 0.41, 0.17, 0.184],
      [0, 0.385, 0.441, 0.158, 0.167],
      [0, 0.49, 0.481, 0.146, 0.15],
      [0, 0.552, 0.522, 0.082, 0.086],
      [0, 0.579, 0.544, 0, 0],
    ],
    22,
    undefined,
    { neckSmoothing: 7 },
  );
  // Short overlapping throat scales hug the neck as it widens into the chest.
  for (let j = 0; j < 6; j++) {
    const y = 0.395 - 0.096 * j,
      z = 0.592 - 0.007 * j - 0.005 * (j - 2) ** 2,
      w = 0.081 + 0.048 * Math.sin(j * 0.58);
    b.ball(j < 2 ? sky : cobalt, [0, y, z], [w, 0.067, 0.028], [0.2, 0, 0]);
    b.ball(j < 2 ? ice : sky, [0, y + 0.009, z + 0.007], [w * 0.89, 0.055, 0.027], [0.2, 0, 0]);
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
      [0, 0.016, -0.056, 0.227, 0.211],
      [0, 0.022, 0.066, 0.211, 0.188],
      [0, 0.005, 0.165, 0.147, 0.13],
      [0, -0.041, 0.23, 0.123, 0.079],
      [0, -0.049, 0.342, 0.112, 0.082],
      [0, -0.052, 0.388, 0.074, 0.059],
      [0, -0.058, 0.405, 0, 0],
    ],
    24,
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
  base.loft(
    midnight,
    [
      [0, 0, 0, 0.136, 0.126],
      [0, -0.03, -0.16, 0.101, 0.094],
      [0, -0.1, -0.33, 0.067, 0.061],
      [0, -0.123, -0.515, 0.047, 0.045],
      [0, -0.115, -0.675, 0.041, 0.038],
      [0, -0.081, -0.88, 0.04, 0.047],
      [0, -0.046, -1.157, 0, 0],
    ],
    16,
    (x, y, z) => {
      const distance = Math.abs(y + 0.064) + Math.abs(z + 0.238);
      if (Math.abs(x) > 0.061 && distance < 0.039) return [sky, 1 - distance / 0.051];
      return undefined;
    },
  );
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
  const { skin: tail, bones } = articulate(
    base,
    [
      [0, 0, 0],
      [0, -0.123, -0.515],
    ],
    (_x, _y, z) => MathUtils.smoothstep(-z, 0.32, 0.713),
    1.54,
  );
  tail.name = "Tail";
  tail.position.set(0, 0.039, -0.485);
  body.add(tail);
  const tip = bones[1]!,
    end = new Pieces(),
    blue = new Pieces();
  if (stage > 1)
    end.plume(shadow, [0, 0.047, -0.21], [0, 0.119, -0.312], [0, 0.257, -0.349], 0.065);
  end.plume(midnight, [0, 0.046, -0.22], [0, -0.019, -0.471], [0, -0.023, -0.666], 0.069);
  blue.plume(sky, [0, 0.05, -0.295], [0, 0.218, -0.503], [0, 0.184, -0.758], 0.105, 0.63);
  if (stage >= 2)
    blue.plume(ice, [0, 0.147, -0.453], [0, 0.268, -0.651], [0, 0.161, -0.837], 0.074, 0.67);
  if (stage === 3)
    blue.plume(cobalt, [0, 0.013, -0.278], [0, 0.051, -0.438], [0, 0.129, -0.587], 0.061, 0.96);
  tip.add(end.mesh());
  tip.add(blue.mesh(shine));
  return { tail, tip };
}

export function dragonWings(body: Group, stage: number) {
  const growth = [0.54, 0.72, 0.88, 1][stage]!;
  const wings = sides.map((i) => {
    const w = new Pieces();
    w.membrane("#2051a1", i);
    w.plume(
      midnight,
      [0, 0, 0],
      [i * 0.302, 0.25, -0.123],
      [i * 0.435, 0.392, -0.117],
      0.069,
      0.74,
    );
    for (let j = 0; j < 5; j++) {
      const f = j / 4;
      w.plume(
        j ? sky : midnight,
        [i * 0.37, 0.37, -0.1],
        [i * (0.76 - 0.47 * f), 0.425 - 0.375 * f, -0.14 - 0.285 * f],
        [i * (1.15 - 0.94 * f), 0.48 - 0.75 * f, -0.18 - 0.57 * f],
        j ? 0.018 : 0.049,
        0.75,
      );
    }
    const wing = w.attach(body, [i * 0.155, 0.124, 0.07]);
    wing.name = i > 0 ? "WingLeft" : "WingRight";
    return { wing, i };
  });
  function pose(air: number, breath: number, stroke: FlightStroke | null) {
    const power = stroke?.power ?? 0,
      phase = stroke?.phase ?? 0,
      glide = stroke?.glide ?? 0,
      dive = stroke?.dive ?? 0;
    const fold = (1 - air) * growth,
      span = 1.36 * air;
    // Turn the trailing edge down against the flank and sweep the wrist
    // behind the saddle. Keep a small fan open even on a resting hatchling.
    const sweep = 0.148 * power * Math.sin(phase + 0.882) + 0.119 * glide + 0.643 * dive;
    const beat = 0.166 + 0.602 * power * Math.sin(phase) - 0.219 * glide;
    for (const { wing, i } of wings) {
      wing.position.z = MathUtils.lerp(0.07, 0.23, air);
      // Tuck the inner membrane clear of the feet as the dragon dives.
      wing.scale.set(0.88 * fold + span, 0.4 * fold + span, 0.61 * fold + span * (1 - 0.53 * dive));
      wing.rotation.set(
        MathUtils.lerp(-1.04, -1.03 * dive, air),
        i * MathUtils.lerp(0.68, sweep, air),
        i * MathUtils.lerp(0.46 + 0.025 * breath, beat, air),
        "YZX",
      );
    }
  }
  pose(0, 0, null);
  return pose;
}
