import type { Object3D } from "three";
import { FurnitureMesh, type Point } from "../home/furniture-mesh.ts";
import { SERIBU_SEA, SX } from "./model.ts";

const { sin, cos, PI } = Math;

// One feeding circuit per turtle in the deeper water beyond the sand shelf.
// Local center X, Z and the two radii, beginning west of the speedboats.
export const TURTLE_ROUTES = [
  [-56, -54, 5, 7],
  [-96, 9, 6, 4.5],
  [-11, -79, 8.5, 4.3],
  [55, -77, 7, 10],
  [75, -5, 5, 12],
  [8, 73, 11, 5],
  [-67, 70, 10, 6],
] as const;

export function poseTurtle(index: number, time: number, body: Object3D) {
  const [x, z, rx, rz] = TURTLE_ROUTES[index]!;
  const phase = 2.4 * index;
  const a = phase + (time * 1.6) / (rx + rz);
  const lift = time * 0.48 + phase;
  body.position.set(SX + x + rx * sin(a), SERIBU_SEA - 1.08 + 0.16 * sin(lift), z - rz * cos(a));
  // The snout faces +X. Follow the tangent rather than looking at the center.
  body.rotation.set(0.09 * cos(a), Math.atan2(-rz * sin(a), rx * cos(a)), 0.09 * cos(lift), "YZX");
  body.scale.setScalar(0.98 + 0.09 * cos(phase));
  body.updateMatrix();
}

// The same lens-shaped paddle can turn over for the opposite side. No negative
// scale on the instance. A pair of strokes eases into a longer glide.
export function posePaddle(
  index: number,
  side: number,
  time: number,
  body: Object3D,
  fin: Object3D,
) {
  const t = time * 2.2 + index * 2.4;
  const power = 0.5 + 0.5 * cos(t / 3);
  const stroke = 0.13 + 0.56 * sin(t) * power;
  fin.position.set(0.235, -0.035, side * 0.16);
  fin.rotation.set(
    (side < 0 ? PI : 0) + side * stroke,
    side * (0.18 * cos(t) * power - 0.1),
    0.12 * sin(t + 0.5),
    "ZYX",
  );
  fin.updateMatrix();
  fin.matrix.premultiply(body.matrix);
}

// Rounded leading edge, tapered tip and banded scales on either face.
export function turtlePaddleGeometry() {
  const m = new FurnitureMesh();
  for (let j = 0; j < 5; j++) {
    m.surface(
      8,
      3,
      (u, v) => {
        const d = (j + v) / 5;
        const w = Math.sin(PI * (0.18 + 0.82 * d)) ** 0.65;
        return [
          0.14 * sin(PI * d) - 0.15 * d + 0.109 * w * cos(u * 2 * PI),
          0.035 * w * sin(u * 2 * PI),
          d * 0.59,
        ];
      },
      j % 2 ? "#7c9c61" : "#9ca95c",
    );
  }
  return m.finish();
}

export function turtleGeometry() {
  const m = new FurnitureMesh();
  const cream = "#ffe1a1";
  const skin = "#88a869";
  // Plastron, shell edge, neck and beak.
  m.oval(-0.033, -0.042, 0, 0.83, 0.18, 0.63, cream, undefined, 12);
  m.oval(-0.033, -0.005, 0, 0.88, 0.064, 0.68, "#f5bf67", undefined, 14);
  m.oval(0.385, 0, 0, 0.315, 0.16, 0.175, skin, undefined, 8);
  m.oval(0.535, 0.034, 0, 0.27, 0.21, 0.237, skin, undefined, 10);
  m.oval(0.568, -0.007, 0, 0.222, 0.119, 0.211, cream, undefined, 8);
  m.oval(0.634, 0.023, 0, 0.103, 0.082, 0.149, "#c2bd72", undefined, 8);
  for (const s of [-1, 1]) {
    m.oval(0.586, 0.066, 0.099 * s, 0.061, 0.062, 0.035, cream, undefined, 7);
    m.oval(0.589, 0.068, 0.109 * s, 0.048, 0.049, 0.032, "#152d31", undefined, 7);
    m.oval(0.598, 0.076, 0.124 * s, 0.014, 0.014, 0.009, "#ffffff", undefined, 5);
    m.oval(0.525, 0.101, 0.076 * s, 0.052, 0.029, 0.034, "#547543", undefined, 6);
    m.oval(0.483, 0.074, 0.086 * s, 0.043, 0.038, 0.033, "#547543", undefined, 6);
    m.oval(0.509, 0.036, 0.105 * s, 0.033, 0.031, 0.02, "#547543", undefined, 6);
    m.oval(-0.381, -0.055, 0.177 * s, 0.283, 0.056, 0.13, skin, [0, 0.49 * s, 0.17], 8);
  }

  // Carapace in longitudinal and transverse angles, narrowing towards the tail.
  function shell(a: number, b: number, height: number): Point {
    const x = sin(a);
    return [
      -0.033 + 0.43 * x,
      0.012 + (0.184 + height) * cos(a) * cos(b),
      0.329 * cos(a) * sin(b) * (1 + 0.12 * x),
    ];
  }
  m.surface(16, 10, (u, v) => shell((u - 0.5) * PI, (v - 0.5) * PI, 0), "#604322");
  // The center row of scutes interlocks with two rows of lateral plates.
  for (let j = 0; j < 5; j++) {
    for (const s of [-1, 0, 1]) {
      m.surface(
        4,
        4,
        (u, v) => {
          const a = PI * ((j + 0.04 + 0.92 * u) / 5 - 0.5);
          const edge = 0.45 - 0.14 * Math.abs(2 * u - 1);
          const b = s === 0 ? (v - 0.5) * 2 * edge : s * (edge + 0.05 + (1.25 - edge) * v);
          return shell(a, b, 0.01 + 0.013 * sin(u * PI) * sin(v * PI));
        },
        (j + s) % 2 ? "#98702f" : "#827833",
      );
    }
  }
  return m.finish();
}
