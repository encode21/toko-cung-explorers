import type { Point } from "./model";

/** Valley edge of the Penanjakan 1 terrace, from the car park round to the tribune. +z looks at Bromo. */
export const fence: Point[] = [
  [-5616, -9634],
  [-5612, -9627.5],
  [-5605, -9622.5],
  [-5597, -9620.7],
  [-5589, -9622.8],
  [-5583, -9628],
  [-5579.8, -9634],
  [-5579.8, -9638.8],
];
/** Paved up to the foot of the tribune. */
export const terrace: Point[] = [...fence, [-5616, -9638.8]];
/** The paving is level; the ground under its eastern corner drops half a metre. */
export const TERRACE_Y = 1260.03;
export const onTerrace = (x: number, z: number) =>
  terrace.reduce((inside, [a, b], i) => {
    const [c, d] = terrace.at(i - 1)!;
    return b > z !== d > z && x < ((c - a) * (z - b)) / (d - b) + a ? !inside : inside;
  }, false);

/** Matches the tribune model in art/world/bromo.py: centre of the lowest step, then each step's size. */
export const tribune = { x: -5586, z: -9639.4, width: 22, tread: 1.15, rise: 0.42, rows: 6 };
export const tribuneRow = (row: number) => ({
  z: tribune.z - row * tribune.tread,
  lift: (row + 1) * tribune.rise,
});

type Corner = [x: number, y: number, z: number];
function quads(list: Corner[][]) {
  const vertices: number[] = [],
    indices: number[] = [];
  for (const quad of list) {
    const at = vertices.length / 3;
    vertices.push(...quad.flat());
    indices.push(at, at + 1, at + 2, at, at + 2, at + 3);
  }
  return { vertices: new Float32Array(vertices), indices: new Uint32Array(indices) };
}

/** Walkable outline, [forward, up] from the lowest step. Each tread is flat, then a short slope climbs
 * in front of the next riser, so the surface is never below the concrete and feet cannot sink in. */
export const tribuneProfile: Point[] = (() => {
  const { rows, tread, rise } = tribune,
    front = tread / 2 + 0.02,
    climb = 0.45;
  const line: Point[] = [[front + climb, 0]];
  for (let i = 0; i < rows; i++) {
    const edge = front - i * tread;
    line.push([edge, (i + 1) * rise]);
    line.push([i < rows - 1 ? edge - tread + climb : edge - tread, (i + 1) * rise]);
  }
  return line;
})();
const half = tribune.width / 2;
export const tribuneFloor = quads(
  tribuneProfile.slice(1).map(([z, y], i): Corner[] => {
    const [z0, y0] = tribuneProfile[i]!;
    return [
      [-half, y0, z0],
      [half, y0, z0],
      [half, y, z],
      [-half, y, z],
    ];
  }),
);
/** Handrails at both ends and along the back. */
const front = tribune.tread / 2,
  back = -5.5 * tribune.tread;
export const tribuneRails = quads([
  ...[-half, half].map((x): Corner[] => [
    [x, 0, front],
    [x, 1.4, front],
    [x, 3.9, back],
    [x, 0, back],
  ]),
  [
    [-half, 0, back],
    [half, 0, back],
    [half, 3.9, back],
    [-half, 3.9, back],
  ],
]);
