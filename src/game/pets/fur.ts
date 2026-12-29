import { Group } from "three";
import { Pieces } from "./pieces";
export type Furry = "oyen" | "persia" | "shiba" | "husky";
export const coat = {
  oyen: "#ff9e32",
  persia: "#fff9ed",
  shiba: "#efa642",
  husky: "#242635",
};
const mask = { oyen: "#ce571b", persia: "#855044", shiba: "#c06125", husky: "#101223" };
export const cream = "#fff5dd";
const ink = "#241926",
  pink = "#fd9791",
  sides = [-1, 1];

export function furBody(b: Pieces, kind: Furry, cat: boolean, stage: number) {
  const fur = coat[kind],
    white = kind === "husky" ? "#fff" : cream;
  const waist = [1.09, 1.035, 0.86, 0.91][stage]!,
    chest = [0.94, 1, 1.02, 1.17][stage]!;
  if (cat) {
    b.loft(
      fur,
      [
        [0, 0, -0.439, 0, 0],
        [0, 0.006, -0.363, 0.174, 0.17],
        [0, 0, -0.191, 0.223, 0.225],
        [0, -0.015, 0.005, 0.214 * waist, 0.186 * waist],
        [0, 0.006, 0.214, 0.211 * chest, 0.2 * chest],
        [0, 0.007, 0.34, 0.149, 0.151],
        [0, 0.018, 0.405, 0, 0],
      ],
      24,
      kind === "oyen"
        ? (x, y, z) => {
            // Stripe roots follow the skin as the waist changes shape.
            const d = Math.abs(z + 0.09 - 0.14 * Math.round((z + 0.09) / 0.14));
            const edge = 0.025 + 0.014 * stage - d - Math.abs(x) * 0.09;
            if (z > -0.31 && z < 0.12 && y > 0.1 - stage * 0.054 && edge > 0)
              return [mask.oyen, edge / 0.032];
            return undefined;
          }
        : undefined,
    );
  } else {
    b.loft(fur, [
      [0, 0.02, -0.546, 0, 0],
      [0, 0.036, -0.45, 0.16, 0.157],
      [0, 0.031, -0.33, 0.201, 0.19],
      [0, 0.045, -0.127, 0.16 * waist, 0.14 * waist],
      [0, 0.019, 0.097, 0.183, 0.187],
      [0, 0.017, 0.268, 0.208 * chest, 0.224 * chest],
      [0, 0.043, 0.385, 0.165, 0.154],
      [0, 0.056, 0.465, 0, 0],
    ]);
    b.loft(fur, [
      [0, 0.084, 0.235, 0.195, 0.18],
      [0, 0.211, 0.337, 0.181, 0.19],
      [0, 0.311, 0.425, 0.152, 0.157],
    ]);
    b.ball(white, [0, 0.049, 0.356], [0.17, 0.219, 0.144]);
  }
  if (kind === "husky" || kind === "persia") {
    b.ball(white, [0, 0.201, 0.25], [0.223, 0.142, 0.223]);
    for (const i of sides)
      for (let j = 0; j < stage; j++) {
        const volume = (kind === "persia" ? 0.023 : 0.018) * stage;
        b.plume(
          white,
          [i * 0.083, 0.207, 0.316 - j * 0.05],
          [i * (0.237 + volume), 0.159, 0.381 - j * 0.102],
          [i * (0.213 + volume), 0.045 - volume, 0.333 - j * 0.149],
          0.08,
          0.68,
          [1, 0, 0],
        );
      }
    b.plume(
      white,
      [0, 0.201, 0.373],
      [0, 0.068, 0.508],
      [0, -0.125, 0.444],
      0.137,
      0.46,
      [1, 0, 0],
    );
  }
}

export function furHead(body: Group, kind: Furry, cat: boolean, stage: number) {
  const b = new Pieces(),
    iris = new Pieces();
  const fur = coat[kind],
    trim = mask[kind],
    husky = kind === "husky",
    persian = kind === "persia",
    white = husky ? "#ffffff" : cream;
  // A rounded forehead blends into wider cheeks and a short feline or longer canine muzzle.
  const w = cat ? 0.31 : 0.248,
    h = cat ? 0.271 : 0.226;
  b.loft(
    fur,
    [
      [0, 0.01, -0.252, 0, 0],
      [0, 0.005, -0.164, w * 0.803, h * 0.807],
      [0, 0, -0.039, w, h],
      [0, -0.012, 0.088, w * 0.938, h * 0.959],
      [0, -0.034, 0.188, w * 0.715, h * 0.712],
      [0, -0.05, 0.248, w * 0.36, h * 0.421],
      [0, -0.05, 0.263, 0, 0],
    ],
    36,
    (x, y, z) => {
      const a = Math.abs(x);
      if (z < 0) return;
      // Feather the colour boundaries on the skull, without floating decals above the eyes.
      if (kind === "oyen" && y > 0.085) {
        const stripe = Math.max(
          Math.min(0.051 - a, y - 0.085),
          Math.min(0.048 - Math.abs(a - 0.097), y - 0.137),
        );
        if (stripe > 0) return [trim, stripe / 0.037];
      }
      if (husky) {
        const blaze = Math.min(0.058 - a, 0.216 - y);
        const patch = 0.139 - Math.hypot(a - 0.11, (y + 0.035) * 0.773);
        if (Math.max(blaze, patch) > 0) return [white, Math.max(blaze, patch) / 0.034];
      }
      if (persian) {
        const patch = 0.143 - Math.hypot(a - 0.139, (y + 0.032) * 0.802);
        if (patch > 0) return ["#aa715a", patch / 0.061];
      }
      if (y < -0.068 && z > 0.049 && a < w * (cat ? 0.57 : 0.87))
        return [white, Math.min(-y - 0.068, w * (cat ? 0.57 : 0.87) - a, z - 0.049) / 0.042];
      return undefined;
    },
  );
  for (const i of sides) {
    const x = i * w;
    const ear = persian || husky ? trim : fur;
    if ((kind === "shiba" && (stage === 0 || (stage === 1 && i === 1))) || (husky && stage === 0)) {
      b.loft(husky ? trim : "#db8432", [
        [x * 0.56, 0.14, -0.03, 0.051, 0.042],
        [x * 0.823, 0.14, -0.069, 0.092, 0.09],
        [x * 1.008, 0.011, -0.116, 0.067, 0.122],
        [x * 1.035, -0.095, -0.15, 0.047, 0.081],
        [x * 1.021, -0.137, -0.166, 0, 0],
      ]);
    } else {
      // Young ears fold outwards. The junior phase has oversized upright ears.
      const tipHeight = (cat ? 0.392 : 0.379) * [0.84, 1.12, 1, 0.96][stage]!;
      const tipX = x * [0.95, 0.816, 0.932, 0.831][stage]!;
      b.loft(
        ear,
        [
          [x * 0.57, 0.103, -0.047, 0.124, 0.097],
          [x * 0.647, 0.196, -0.055, 0.109, 0.081],
          [tipX * 0.914, tipHeight * 0.775, -0.055, 0.063, 0.046],
          [tipX, tipHeight - 0.019, -0.048, 0.016, 0.019],
          [tipX, tipHeight, -0.043, 0, 0],
        ],
        10,
      );
      b.plume(
        cat ? pink : "#efab88",
        [x * 0.604, 0.174, 0.024],
        [(x * 0.647 + tipX) * 0.5, 0.5 * (tipHeight + 0.118), 0.009],
        [tipX * 0.97, tipHeight - 0.042, -0.03],
        0.059,
        0.255,
        [1, 0, 0],
      );
      if (stage === 3 && cat) {
        b.plume(
          ear,
          [tipX * 0.9, tipHeight - 0.08, -0.045],
          [tipX * 1.025, tipHeight, -0.08],
          [tipX * 1.11, tipHeight + 0.052, -0.135],
          0.029,
          0.57,
          [1, 0, 0],
        );
      }
    }
    if (stage > 0 && (husky || persian || stage >= 2)) {
      const sideFur = husky || persian ? white : fur;
      const tuftX = x * ((persian ? 1.02 : 0.91) + stage * 0.111);
      b.plume(
        sideFur,
        [x * 0.57, 0.056, 0.03],
        [x * 1.05, 0.042, 0.012],
        [tuftX, 0.077, -0.096],
        0.075,
        0.66,
      );
      if (stage >= 2) {
        b.plume(
          sideFur,
          [x * 0.566, 0.074, 0.036],
          [x * 1.064, 0.049, 0.049],
          [tuftX * 1.04, -0.047, -0.056],
          0.093,
          0.67,
        );
        if (stage === 3)
          b.plume(
            sideFur,
            [x * 0.61, -0.041, 0.058],
            [x * 1.07, -0.06, 0.021],
            [tuftX * 0.9, -0.17, -0.086],
            0.076,
            0.74,
          );
      }
    }
    const eyeX = i * (cat ? 0.132 : 0.109);
    if (!cat) {
      b.ball(
        white,
        [0.119 * i, -0.098, 0.144],
        [0.119, 0.088, 0.066],
        [0.02, 0.644 * i, -0.225 * i],
      );
      if (stage < 2)
        b.ball(white, [eyeX, 0.103, 0.187], [0.049, 0.025, 0.026], [0, 0.44 * i, 0.205 * i]);
    }
    if (cat) {
      if (stage < 2)
        b.ball("#ffa09b", [i * 0.205, -0.097, 0.177], [0.045, 0.019, 0.017], [0, 0.71 * i, 0]);
      for (let j = 0; j < 1 + Math.floor((stage + 1) / 2); j++)
        b.plume(
          "#735042",
          [0.177 * i, -0.098 - j * 0.028, 0.19],
          [0.264 * i, -0.089 - j * 0.05, 0.19],
          [i * (0.319 + 0.03 * stage), -0.06 - j * 0.069, 0.163],
          0.005,
          0.96,
        );
    }
    // Iris, dark pupil and two reflections stay together while blinking.
    const yaw = i * 0.434;
    const radius = (cat ? 0.086 : 0.062) * (1.09 - 0.054 * stage);
    const tilt = [0, 0.06, 0.19, 0.31][stage]! * i;
    const height = radius * [1.11, 1.04, 0.88, 0.694][stage]!;
    if (stage >= 2) {
      b.ball(
        trim,
        [eyeX, height * 0.82 + (cat ? -0.011 : 0.012), 0.219],
        [radius * 1.21, 0.024, 0.033],
        [0, yaw, tilt],
      );
    }
    iris.ball(ink, [eyeX, 0, 0.217], [radius, height, 0.04], [0, yaw, tilt]);
    iris.ball(
      husky || persian ? "#62daf7" : kind === "oyen" ? "#83c58b" : "#bd6c2c",
      [eyeX + i * 0.006, -0.007, 0.232],
      [radius * 0.865, height * 0.84, 0.031],
      [0, yaw, tilt],
    );
    iris.ball(
      ink,
      [eyeX + i * 0.012, 0.002, 0.242],
      [radius * (cat ? 0.74 - stage * 0.15 : 0.68 - stage * 0.05), height * 0.81, 0.029],
      [0, yaw, tilt],
    );
    const glint = 0.023 - 0.003 * stage;
    iris.ball("#fff", [eyeX - 0.006, height * 0.33, 0.27], [glint, glint, 0.01]);
    if (stage < 2) iris.ball("#fffcf3", [eyeX + i * 0.034, -0.028, 0.263], [0.009, 0.009, 0.007]);
  }
  if (cat) {
    for (const i of sides) {
      b.ball(white, [0.052 * i, -0.103, 0.236], [0.077, 0.056, 0.043]);
      b.ball(ink, [0.022 * i, -0.122, 0.278], [0.025, 0.006, 0.006], [0, 0, 0.19 * i]);
    }
    b.loft(
      "#ae5552",
      [
        [0, -0.047, 0.273, 0.019, 0.016],
        [0, -0.063, 0.276, 0.034, 0.016],
        [0, -0.091, 0.276, 0, 0],
      ],
      10,
    );
  } else {
    const muzzle = [0.312, 0.345, 0.379, 0.411][stage]!;
    b.ball(ink, [0, -0.126, muzzle - 0.067], [0.085, 0.053, 0.048]);
    if (stage >= 2)
      b.loft(white, [
        [0, -0.128, 0.146, 0.103, 0.083],
        [0, -0.155, 0.251, 0.095, 0.051],
        [0, -0.166, muzzle - 0.055, 0.074, 0.033],
        [0, -0.154, muzzle - 0.022, 0, 0],
      ]);
    if (stage < 2)
      b.ball("#fa7385", [0, -0.164, muzzle - 0.052], [0.045, 0.054, 0.02], [-0.32, 0, 0]);
    b.loft(white, [
      [0, -0.071, 0.164, 0.135, 0.118],
      [0, -0.069, 0.245, 0.118, 0.087],
      [0, -0.062, muzzle - 0.022, 0.087, 0.059],
      [0, -0.056, muzzle, 0, 0],
    ]);
    b.ball(ink, [0, -0.021, muzzle - 0.028], [0.066, 0.045, 0.033]);
    b.ball("#625968", [-0.013, -0.004, muzzle + 0.002], [0.026, 0.009, 0.004]);
  }
  if (stage === 3) {
    for (const i of sides) {
      const z = cat ? 0.257 : 0.332,
        x = i * (cat ? 0.067 : 0.086);
      b.plume(
        "#fff6d9",
        [x, -0.104, z],
        [x, -0.148, z + 0.013],
        [x * 0.954, cat ? -0.18 : -0.21, z - 0.011],
        0.017,
        0.934,
        [1, 0, 0],
      );
    }
  }
  const head = b.attach(body, cat ? [0, 0.287, 0.32] : [0, 0.311, 0.474]);
  const eyes = iris.attach(head, [0, cat ? -0.018 : 0.006, 0]);
  return { head, eyes };
}

export function furTail(body: Group, kind: Furry, cat: boolean, stage: number) {
  const b = new Pieces(),
    end = new Pieces(),
    fur = coat[kind],
    curl = kind === "shiba";
  const r = kind === "oyen" ? 0.054 : kind === "persia" ? 0.106 : 0.084;
  b.loft(fur, [
    [0, 0, 0, r * 0.8, r * 0.8],
    [0, 0.023, -0.122, r, r],
    [0, 0.099, -0.226, r * 1.094, r * 1.094],
    [0, 0.18, -0.276, r, r],
  ]);
  b.ball(fur, [0, 0.179, -0.276], [r, r, r]);
  if (kind === "oyen")
    b.tube(mask.oyen, [0, 0.094, -0.213], r * 1.12, r * 1.12, 0.046, [-0.801, 0, 0], 12);
  if (curl && stage > 0) {
    end.loft(fur, [
      [0, -0.031, 0.017, r, r],
      [0, 0.089, -0.025, 0.102, 0.106],
      [0, 0.18, 0.062, 0.094, 0.101],
      [0, 0.168, 0.196, 0.078, 0.07],
      [0, 0.107, 0.278, 0, 0],
    ]);
    end.plume(cream, [0, 0.116, 0.02], [0, 0.256, 0.132], [0, 0.11, 0.277], 0.086, 0.98);
  } else {
    const c = kind === "persia" ? mask.persia : cream;
    end.loft(
      fur,
      [
        [0, -0.022, 0.017, r, r],
        [0, 0.118, -0.07, r * 1.17, r * 1.17],
        [0, 0.21, -0.104, r * 1.058, r * 1.058],
        [0, 0.27, -0.115, r, r],
        [0, 0.323, -0.117, r * 0.802, r * 0.804],
        [0, 0.382, -0.08, r * 0.419, r * 0.42],
        [0, 0.403, -0.052, 0, 0],
      ],
      12,
      (_x, y) => (y > 0.18 ? [c, (y - 0.18) / 0.042] : undefined),
    );
    if (stage >= 2 && (kind === "husky" || kind === "persia"))
      for (const i of sides)
        end.plume(
          c,
          [i * 0.03, 0.201, -0.117],
          [i * 0.114, 0.291, -0.123],
          [i * 0.07, 0.376, -0.079],
          0.037,
          0.89,
        );
  }
  const tail = b.attach(body, [0, 0.059, cat ? -0.34 : -0.44]);
  return { tail, tip: end.attach(tail, [0, 0.18, -0.276]) };
}
