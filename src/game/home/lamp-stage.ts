import { Color, Euler } from "three";
import {
  fixture,
  glow,
  cyl,
  shape,
  orb,
  rod,
  circle,
  sides,
  coal,
  steel,
  ivory,
  front,
  type Beam,
  type Point,
} from "./lamp-details";

const ink = "#171828",
  edge = "#44435a",
  cyan = "#37efff";

function panel(soft: boolean) {
  const w = soft ? 1.088 : 0.662,
    h = soft ? 0.767 : 0.465;
  return fixture(
    [0, 1.49, 0.187],
    "#fff3da",
    [
      ...circle(3).map((a) =>
        rod([0.37 * Math.sin(a), 0.0125, 0.37 * Math.cos(a)], [0, 0.327, 0], 0.033, coal),
      ),
      cyl(0, 0.779, 0, 0.037, 1.358, coal),
      ...[0.587, 1.035, 1.26].map((y) => cyl(0, y, 0, 0.062, 0.078, edge)),
      shape([0, 1.498, -0.191], [0.288, 0.273, 0.293], coal, "bevel"),
      shape([0, 1.498, 0.068], [w, h, 0.143], ink, "bevel"),
      glow(shape([0, 1.498, 0.143], [w - 0.045, h - 0.045, 0.016], "#dcd9d1"), "#fffef3"),
      ...(soft
        ? [shape([0, 1.498, -0.096], [0.956, 0.318, 0.731], coal, "taper", front)]
        : sides.flatMap((s) => [
            shape([s * 0.403, 1.498, 0.162], [0.152, 0.406, 0.016], coal, "box", { ry: -s * 0.39 }),
            shape([0, 1.498 + s * 0.306, 0.168], [0.601, 0.172, 0.017], edge, "box", {
              rx: s * 0.43,
            }),
          ])),
    ],
    { power: 4 },
  );
}

function spot(laser: boolean) {
  const pitch = -0.436;
  const beams: Beam[] = [];
  const lenses = (laser ? [-1, 1] : [0]).flatMap((s) =>
    (laser ? [-1, 1] : [0]).flatMap((t) => {
      const angle = pitch + t * 0.068;
      const start: Point = [s * 0.119, 0.57 + t * 0.072, 0.207 - t * 0.031];
      beams.push({
        start,
        pitch: angle,
        yaw: s * 0.27,
        length: laser ? 4.8 : 3.62,
        radius: laser ? 0.035 : 0.56,
        hue: laser ? 0.05 + beams.length * 0.224 : 0.547,
      });
      const d = laser ? 0.088 : 0.325;
      return [
        shape(start, [d + 0.039, 0.083, d + 0.039], edge, "cylinder", { rx: front.rx + pitch }),
        glow(
          shape(
            [start[0], start[1] + 0.021, start[2] + 0.041],
            [d, 0.026, d],
            "#a0b2cd",
            "cylinder",
            { rx: front.rx + pitch },
          ),
          "#e1faff",
        ),
      ];
    }),
  );
  return fixture(
    [0, 0.63, 0.27],
    laser ? "#ba85ff" : "#7cdcfe",
    [
      cyl(0, 0.053, 0, 0.547, 0.106, coal),
      cyl(0, 0.118, 0, 0.387, 0.054, edge),
      ...sides.flatMap((s) => [
        shape([s * 0.259, 0.313, 0], [0.061, 0.401, 0.125], coal, "bevel"),
        shape([s * 0.285, 0.477, 0], [0.114, 0.061, 0.114], edge, "cylinder", { rz: Math.PI / 2 }),
      ]),
      shape(
        [0, 0.464, -0.008],
        [0.475, laser ? 0.349 : 0.508, laser ? 0.416 : 0.475],
        coal,
        laser ? "bevel" : "cylinder",
        { rx: laser ? pitch : front.rx + pitch },
      ),
      ...[-1, 0, 1].map((i) =>
        shape([0, 0.445 - i * 0.023, -0.093 + i * 0.046], [0.489, 0.111, 0.023], ink, "box", {
          rx: pitch,
        }),
      ),
      ...lenses,
    ],
    { beams, power: 4.35, ...(laser ? { bulbGlow: 0.51 } : {}) },
  );
}

// Truss and wall track share their optics. A lens and its beam start at the
// same local coordinates, so rotating to a side wall also rotates all rays.
function rig(truss: boolean) {
  const beams: Beam[] = [];
  const width = truss ? 2.79 : 2.39,
    back = truss ? -0.285 : -0.2365;
  const heads = (truss ? [-0.826, 0, 0.826] : [-0.91, -0.302, 0.302, 0.91]).flatMap((x, i) => {
    const pitch = truss ? 0.622 : 0.798;
    const y = truss ? 0.181 : 0.1045,
      d = truss ? 0.215 : 0.164;
    const start: Point = [x, y, truss ? 0.167 : 0.139];
    beams.push({
      start,
      pitch,
      yaw: x * 0.244,
      length: 4.15,
      radius: truss ? 0.573 : 0.425,
      hue: i * 0.113 + (truss ? 0.574 : 0.043),
    });
    return [
      shape([x, y + 0.189, back + 0.165], [0.036, 0.137, 0.202], edge),
      shape([x, y + 0.081, start[2] - 0.096], [d + 0.075, 0.285, d + 0.075], coal, "cylinder", {
        rx: front.rx + pitch,
      }),
      shape([x, y + 0.012, start[2] - 0.013], [d + 0.047, 0.072, d + 0.047], edge, "cylinder", {
        rx: front.rx + pitch,
      }),
      glow(
        shape([x, y - 0.02, start[2] + 0.031], [d, 0.015, d], "#c4cbdb", "cylinder", {
          rx: front.rx + pitch,
        }),
        "#f2fbff",
      ),
      ...(truss
        ? [shape([x, 0.051, 0.207], [0.225, 0.022, 0.139], coal, "box", { rx: 0.654 })]
        : []),
    ];
  });
  return fixture(
    [0, 0.144, 0.234],
    truss ? "#b49cff" : "#ffe2a1",
    [
      ...(truss
        ? [
            ...sides.flatMap((s) => [
              ...[back + 0.023, -0.047].map((z) =>
                shape([0, 0.362 + s * 0.151, z], [width, 0.046, 0.046], ink),
              ),
              shape([s * 1.369, 0.364, -0.15], [0.047, 0.344, 0.264], coal),
              ...Array.from({ length: 10 }, (_, i) =>
                rod(
                  [i * 0.273 - 1.365, i % 2 ? 0.211 : 0.513, s === 1 ? -0.052 : back + 0.023],
                  [(i + 1) * 0.273 - 1.365, i % 2 ? 0.513 : 0.211, s === 1 ? -0.052 : back + 0.023],
                  0.033,
                  coal,
                  "box",
                ),
              ),
            ]),
          ]
        : [shape([0, 0.312, back + 0.062], [width, 0.167, 0.124], ink, "bevel")]),
      ...heads,
    ],
    { beams, power: 6, bulbGlow: 1.42 },
  );
}

function disco(y: number, d: number) {
  const r = d / 2;
  const rows = 8;
  const tiles = Array.from({ length: rows }, (_, j) => {
    const lat = ((j + 0.5) * Math.PI) / rows - Math.PI / 2;
    const n = 2 * Math.round(8 * Math.cos(lat));
    return circle(n).map((a, i) => {
      const x = r * Math.cos(a) * Math.cos(lat),
        z = r * Math.sin(a) * Math.cos(lat);
      const color = ["#e0e6f1", "#c2bacd", "#9dacc6", "#fbf6ea"][(i * 3 + j) % 4]!;
      const { x: rx, y: ry, z: rz } = new Euler(-lat, Math.PI / 2 - a, 0, "YXZ").reorder("XYZ");
      return glow(
        shape(
          [x, y + r * Math.sin(lat), z],
          [d * Math.sin(Math.PI / n) * Math.cos(lat), d * 0.19, d * 0.035],
          color,
          "box",
          { rx, ry, rz },
        ),
        color,
      );
    });
  }).flat();
  // Use a dark core between the individual mirror tiles.
  return fixture(
    [0, y, 0],
    "#b299ff",
    [
      cyl(0, 0.042, 0, d * 0.727, 0.084, coal),
      cyl(0, 0.084, 0, d * 0.586, 0.038, edge),
      cyl(0, (y + 0.064) / 2, 0, d * 0.112, y - 0.064, coal),
      orb(0, y, 0, d * 0.98, "#85849c"),
      ...tiles,
    ],
    { motion: "disco", power: 3 },
  );
}
const foot = "#22425e";
const pearl = new Color("#fffdf6");
const rose = new Color("#ff7a9f");
export const stageLamps = {
  lampustudio: panel(false),
  reflektor: panel(true),
  sorotpentas: spot(false),
  laserpentas: spot(true),
  paratas: rig(true),
  sorotatas: rig(false),
  diskotanam: disco(0.486, 0.487),
  diskomeja: disco(0.298, 0.378),
  diskolantai: disco(1.505, 0.523),
  sorotneon: fixture(
    [0, 0.238, 0],
    cyan,
    [
      shape([0, 0.119, 0], [1.134, 0.238, 1.134], ink, "bevel"),
      ...sides.flatMap((s) => [
        glow(shape([s * 0.567, 0.115, 0], [0.012, 0.174, 1.069], foot), cyan),
        glow(shape([0, 0.115, s * 0.567], [1.069, 0.174, 0.012], foot), cyan),
      ]),
      glow(cyl(0, 0.235, 0, 0.808, 0.011, "#2a8290"), cyan),
      glow(cyl(0, 0.238, 0, 0.599, 0.01, "#5ecbd3"), "#deffff"),
    ],
    {
      beams: [
        {
          start: [0, 0.242, 0],
          pitch: -Math.PI / 2,
          yaw: 0,
          radius: 0.521,
          length: 2.17,
          hue: 0.51,
        },
      ],
    },
  ),
  tiangneon: fixture(
    [0, 1.175, 0],
    cyan,
    [
      cyl(0, 1.249, 0, 0.515, 2.498, foot),
      ...Array.from({ length: 12 }, (_, i) =>
        glow(
          cyl(0, 0.132 + i * 0.203, 0, 0.524, 0.193, i % 2 ? "#229bad" : "#47cfde"),
          i % 3 ? "#60f8ff" : "#bbfaff",
        ),
      ),
      ...circle(9).map((a) =>
        shape([0.259 * Math.cos(a), 1.249, 0.259 * Math.sin(a)], [0.009, 2.49, 0.009], foot),
      ),
    ],
    { motion: "prism" },
  ),
  lampulantai: fixture(
    [0, 0.98, 0],
    "#ffada2",
    [
      ...[0.023, 1.925].map((y) => shape([0, y, 0], [0.414, 0.046, 0.414], ink)),
      ...sides.flatMap((s) =>
        sides.map((t) => shape([s * 0.186, 0.967, t * 0.186], [0.033, 1.907, 0.033], ink)),
      ),
      ...Array.from({ length: 20 }, (_, i) =>
        glow(
          shape([0, 0.092 + i * 0.093, 0], [0.371, 0.093, 0.371], i < 5 ? steel : ivory),
          "#" +
            pearl
              .clone()
              .lerp(rose, i / 19)
              .getHexString(),
        ),
      ),
    ],
    { motion: "prism" },
  ),
};
