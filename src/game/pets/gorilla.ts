import type { Group } from "three";
import { Pieces } from "./pieces";

const fur = "#272433",
  shaded = "#211e2b",
  ridge = "#312e3d",
  ash = "#e1dfe0",
  skin = "#94787e",
  palm = "#806570",
  dark = "#291b29";
const sides = [-1, 1];

// The chest grows forwards and across the shoulders, while the neck settles
// into the muscles of the back. Cubs have a round crown and shorter reach.
export const gorillaBuild = [
  {
    height: 0.431,
    shoulder: 0.28,
    arm: 0.314,
    width: 0.148,
    head: 0.251,
    crest: 0.012,
    jaw: 0.63,
    silver: 0,
  },
  {
    height: 0.486,
    shoulder: 0.328,
    arm: 0.35,
    width: 0.179,
    head: 0.269,
    crest: 0.078,
    jaw: 0.78,
    silver: 0.24,
  },
  {
    height: 0.566,
    shoulder: 0.399,
    arm: 0.411,
    width: 0.223,
    head: 0.298,
    crest: 0.15,
    jaw: 0.94,
    silver: 0.69,
  },
  {
    height: 0.628,
    shoulder: 0.468,
    arm: 0.47,
    width: 0.269,
    head: 0.315,
    crest: 0.206,
    jaw: 1,
    silver: 1,
  },
];

export function gorillaTorso(b: Pieces, stage: number) {
  const { shoulder: w, silver } = gorillaBuild[stage]!;
  const g = stage / 3;
  b.loft(
    fur,
    [
      [0, -0.041, -0.57, 0, 0],
      [0, -0.038, -0.502, 0.172, 0.158],
      [0, -0.047, -0.32, 0.259, 0.232],
      [0, 0.008, -0.094, 0.263 + 0.041 * g, 0.244 + 0.046 * g],
      [0, 0.068, 0.108, 0.86 * w, 0.232 + 0.118 * g],
      [0, 0.092, 0.288, w, 0.23 + 0.121 * g],
      [0, 0.092, 0.439, w * 0.75, 0.177 + 0.095 * g],
      [0, 0.11, 0.53, 0, 0],
    ],
    24,
    (x, y, z) => {
      if (y > 0.14 + 0.205 * z + 0.58 * Math.abs(x) && z < 0.14) return ["#c3bdc9", silver * 0.94];
      if (y < -0.07 && z > 0.16 && Math.abs(x) < 0.29) return [palm, 0.76];
      return undefined;
    },
  );
  for (const s of sides) {
    b.ball(
      fur,
      [s * w * 0.426, 0.05, 0.386],
      [w * 0.571, 0.152 + 0.066 * g, 0.121],
      [0, -0.34 * s, 0.16 * s],
    );
    if (stage > 0) {
      b.plume(
        ridge,
        [s * w * 0.86, 0.16, 0.216],
        [s * w * 1.18, 0.042, 0.317],
        [s * w * 0.41, -0.139, 0.492],
        0.088,
        0.61,
        [0, 1, 0],
      );
      for (let j = 0; j < 3; j++) {
        const x = w * (0.22 + 0.17 * j);
        b.plume(
          j === 1 ? shaded : fur,
          [s * x, 0.035, 0.416],
          [s * x, -0.081, 0.495 - j * 0.022],
          [s * (x - 0.089), -0.152 + j * 0.033, 0.453],
          0.086,
          0.53,
          [1, 0, 0],
        );
      }
      for (let j = 0; j < 3; j++) {
        const x = 0.059 + j * 0.058;
        b.plume(
          j === 1 ? "#c4bfca" : ash,
          [s * x, 0.291, 0.003],
          [s * x * 1.23, 0.312 + 0.045 * g, 0.108],
          [s * x * 1.38, 0.276 + 0.104 * g, 0.199 - 0.052 * j],
          0.07 * silver,
          0.42,
          [1, 0, 0],
        );
      }
    }
  }
}

export function gorillaFace(body: Group, stage: number) {
  const { crest, jaw, head: y } = gorillaBuild[stage]!;
  const infant = 1 - stage / 3,
    mature = stage >= 2;
  const b = new Pieces(),
    iris = new Pieces();
  // Continuous domed skull with an increasingly tall sagittal crest.
  b.loft(
    fur,
    [
      [0, 0.248 + crest, -0.044, 0, 0],
      [0, 0.223 + crest, -0.05, 0.065, 0.084],
      [0, 0.184 + crest * 0.66, -0.048, 0.158, 0.159],
      [0, 0.115 + crest * 0.25, -0.021, 0.247, 0.225],
      [0, 0.025, -0.012, 0.266, 0.235],
      [0, -0.093, -0.009, 0.237, 0.209],
      [0, -0.202, 0.013, 0.172, 0.154],
      [0, -0.263, 0.054, 0, 0],
    ],
    24,
  );
  if (stage > 0) {
    b.plume(
      shaded,
      [0, 0.14, 0.165],
      [0.02, 0.287 + crest * 0.72, 0.056],
      [0.007, 0.231 + crest, -0.109],
      0.066,
      0.5,
      [1, 0, 0],
    );
    b.plume(
      ridge,
      [-0.061, 0.121, 0.148],
      [-0.124, 0.193 + crest * 0.56, 0.098],
      [-0.038, 0.222 + crest * 0.83, -0.072],
      0.052,
      0.55,
      [1, 0, 0],
    );
  } else
    b.plume(
      ridge,
      [0, 0.166, 0.034],
      [0.047, 0.319, 0.095],
      [-0.069, 0.286, 0.091],
      0.068,
      0.72,
      [1, 0, 0],
    );

  // Face plate, squared muzzle and a fine bowed mouth seam.
  b.ball(palm, [0, 0.017, 0.186], [0.218, 0.144, 0.071]);
  const depth = 0.222 + 0.109 * jaw,
    drop = 0.254 * jaw;
  b.loft(
    skin,
    [
      [0, 0.063, 0.216, 0.068, 0.034],
      [0, -0.015, 0.232, 0.117, 0.078],
      [0, -0.083, 0.226, 0.132, depth - 0.226],
      [0, -drop * 0.76, 0.222, 0.122 + 0.02 * jaw, depth - 0.222],
      [0, -drop, 0.219, 0.102 + 0.012 * jaw, 0.081],
      [0, -drop - 0.012, 0.207, 0, 0],
    ],
    20,
  );
  b.ball("#8b6d76", [0, -0.038, 0.284 - 0.038 * infant], [0.104, 0.049, 0.066]);
  const h = -drop * 0.7;
  for (const s of sides) {
    b.ball(
      dark,
      [s * 0.045, -0.04, 0.345 - 0.038 * infant],
      [0.026, 0.012, 0.009],
      [0, s * 0.257, -s * 0.43],
    );
    b.plume(
      dark,
      [0, h + 0.005, depth],
      [s * 0.049, h + 0.008, depth + 0.009],
      [s * 0.08, h - 0.015 + 0.039 * infant, depth - 0.01],
      0.0079,
      0.95,
    );
    const ear = 0.061 + 0.032 * infant;
    b.ball(
      palm,
      [s * 0.261, 0.018, -0.021],
      [ear * 0.727, ear * 1.17, ear],
      [0, s * 0.55, -s * 0.19],
    );
    b.ball(
      "#65515d",
      [s * (0.261 + ear * 0.377), 0.018, 0.022],
      [ear * 0.39, ear * 0.785, ear * 0.285],
      [0, s * 0.615, -s * 0.11],
    );
    const eye = 0.042 + 0.024 * infant,
      x = 0.108 + 0.01 * infant,
      radius = eye * (mature ? 0.604 : 0.99);
    const slant = s * (mature ? 0.219 : 0.045);
    iris.ball(dark, [s * x, 0, 0.239], [eye * 1.28, radius * 1.18, 0.019], [0, s * 0.31, slant]);
    iris.ball("#fff0dd", [s * x, 0, 0.243], [eye * 1.1, radius, 0.019], [0, s * 0.31, slant]);
    iris.ball(
      mature ? "#ee2b43" : "#a25030",
      [s * x, 0.002, 0.256],
      [radius * 0.932, radius * 0.993, 0.012],
      [0, s * 0.27, slant],
    );
    iris.ball("#261322", [s * x, 0.003, 0.265], [radius * 0.548, radius * 0.819, 0.007]);
    iris.ball(
      "#fff7df",
      [s * x - 0.006, radius * 0.417, 0.271],
      [radius * 0.216, radius * 0.225, 0.004],
    );
    // A single heavy brow over each eye, separated at the temples.
    const brow = mature ? 0.05 + 0.013 * infant : 0.104 + 0.014 * infant;
    b.plume(
      mature ? skin : fur,
      [s * 0.006, brow - (mature ? 0.014 : 0), 0.247],
      [s * 0.118, brow + (mature ? 0.033 : 0.047), 0.289],
      [s * 0.218, brow + (mature ? 0.037 : 0.003), 0.135],
      mature ? 0.051 : 0.022,
      0.84,
    );
    if (stage > 0)
      for (let i = 0; i < 3; i++) {
        const v = 0.067 - i * 0.067;
        b.plume(
          i === 1 ? shaded : fur,
          [s * 0.144, v, 0.144],
          [s * (0.221 + 0.019 * i), v - 0.071, 0.155],
          [s * (0.27 - 0.016 * i), v - 0.145 - 0.029 * jaw, 0.026],
          0.081,
          0.62,
          [1, 0, 0],
        );
      }
  }
  const head = b.attach(body, [0, y, 0.354 + 0.121 * jaw]);
  head.name = "Head";
  head.scale.setScalar(1.026 + infant * 0.158);
  const eyes = iris.attach(head, [0, mature ? 0.029 : 0.042, 0.006]);
  return { head, eyes };
}

// The colour boundary follows the limb and the pale tips sweep back
// towards the elbow. The fingers turn under the palm on contact.
export function gorillaLimb(
  upper: Pieces,
  lower: Pieces,
  foot: Pieces,
  stage: number,
  s: number,
  front: boolean,
  length: number,
  sole: number,
) {
  const { width, silver } = gorillaBuild[stage]!;
  const w = front ? width : width * 0.47 + 0.044,
    l = length;
  upper.loft(
    fur,
    [
      [0, w * 0.99, 0, 0, 0],
      [0, w * 0.825, 0, w * 0.644, w * 0.631],
      [0, 0.012, 0, w, w * 1.06],
      [0, -l * 0.517, 0, w * 0.934, w * 0.952],
      [0, -l, 0, w * 0.73, w * 0.714],
      [0, -l - w * 0.698, 0, 0, 0],
    ],
    16,
  );
  const start = front ? 0.91 - 0.72 * silver : 1 - 0.62 * silver;
  lower.loft(
    fur,
    [
      [0, w * 0.63, 0, 0, 0],
      [0, 0.006, 0, w * 0.782, w * 0.765],
      [0, -l * 0.396, 0, w * 0.957, w * 0.883],
      [0, -l * 0.736, 0.005, w * 0.879, w * 0.794],
      [0, -l + 0.012, 0.007, w * 0.679, w * 0.6],
      [0, -l - 0.061, 0, 0, 0],
    ],
    18,
    (x, y, z) =>
      -y > l * start + 0.024 * Math.sin(13 * x - 7 * z)
        ? [ash, silver > 0.5 ? 1 : silver]
        : undefined,
  );
  if (front && stage > 0) {
    for (let j = -1; j <= 1; j++) {
      const z = j * w * 0.39;
      upper.plume(
        j === 0 ? ridge : fur,
        [s * w * 0.57, w * 0.485, z],
        [s * w * 1.039, 0.043, z * 1.13],
        [s * w * (j === 0 ? 1.02 : 0.918), -w * (j === 0 ? 1.15 : 0.84), z * 1.39],
        w * 0.343,
        0.472,
        [0, 0, 1],
      );
    }
  }
  // Tapered locks break the dark sleeve line at different heights.
  if (stage >= 2) {
    const count = front ? 11 : 7;
    for (let j = 0; j < count; j++) {
      const a = (j * 2 * Math.PI) / count,
        x = Math.cos(a),
        z = Math.sin(a);
      const edge = l * start,
        reach = l * (0.235 + 0.098 * Math.sin(5 * a));
      lower.plume(
        j % 3 ? fur : shaded,
        [x * w * 0.48, -edge + l * 0.24, z * w * 0.48],
        [x * w * 1.033, -edge, z * w * 0.974],
        [(x - 0.13 * z) * w * 0.989, -edge - reach, (z + 0.13 * x) * w * 0.913],
        w * 0.318,
        0.379,
        [z, 0, -x],
      );
    }
  }
  const hand = sole * (front ? 1.39 : 1.55);
  foot.box(
    palm,
    [0, sole * 0.36, 0.019],
    [hand * 1.96, sole * 1.61, hand * 1.714],
    sole * 0.695,
    [0.197, 0, 0],
  );
  for (let j = 0; j < 4; j++) {
    const x = (j - 1.5) * hand * 0.466,
      z = hand * (0.746 - 0.061 * Math.abs(j - 1.5));
    foot.box(
      skin,
      [x, -sole * 0.26, z],
      [hand * 0.512, sole * 1.48, hand * (front ? 1.067 : 1.23)],
      hand * 0.25,
      [-0.062, 0.032 * (j - 1.5), -0.034 * (j - 1.5)],
    );
  }
  foot.ball(
    palm,
    [-s * hand * 0.921, sole * 0.121, hand * 0.389],
    [hand * 0.36, sole * 0.596, hand * 0.516],
    [0.11, -s * 0.33, 0],
  );
}
