import { Group, SphereGeometry } from "three";
import type { DogBreed } from "./dogCoats";
import { Pieces } from "./pieces";

type XYZ = [number, number, number];
export type DogCoat = {
  kind: DogBreed;
  base: string;
  mark: string;
  accent: string;
};
const nose = "#211921",
  lip = "#412435",
  tongue = "#f38d93";

// A single rippled silhouette keeps the curls soft even on a tiny puppy.
function curl(p: Pieces, c: string, at: XYZ, r: XYZ) {
  const g = new SphereGeometry(1, 24, 16),
    pos = g.getAttribute("position");
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i);
    const s =
      1 +
      0.045 * Math.cos(x * 10 + z * 3) * Math.cos(y * 12 - z * 4) +
      0.026 * Math.sin(z * 13 + x * 5);
    pos.setXYZ(i, x * s, y * s, z * s);
  }
  g.computeVertexNormals();
  p.geometry(g.scale(...r).translate(...at), c);
}

function ear(head: Group, coat: DogCoat, side: number, stage: number) {
  const { kind, accent, mark } = coat,
    p = new Pieces();
  if (kind === "poodle") {
    const length = 0.16 + 0.028 * stage;
    p.loft(mark, [
      [0, 0.046, -0.025, 0.018, 0.05],
      [0.022 * side, 0.014, 0, 0.048, 0.093],
      [0.056 * side, -length * 0.55, 0.012, 0.042, 0.09],
      [0.068 * side, -length, 0.026, 0.051, 0.098],
      [0.07 * side, -length - 0.064, 0.022, 0.042, 0.083],
      [0.07 * side, -length - 0.096, 0.02, 0, 0],
    ]);
    curl(p, mark, [0.064 * side, -length, 0.022], [0.062, 0.092, 0.104]);
  } else if (kind === "doberman" || stage === 0 || (stage === 1 && side < 0)) {
    // Folded triangular pinna with a curled leading edge.
    p.loft(accent, [
      [0, -0.056, -0.021, 0.046, 0.061],
      [side * 0.013, 0.009, -0.014, 0.05, 0.083],
      [side * 0.063, 0.039, -0.017, 0.037, 0.093],
      [side * 0.077, -0.012, -0.013, 0.03, 0.092],
      [side * 0.061, -0.075, 0.029, 0.021, 0.053],
      [side * 0.059, -0.125, 0.062, 0.009, 0.014],
      [side * 0.056, -0.127, 0.067, 0, 0],
    ]);
  } else {
    const h = [0, 0.188, 0.177, 0.148][stage]!;
    p.loft(accent, [
      [0, -0.039, -0.016, 0.108, 0.067],
      [0.016 * side, 0.041, -0.017, 0.089, 0.061],
      [0.045 * side, h * 0.83, -0.03, 0.033, 0.03],
      [side * 0.052, h, -0.033, 0, 0],
    ]);
    p.plume(
      "#d2b9bd",
      [0, 0.005, 0.047],
      [side * 0.02, h * 0.46, 0.043],
      [side * 0.047, h * 0.81, -0.002],
      0.054,
      0.23,
      [1, 0, 0],
    );
  }
  const e = p.attach(head, [
    side * (kind === "poodle" ? 0.148 : kind === "samoyed" ? 0.11 : 0.104),
    kind === "samoyed" ? 0.125 : 0.094,
    -0.01,
  ]);
  e.name = side > 0 ? "LeftEar" : "RightEar";
  return e;
}

export function dogHead(neck: Group, coat: DogCoat, stage: number, height: number) {
  const { kind, base, mark, accent } = coat,
    p = new Pieces(),
    eyes = new Pieces(),
    jaw = new Pieces();
  const sam = kind === "samoyed",
    poodle = kind === "poodle",
    dob = kind === "doberman";
  const width = dob ? 0.16 : sam ? 0.21 : 0.181,
    muzzle = dob ? 0.085 : sam ? 0.106 : 0.117;
  const snout = (dob ? 0.364 : sam ? 0.312 : 0.294) - [0.066, 0.042, 0.011, 0][stage]!;
  const length = snout - 0.17;
  p.loft(
    base,
    [
      [0, 0.007, -0.194, 0, 0],
      [0, 0.01, -0.145, width * 0.74, 0.121],
      [0, 0.003, -0.038, width, sam ? 0.185 : 0.173],
      [0, -0.002, 0.069, width * 0.965, 0.161],
      [0, -0.018, 0.137, width * 0.77, 0.123],
      [0, -0.053, 0.17 + length * 0.14, muzzle * 1.08, 0.078],
      [0, -0.062, 0.17 + length * 0.6, muzzle, poodle ? 0.087 : 0.069],
      [0, -0.061, snout - 0.016, muzzle * 0.73, 0.056],
      [0, -0.061, snout, 0.008, 0.012],
    ],
    sam ? 44 : 34,
    (x, y, z) => {
      const a = Math.abs(x);
      if (dob) {
        const cheek = Math.min(z + 0.015, -y - 0.042 - 0.017 * Math.sin(z * 28));
        const mask = Math.max(cheek, z - snout + 0.059 - 0.029 * Math.cos(a * 42));
        if (mask > 0) return [mark, mask / 0.015];
      }
      if (sam) {
        const blaze = Math.min(0.046 + 0.004 * Math.sin(y * 31) - a, z + 0.017);
        const chin = -y - 0.03 - Math.max(0, 0.08 - z) * 0.48;
        const cheeks = Math.max(blaze, chin, 0.105 - a - Math.max(0, 0.22 - z) * 0.95);
        if (cheeks > 0) return [mark, cheeks / 0.017];
        if (z < -0.065 && Math.abs(y - 0.087 + z * 0.19) < 0.019) return [accent, 0.78];
      }
      return undefined;
    },
  );
  if (poodle) {
    curl(p, accent, [0, 0.136, -0.004], [0.195, 0.105, 0.19]);
    for (const side of [-1, 1])
      curl(p, base, [0.052 * side, -0.069, snout - 0.068], [0.083, 0.083, 0.084]);
  } else if (sam) {
    for (const i of [-1, 1]) {
      p.plume(
        base,
        [i * 0.118, 0.016, 0.089],
        [i * 0.219, -0.012, -0.001],
        [i * 0.214, 0.023, -0.126],
        0.057,
        0.63,
      );
      p.plume(
        mark,
        [i * 0.105, -0.076, 0.109],
        [i * 0.204, -0.102, 0.018],
        [i * 0.225, -0.024, -0.084],
        0.055,
        0.64,
      );
    }
  }
  // Rounded, tapered nose over the hinge of the lower jaw.
  p.loft(nose, [
    [0, 0.004, snout - 0.009, 0.018, 0.014],
    [0, -0.014, snout, 0.051, 0.029],
    [0, -0.039, snout + 0.006, 0.041, 0.027],
    [0, -0.065, snout, 0.013, 0.013],
    [0, -0.066, snout, 0, 0],
  ]);
  p.ball("#736775", [-0.012, -0.007, snout + 0.025], [0.014, 0.005, 0.003]);
  p.ball(lip, [0, -0.087, snout - 0.002], [0.005, 0.031, 0.005]);
  const lower = poodle ? base : mark;
  const bite = snout - 0.13;
  jaw.loft(lower, [
    [0, -0.015, -0.058, 0.076, 0.045],
    [0, -0.023, 0.016, muzzle * 0.91, 0.047],
    [0, -0.022, bite * 0.68, muzzle * 0.84, 0.044],
    [0, -0.016, bite - 0.033, muzzle * 0.62, 0.032],
    [0, -0.011, bite - 0.01, 0, 0],
  ]);
  jaw.ball(lip, [0, 0.01, bite * 0.47], [muzzle * 0.88, 0.016, bite * 0.5]);
  jaw.ball(tongue, [0, 0.022, bite * (sam ? 0.69 : 0.585)], [0.044, 0.014, bite * 0.36]);
  for (const side of [-1, 1]) {
    const x = width * 0.55 * side,
      z = poodle ? 0.189 : 0.182;
    const r = 0.03 + 0.003 * (3 - stage);
    eyes.ball("#221c26", [x, 0, z], [r, r * 1.14, r * 0.69], [0, 0.52 * side, 0]);
    eyes.ball(
      "#fffef5",
      [x + 0.011 * side - 0.005, 0.009, z + r * 0.63],
      [r * 0.27, r * 0.27, r * 0.16],
    );
    if (dob) p.ball(mark, [x, 0.081, 0.156], [0.023, 0.013, 0.015], [0, 0.54 * side, side * 0.41]);
  }
  const head = p.attach(neck, [0, height, height * 0.56]);
  head.name = "Head";
  head.scale.setScalar([1.22, 1.13, 0.984, 1][stage]!);
  const mouth = jaw.attach(head, [0, -0.099, 0.13]),
    gaze = eyes.attach(head, [0, 0.023, 0]);
  mouth.name = "Jaw";
  const left = ear(head, coat, 1, stage),
    right = ear(head, coat, -1, stage);
  return { head, mouth, gaze, left, right };
}
