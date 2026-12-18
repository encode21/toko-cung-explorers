import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  MeshStandardMaterial,
  Vector3,
} from "three";

export const turn = 2 * Math.PI;
export type Point = [number, number, number];
export const plantMaterial = new MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.79,
  side: DoubleSide,
});

// One indexed, vertex-coloured mesh per arrangement. Coordinates face +Z.
export class Plants {
  private positions: number[] = [];
  private colors: number[] = [];
  private indices: number[] = [];

  surface(
    columns: number,
    rows: number,
    sample: (u: number, v: number) => [Point, string, number],
    wrap = true,
  ) {
    const offset = this.positions.length / 3;
    const stride = wrap ? columns : columns + 1;
    const paint = new Color();
    let last = "";
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i < stride; i++) {
        const [p, color, light] = sample(i / columns, j / rows);
        if (color !== last) {
          paint.set(color);
          last = color;
        }
        this.positions.push(...p);
        this.colors.push(paint.r * light, paint.g * light, paint.b * light);
        if (j === rows || i === columns) continue;
        const a = offset + j * stride + i,
          b = offset + j * stride + ((i + 1) % stride);
        this.indices.push(a, b, a + stride, b, b + stride, a + stride);
      }
    }
  }

  oval([x, y, z]: Point, [w, h, d]: Point, color: string, angle = 0, segments = 8) {
    const c = Math.cos(angle),
      s = Math.sin(angle);
    this.surface(segments, segments < 8 ? 3 : 4, (u, v) => {
      const r = Math.sin(Math.PI * v);
      const dx = Math.sin(turn * u) * w * r,
        dy = -Math.cos(Math.PI * v) * h;
      return [
        [x + c * dx - s * dy, y + s * dx + c * dy, z + Math.cos(turn * u) * d * r],
        color,
        0.64 + v * 0.52,
      ];
    });
  }

  stem(base: Point, tip: Point, radius: number, color: string) {
    const a = new Vector3(...base),
      axis = new Vector3(...tip).sub(a);
    const side = new Vector3(0, 0, 1).cross(axis).normalize();
    const front = axis.clone().cross(side).normalize();
    this.surface(5, 1, (u, v) => {
      const r = radius * (1 - 0.25 * v);
      const p = a
        .clone()
        .addScaledVector(axis, v)
        .addScaledVector(side, r * Math.cos(u * turn))
        .addScaledVector(front, -r * Math.sin(u * turn));
      return [[p.x, p.y, p.z], color, 0.8 + v * 0.2];
    });
  }

  // A curved blade with a folded midrib. The tip can rise or trail over the lip of a pot.
  leaf(
    [x, y, z]: Point,
    [dx, dy, dz]: Point,
    width: number,
    arch: number,
    color: string,
    twist = 0,
  ) {
    const yaw = Math.atan2(dx, dz) + twist;
    this.surface(
      2,
      5,
      (u, v) => {
        const bend = 4 * v * (1 - v),
          edge = 2 * u - 1;
        const spread = width * 0.5 * edge * Math.pow(bend, 0.74);
        const fold = width * 0.16 * bend * (1 - Math.abs(edge));
        return [
          [
            x + dx * v + Math.cos(yaw) * spread,
            y + dy * v + arch * bend + fold,
            z + dz * v - Math.sin(yaw) * spread + fold * 0.5,
          ],
          color,
          0.53 + v * 0.48 + (u === 0.5 ? 0.26 : 0),
        ];
      },
      false,
    );
  }

  // Alternating leaves fan out from a drooping runner.
  vine([x, y, z]: Point, side: number, steps: number) {
    let node: Point = [x, y, z];
    for (let j = 0; j < steps; j++) {
      const end: Point = [
        x + side * (0.055 * Math.sin(j * 1.4) + 0.045),
        y - 0.082 * (j + 1),
        z + 0.046 + j * 0.008,
      ];
      this.stem(node, end, 0.009, "#568538");
      this.leaf(
        end,
        [side * (j % 2 ? 0.09 : -0.085), -0.105, 0.05],
        0.106 - j * 0.009,
        0.036,
        j % 2 ? "#82c74a" : "#4da657",
        side * (j % 2 ? -1 : 1),
      );
      node = end;
    }
  }

  flower([x, y, z]: Point, radius: number, color: string, phase: number) {
    for (let j = 0; j < 7; j++) {
      const a = (j * turn) / 7 + phase;
      const dx = Math.sin(a) * radius * 0.57,
        dy = Math.cos(a) * radius * 0.57;
      this.oval(
        [x + dx, y + dy, z - dy * 0.34],
        [radius * 0.29, radius * 0.46, radius * 0.19],
        color,
        -a,
        6,
      );
    }
    this.oval(
      [x, y + radius * 0.035, z + radius * 0.16],
      [radius * 0.33, radius * 0.32, radius * 0.23],
      "#ffb216",
    );
  }

  build() {
    const mesh = new BufferGeometry();
    mesh.setAttribute("position", new Float32BufferAttribute(this.positions, 3));
    mesh.setAttribute("color", new Float32BufferAttribute(this.colors, 3));
    mesh.setIndex(this.indices);
    mesh.computeVertexNormals();
    mesh.computeBoundingSphere();
    return mesh;
  }
}

export function windowFlowers(warm: boolean) {
  const b = new Plants();
  // Tapered terracotta trough with rolled rim, dark soil and a pale painted stripe.
  const bands: [number, number][] = [
    [0, 0.83],
    [0.03, 0.87],
    [0.19, 0.94],
    [0.21, 0.95],
    [0.215, 1],
    [0.27, 1],
    [0.285, 0.94],
    [0.27, 0.86],
    [0.265, 0],
  ];
  const colors = [
    "#974329",
    "#c65f37",
    "#ffb370",
    "#d27746",
    "#b65333",
    "#ea8953",
    "#f3a56c",
    "#543423",
    "#543423",
  ];
  const curve = (n: number) => Math.sign(n) * Math.pow(Math.abs(n), 0.39);
  b.surface(24, bands.length - 1, (u, v) => {
    const i = Math.round(v * (bands.length - 1)),
      [y, r] = bands[i]!;
    return [
      [0.83 * r * curve(Math.sin(turn * u)), y, 0.19 * r * curve(Math.cos(turn * u))],
      colors[i]!,
      1,
    ];
  });
  const leaves = ["#398048", "#85bd37", "#4ca849", "#9fd347"];
  const blooms = warm ? ["#ff674d", "#fff8d6", "#ff8d62"] : ["#ffca24", "#fff9e2", "#ffa327"];
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * 0.205;
    const base: Point = [x, 0.25, 0.015];
    for (let j = 0; j < 6; j++) {
      const angle = (j * turn) / 6 + i * 0.61;
      const front = Math.cos(angle);
      b.leaf(
        base,
        [
          0.205 * Math.sin(angle),
          0.12 + 0.064 * Math.sin(i * 3 + j) - 0.16 * front,
          front * 0.2 + 0.042,
        ],
        0.13,
        0.096,
        leaves[(i + j) % leaves.length]!,
      );
    }
    const height = 0.52 + 0.07 * Math.sin(i * 2 + (warm ? 0.6 : 0)) + (i % 2 ? 0.08 : 0);
    const head: Point = [x + 0.026 * Math.sin(i * 2), height, 0.115 + (i % 2) * 0.032];
    b.stem(base, head, 0.015, "#4e8d36");
    b.flower(head, i % 2 ? 0.095 : 0.129, blooms[i % 3]!, i * 1.73);
  }
  b.vine([-0.57, 0.32, 0.17], -1, warm ? 3 : 2);
  b.vine([0.58, 0.34, 0.17], 1, warm ? 2 : 3);
  return b.build();
}
