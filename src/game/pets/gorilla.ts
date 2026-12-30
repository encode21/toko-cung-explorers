import { BufferGeometry, Color, Float32BufferAttribute, type Group, MathUtils } from "three";
import { holdingHand } from "./gorilla-carry";
import { Pieces } from "./pieces";

const fur = "#25232c",
  ridge = "#312f39",
  ash = "#bdbbc0",
  skin = "#897378",
  palm = "#77616a",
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
    crest: 0.118,
    jaw: 0.94,
    silver: 0.69,
  },
  {
    height: 0.628,
    shoulder: 0.468,
    arm: 0.47,
    width: 0.269,
    head: 0.315,
    crest: 0.16,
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
      [0, -0.022, -0.21, 0.26 + 0.018 * g, 0.24 + 0.021 * g],
      [0, 0.008, -0.094, 0.273 + 0.05 * g, 0.247 + 0.056 * g],
      [0, 0.038, 0.006, 0.284 + 0.104 * g, 0.255 + 0.096 * g],
      [0, 0.068, 0.108, 0.978 * w, 0.251 + 0.133 * g],
      [0, 0.108, 0.254, w * 1.023, 0.236 + 0.136 * g],
      [0, 0.123, 0.395, w * 0.865, 0.189 + 0.117 * g],
      [0, 0.141, 0.56, 0, 0],
    ],
    56,
    (x, y, z) => {
      // The silver saddle narrows towards the spine. Keep the brushed edge
      // in the coat itself, even on the sloping part of the back.
      const u = Math.abs(x);
      const edge = 0.153 + 0.43 * z + 0.019 * Math.sin(47 * z + 14 * u);
      const saddle = Math.min(edge - u, z + 0.266, 0.172 - z, y - 0.15);
      if (saddle > 0) return [ash, silver * MathUtils.smoothstep(saddle, 0, 0.043)];
      if (y < -0.038 && z > 0.234 && u < 0.167 + 0.17 * y + 0.014 * Math.sin(76 * x))
        return [palm, 0.74];
      return undefined;
    },
  );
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
      [0, 0.248 + crest, -0.055, 0, 0],
      [0, 0.226 + crest, -0.055, 0.067, 0.089],
      [0, 0.188 + crest * 0.74, -0.052, 0.176, 0.17],
      [0, 0.111 + crest * 0.28, -0.026, 0.248, 0.238],
      [0, 0.037, -0.014, 0.27, 0.242],
      [0, -0.077, 0.004, 0.257, 0.22],
      [0, -0.143, 0.01, 0.235, 0.193],
      [0, -0.214, 0.033, 0.173, 0.151],
      [0, -0.258, 0.054, 0, 0],
    ],
    36,
    (x, y, z) => {
      if (!stage || z < 0) return undefined;
      if (y > 0.13 && y + 0.84 * x > 0.21 && y + 0.84 * x < 0.262) return [ridge, 0.51];
      return undefined;
    },
  );
  if (stage === 0)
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
  b.ball(palm, [0, 0.036, 0.186], [0.205, 0.111, 0.071]);
  const depth = 0.222 + 0.109 * jaw,
    drop = 0.235 * jaw;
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
  b.ball("#8b6d76", [0, -0.038, 0.284 - 0.038 * infant], [0.102, 0.047, 0.066]);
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
      radius = eye * (mature ? 0.406 : 0.99);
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
    const brow = mature ? 0.042 + 0.011 * infant : 0.104 + 0.014 * infant;
    b.plume(
      mature ? skin : fur,
      [s * (mature ? -0.02 : 0.006), brow - (mature ? 0.008 : 0), 0.247],
      [s * 0.118, brow + (mature ? 0.025 : 0.047), 0.289],
      [s * 0.185, brow + (mature ? 0.032 : 0.003), 0.106],
      mature ? 0.037 : 0.022,
      0.84,
    );
  }
  const head = b.attach(body, [0, y, 0.354 + 0.121 * jaw]);
  head.name = "Head";
  head.scale.setScalar(1.026 + infant * 0.158);
  const eyes = iris.attach(head, [0, mature ? 0.031 : 0.042, 0.006]);
  return { head, eyes };
}

// Trace the pointed markings with two adjacent rings of the same surface.
// The tips follow the taper and stay flush even when the elbow is flexed.
function sleeve(w: number, l: number, side: number, front: boolean, silver: number) {
  const b = new Pieces();
  if (b.poseOnly) return b;
  const geometry = new BufferGeometry();
  const points: number[] = [],
    triangles: number[] = [];
  const sides = front ? 40 : 28;
  const start = front ? 1.69 - 0.435 * silver : 1.73 - 0.37 * silver;
  const joint = w / l;
  // Each cross section gives distance along the limb and two relative radii.
  const profile = [
    [-1.016 * joint, 0.001, 0.001],
    [-0.947 * joint, 0.393, 0.406],
    [-0.807 * joint, 0.662, 0.682],
    [-0.571 * joint, 0.864, 0.906],
    [-0.292 * joint, 0.973, 1.008],
    [0, 1, 1.064],
    [0.241, 0.992, 1.034],
    [0.46, 0.963, 0.972],
    [0.704, 0.919, 0.901],
    [0.881, 0.885, 0.87],
    [0.994, 0.856, 0.842],
  ] as const;
  const vertex = (t: number, rx: number, rz: number, a: number) => {
    points.push(w * rx * Math.cos(a), -t * l, w * rz * Math.sin(a));
  };
  for (const [t, rx, rz] of profile) {
    for (let i = 0; i < sides; i++) vertex(t, rx, rz, (2 * Math.PI * i) / sides);
  }
  const seam = profile.length + 3;
  for (let k = -2; k < 7; k++) {
    for (let i = 0; i < sides; i++) {
      const a = (2 * Math.PI * i) / sides;
      const tip =
        (i % 4 === 1 ? 0.14 : i % 4 === 0 ? 0.03 : -0.063) +
        0.055 * Math.sin(a * 3) +
        0.022 * Math.cos(5 * a);
      const split = Math.min(1.88, start + tip);
      const t =
        k <= 0
          ? MathUtils.lerp(0.994, split - 0.002, (k + 3) / 3)
          : MathUtils.lerp(split + 0.002, 1.91, (k - 1) / 5);
      const curve = 1 - (t < 1.46 ? 0.54 : 1.15) * (t - 1.46) ** 2;
      vertex(t, 0.963 * curve, 0.919 * curve, a + side * 0.51 * (t - 1));
    }
  }
  for (const [t, rx, rz] of [
    [1.962, 0.709, 0.66],
    [2, 0.622, 0.55],
    [2.038, 0.365, 0.354],
    [2.049, 0.001, 0.001],
  ] as const) {
    for (let i = 0; i < sides; i++) vertex(t, rx, rz, (2 * Math.PI * i) / sides + side * 0.47);
  }
  for (let m = sides; m < points.length / 3; m++) {
    const n = m + 1 - (m % sides === sides - 1 ? sides : 0);
    triangles.push(m - sides, n - sides, m, n - sides, n, m);
  }
  const last = points.length / 3 - sides;
  for (let i = 1; i < sides - 1; i++) triangles.push(0, i + 1, i, last, last + i, last + i + 1);
  geometry.setAttribute("position", new Float32BufferAttribute(points, 3));
  geometry.setIndex(triangles);
  geometry.computeVertexNormals();
  b.geometry(geometry, fur);
  const color = geometry.getAttribute("color");
  const light = new Color(fur).lerp(new Color(ash), Math.min(1, silver * 1.52));
  for (let i = seam * sides; i < color.count; i++) color.setXYZ(i, light.r, light.g, light.b);
  return b;
}

export function gorillaLimb(
  foot: Pieces,
  stage: number,
  s: number,
  front: boolean,
  length: number,
  sole: number,
  holding = false,
) {
  const { width, silver } = gorillaBuild[stage]!;
  const w = front ? width * 1.063 : width * 0.47 + 0.044;
  if (holding) {
    holdingHand(foot);
    return sleeve(w, length, s, front, silver);
  }
  const hand = sole * (front ? 1.49 : 1.58);
  foot.box(
    palm,
    [0, sole * 0.4, 0.019],
    [hand * 1.96, sole * 1.61, hand * 1.714],
    sole * 0.695,
    [0.197, 0, 0],
  );
  for (let j = 0; j < 4; j++) {
    const x = (j - 1.5) * hand * 0.466,
      z = hand * (0.708 - 0.058 * Math.abs(j - 1.5));
    foot.box(
      skin,
      [x, -sole * 0.26, z],
      [hand * 0.512, sole * 1.48, hand * (front ? 1.01 : 1.245)],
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
  return sleeve(w, length, s, front, silver);
}
