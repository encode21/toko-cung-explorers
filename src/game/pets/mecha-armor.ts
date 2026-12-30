import { BufferGeometry, Float32BufferAttribute, Group, Vector3 } from "three";
import { Pieces } from "./pieces";

export type V = [number, number, number];
export const sides = [-1, 1];
export const shell = "#fff9e9",
  edge = "#c2c7db",
  ink = "#151927",
  steel = "#425987",
  blue = "#408aff",
  ice = "#66eaff",
  hull = "#252b38";

// Two ridges, one on either side of a shared rim. Keep exact sharp edges and
// consistently outward normals even on the mirrored half of a plate.
export function plate(b: Pieces, paint: string, rim: V[], top: V, bottom: V, back = paint) {
  if (b.poseOnly) return;
  for (const [a, opposite, c] of [
    [top, bottom, paint],
    [bottom, top, back],
  ] as const) {
    const data: number[] = [];
    const apex = new Vector3(...a),
      outward = apex.clone().sub(new Vector3(...opposite));
    rim.forEach((p, i) => {
      const q = rim[(i + 1) % rim.length]!;
      const n = new Vector3(...p).sub(apex).cross(new Vector3(...q).sub(apex));
      if (n.dot(outward) > 0) data.push(...p, ...q, ...a);
      else data.push(...q, ...p, ...a);
    });
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(data, 3));
    g.computeVertexNormals();
    b.geometry(g, c);
  }
}

// Faceted, swept lance. The ridge runs the whole length instead of a cone.
export function lance(
  b: Pieces,
  color: string,
  base: V,
  tip: V,
  w: number,
  h: number,
  axis: V = [1, 0, 0],
) {
  if (b.poseOnly) return;
  const p = new Vector3(...base),
    dir = new Vector3(...tip).sub(p).normalize();
  const v = dir
    .clone()
    .cross(new Vector3(...axis))
    .normalize();
  const u = v.clone().cross(dir);
  const at = (x: number, y: number) =>
    p
      .clone()
      .addScaledVector(u, x * w)
      .addScaledVector(v, y * h)
      .toArray();
  plate(
    b,
    color,
    [at(-1, 0), at(0, 1), at(1, 0), at(0, -1)],
    tip,
    p.addScaledVector(dir, -w).toArray(),
  );
}

export function jewel(b: Pieces, y: number, z: number, r: number) {
  if (b.poseOnly) return;
  for (const [d, s, c] of [
    [0, 1, steel],
    [0.016, 0.73, blue],
    [0.029, 0.53, ice],
  ] as const) {
    const a = r * s,
      f = z + d;
    plate(
      b,
      c,
      [
        [0, y + a, f],
        [a, y, f],
        [0, y - a, f],
        [-a, y, f],
      ],
      [0, y, f + 0.43 * a],
      [0, y, f - 0.48 * a],
    );
  }
}

export function mechaHead(neck: Group, stage: number, length: number) {
  const b = new Pieces();
  const growth = [0.28, 0.52, 0.78, 1][stage]!;
  const snout = 0.18 + growth * 0.136;
  b.loft(
    ink,
    [
      [0, 0, -0.178, 0.04, 0.054],
      [0, 0.002, -0.109, 0.145, 0.148],
      [0, 0.01, 0.031, 0.153, 0.134],
      [0, -0.02, 0.14, 0.117, 0.095],
      [0, -0.074, snout - 0.055, 0.082, 0.055],
      [0, -0.103, snout, 0.046, 0.038],
    ],
    10,
  );
  // Ceremonial mask, tooth-like cheek guards and hooked lower jaw.
  plate(
    b,
    shell,
    [
      [-0.105, 0.031, 0.137],
      [0, 0.104, 0.148],
      [0.105, 0.031, 0.137],
      [0.062, -0.058, snout + 0.028],
      [0, -0.095, snout + 0.042],
      [-0.062, -0.058, snout + 0.028],
    ],
    [0, 0.02, snout - 0.022],
    [0, -0.051, 0.155],
    edge,
  );
  lance(b, ink, [0, -0.1, snout - 0.022], [0, -0.196, snout + 0.009], 0.055, 0.046);
  plate(
    b,
    shell,
    [
      [-0.151, 0.05, -0.066],
      [0, 0.166, -0.159],
      [0.151, 0.05, -0.066],
      [0.094, 0.059, 0.183],
      [0, 0.011, 0.26],
      [-0.094, 0.059, 0.183],
    ],
    [0, 0.19, 0.081],
    [0, -0.027, 0.026],
    edge,
  );
  // Seat the diamond in a sloping part of the mask, flush with the brow.
  plate(
    b,
    shell,
    [
      [0, 0.253, 0.071],
      [0.092, 0.094, 0.164],
      [0, 0.016, 0.244],
      [-0.092, 0.094, 0.164],
    ],
    [0, 0.106, 0.207],
    [0, 0.077, 0.039],
  );
  jewel(b, 0.116, 0.182, 0.053);
  for (const i of sides) {
    const p = (x: number, y: number, z: number): V => [i * x, y, z];
    for (let k = 0; k < 2; k++) {
      const z = snout - 0.047 - k * 0.063;
      lance(
        b,
        shell,
        p(0.068 + 0.019 * k, -0.036 + 0.024 * k, z),
        p(0.076 + 0.018 * k, -0.092 + 0.016 * k, z - 0.026),
        0.018,
        0.044,
      );
    }
    // Recessed visor slit under a long, swept eyebrow.
    const eye = stage === 0 ? 0.049 : 0.022;
    plate(
      b,
      ice,
      [
        p(0.066, -0.022, 0.229),
        p(0.111, eye, 0.173),
        p(0.161, 0.044, 0.082),
        p(0.128, -eye, 0.159),
      ],
      p(0.136, 0.003, 0.178),
      p(0.075, 0.002, 0.143),
    );
    plate(
      b,
      steel,
      [
        p(0.079, 0.01, 0.226),
        p(0.097, 0.116, 0.082),
        p(0.165, 0.13, -0.047),
        p(0.17 + 0.17 * growth, 0.12 + 0.22 * growth, -0.075 - 0.263 * growth),
        p(0.214, 0.034, -0.082),
        p(0.158, 0.04, 0.102),
      ],
      p(0.223, 0.136, -0.022),
      p(0.114, 0.044, 0.002),
      ink,
    );
    if (stage >= 1)
      lance(
        b,
        "#5079bd",
        p(0.204, 0.143, -0.061),
        p(0.17 + 0.17 * growth, 0.12 + 0.22 * growth, -0.075 - 0.263 * growth),
        0.031,
        0.051,
      );
    lance(
      b,
      shell,
      p(0.077, 0.119, 0.057),
      p(0.076 + 0.053 * growth, 0.163 + 0.207 * growth, 0.112 + 0.15 * growth),
      0.024,
      0.035,
    );
    lance(b, ink, p(0.125, -0.039, -0.086), p(0.246, 0.024, -0.16 - 0.235 * growth), 0.084, 0.094);
    if (stage >= 2)
      lance(b, shell, p(0.117, -0.068, -0.087), p(0.169, -0.057, -0.32), 0.065, 0.036);
    for (const [x, r, c] of [
      [0.147, 0.052, steel],
      [0.161, 0.035, blue],
      [0.173, 0.025, ice],
    ] as const)
      b.tube(c, p(x, -0.061, 0.039), r, r, 0.018, [0, 0, Math.PI / 2], 10);
  }
  lance(b, shell, [0, 0.102, 0.048], [0, 0.209 + 0.139 * growth, 0.053], 0.097, 0.106);
  lance(
    b,
    ink,
    [0, 0.135, -0.087],
    [0, 0.216 + 0.194 * growth, -0.093 - 0.18 * growth],
    0.083,
    0.14,
  );
  if (stage >= 2)
    lance(
      b,
      "#38e0ee",
      [0, 0.195, -0.168],
      [0, 0.263 + 0.102 * growth, -0.251 - 0.216 * growth],
      0.038,
      0.091,
    );
  const head = b.attach(neck, [0, length, 0]);
  head.name = "Head";
  head.scale.setScalar(stage === 0 ? 1.11 : 1);
  return head;
}

export function mechaNeck(body: Group, stage: number, wearsCollar: boolean, mounted: boolean) {
  const b = new Pieces();
  const length = [0.408, 0.546, 0.693, 0.814][stage]!;
  const bands = stage + 2;
  // Each overlapping gorget follows one axis. The dark keel stays exposed
  // between the two halves of the ivory armour.
  const radius = (y: number) => 0.231 - (0.113 * y) / length;
  b.loft(ink, [
    [0, -0.125, 0, 0.19, 0.21],
    [0, 0, 0, 0.218, 0.218],
    [0, length * 0.61, 0, 0.142, 0.153],
    [0, length - 0.07, 0, 0.131, 0.135],
    [0, length, 0, 0.126, 0.124],
    [0, length + 0.078, 0, 0.069, 0.068],
  ]);
  // Round the upper yoke into the mask. A narrow dark rim separates the
  // turning head from the last fixed band of the gorget.
  b.tube(steel, [0, length - 0.047, 0], 0.143, 0.144, 0.038, [0, 0, 0], 16);
  for (let j = 0; !b.poseOnly && j < bands; j++) {
    const y = (length * j) / bands,
      h = length / bands;
    const vertices: number[] = [],
      accents: number[] = [],
      seams: number[] = [];
    const n = 16;
    for (let k = 0; k < n; k++) {
      const vertex = (l: number, up: number): V => {
        const phi = (l * Math.PI * 2) / n;
        const r = radius(y + up * h) + 0.032 - 0.021 * up;
        return [
          r * Math.sin(phi),
          y + h * (up * 1.09 - 0.12) - r * 0.27 * Math.cos(phi),
          r * Math.cos(phi),
        ];
      };
      const a = vertex(k, 0),
        d = vertex(k + 1, 0),
        e = vertex(k, 1),
        f = vertex(k + 1, 1);
      const ring = k === 0 || k === n - 1 ? accents : vertices;
      const low = vertex(k, 0.076),
        right = vertex(k + 1, 0.076);
      ring.push(...low, ...right, ...e, ...e, ...right, ...f);
      const lip = ring === vertices ? seams : accents;
      lip.push(...a, ...d, ...low, ...low, ...d, ...right);
      const inner = (p: V): V => [p[0] * 0.77, p[1] + 0.006, p[2] * 0.77];
      lip.push(...a, ...inner(a), ...d, ...inner(a), ...inner(d), ...d);
    }
    for (const [data, c] of [
      [vertices, shell],
      [seams, "#b9b6b7"],
      [accents, "#101738"],
    ] as const) {
      const g = new BufferGeometry();
      g.setAttribute("position", new Float32BufferAttribute(data, 3));
      g.computeVertexNormals();
      b.geometry(g, c);
    }
    const r = radius(y) + 0.032;
    for (const i of sides) {
      b.box(ink, [i * r * 0.506, y - 0.019 - 0.216 * r, 0.857 * r], [r * 0.213, 0.025, 0.012], 0, [
        0,
        i * 0.588,
        0,
      ]);
      lance(
        b,
        steel,
        [0, y - 0.012 - 0.27 * r, r + 0.005],
        [i * 0.38 * r, y - 0.012 - 0.25 * r, r * 0.92],
        0.009,
        0.009,
        [0, 1, 0],
      );
    }
    if (j > 0 || stage >= 2) {
      // Overlapping white vanes carry a narrower blue cutting edge. Build
      // them from the same neck radius as the bands, including the hatchling.
      const l = (0.128 + 0.051 * stage) * (0.42 + (0.7 * j) / bands);
      const tip: V = [0, y - 0.56 * h, -r - l];
      const rootZ = -r * 0.73;
      for (const side of sides) {
        const x = side * r;
        plate(
          b,
          shell,
          [
            [0, y + 1.04 * h, rootZ],
            [0.778 * x, y + 0.81 * h, -0.675 * r],
            [0.781 * x, y - 0.13 * h, -0.736 * r],
            [0.35 * x, y - 0.474 * h, -r - 0.56 * l],
            tip,
          ],
          [0.49 * x, y + 0.52 * h, -r - 0.25 * l],
          [0, y + 0.18 * h, rootZ - 0.03],
          edge,
        );
      }
      plate(
        b,
        steel,
        [
          [0, y + h, -r * 0.806],
          [-0.548 * r, y + 0.49 * h, -r - 0.203 * l],
          [0, tip[1] + 0.008, tip[2] - 0.053],
          [0.548 * r, y + 0.49 * h, -r - 0.203 * l],
        ],
        [0, y + 0.62 * h, -r - 0.42 * l],
        [0, y + 0.131 * h, -r * 0.832],
        steel,
      );
    }
  }
  if (wearsCollar) {
    // Inset the earned trim in the bottom seam, below the raised gorget.
    b.ring("#209fa9", [0, 0.119, 0], radius(0.119) + 0.036, 0.014, [Math.PI / 2 - 0.26, 0, 0]);
    b.ball("#ffd673", [0, 0.056, radius(0.119) + 0.036], [0.026, 0.026, 0.023]);
  }
  const neck = b.attach(body, [0, 0.091, 0.346]);
  neck.name = "ArmoredNeck";
  const tilt = mounted ? 0.606 : 0.553;
  const head = mechaHead(neck, stage, length);
  return { neck, head, tilt };
}

export function breastplate(b: Pieces, stage: number) {
  const width = 0.25 + 0.079 * stage;
  for (const i of sides) {
    const p = (x: number, y: number, z: number): V => [x * i, y, z];
    // Fixed shoulder socket. The moving spar ends inside this cup even
    // when folded all the way back along the spine.
    b.ball(ink, p(0.22, 0.067, 0.284), [0.084, 0.091, 0.108]);
    plate(
      b,
      shell,
      [
        p(0.198, 0.148, 0.431),
        p(0.188, 0.185, 0.249),
        p(0.254, 0.084, 0.124),
        p(0.323, -0.016, 0.26),
        p(0.312, 0, 0.395),
      ],
      p(0.355, 0.075, 0.339),
      p(0.139, 0.035, 0.275),
      edge,
    );
    lance(b, steel, p(0.307, 0.105, 0.339), p(0.244, 0.095, 0.187), 0.015, 0.032);
    plate(
      b,
      shell,
      [
        p(0.028, -0.164, 0.676),
        p(0.142, 0.016, 0.62),
        p(width, 0.205, 0.475),
        p(0.246, -0.072, 0.587),
      ],
      p(0.157, -0.049, 0.671),
      p(0.142, -0.127, 0.495),
      edge,
    );
    lance(b, edge, p(0.206, -0.098, 0.526), p(width + 0.063, 0.061, 0.367), 0.067, 0.055);
    lance(b, steel, p(0.173, -0.051, 0.656), p(width * 0.927, 0.172, 0.502), 0.012, 0.014);
    b.ball(blue, p(0.18, -0.06, 0.665), [0.026, 0.023, 0.021]);
    b.ball(ice, p(0.18, -0.06, 0.678), [0.017, 0.016, 0.014]);
  }
  plate(
    b,
    edge,
    [
      [0, 0.066, 0.615],
      [0.184, -0.074, 0.621],
      [0, -0.219, 0.568],
      [-0.184, -0.074, 0.621],
    ],
    [0, -0.09, 0.686],
    [0, -0.072, 0.418],
  );
  jewel(b, -0.092, 0.661, 0.088 + stage * 0.014);
}
