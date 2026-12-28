import { FurnitureMesh, type Point } from "../home/furniture-mesh";
import { loftLayout } from "../home/loft";

const { sin, cos, PI, hypot } = Math;
const sides = [-1, 1];
const teak = "#945635",
  dark = "#533528",
  oak = "#c18a55",
  woven = "#dbad6c",
  brass = "#edb858",
  lime = "#f4dfbe",
  linen = "#fff5e4",
  jade = "#208b87",
  coral = "#dc6e50",
  night = "#253e44";

type Block = { position: Point; args: Point; rotation?: Point };

// Split out the small props so every distant villa needs just its shell and lamps.
class Pavilion extends FurnitureMesh {
  detail = new FurnitureMesh();
  bulbs = new FurnitureMesh();
  blocks: Block[] = [];
  ramp?: Float32Array;
  landing?: Block;

  solid(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rotation: Point = [0, 0, 0],
  ) {
    this.blocks.push({ position: [x, y, z], args: [w / 2, h / 2, d / 2], rotation });
  }
  column(x: number, z: number, height: number, width = 0.23) {
    this.box(x, height / 2, z, width, height, width, dark);
    this.solid(x, height / 2, z, width, height, width);
    for (const y of [0.24, height - 0.24]) {
      this.box(x, y, z, width + 0.08, 0.42, width + 0.08, teak);
      this.box(x, y, z, width + 0.1, 0.065, width + 0.1, brass);
    }
  }
  floor(width: number, depth: number) {
    this.box(0, 0.005, 0, width, 0.014, depth, teak);
    const rows = Math.ceil(depth / 0.38),
      pitch = depth / rows;
    for (let i = 0; i < rows; i++) {
      this.box(
        0,
        0.014,
        (i + 0.5) * pitch - depth / 2,
        width,
        0.012,
        pitch - 0.009,
        ["#ba8051", "#bd8253", "#c28a5b", "#b77d50"][i % 4]!,
      );
    }
  }
  pendant(x: number, y: number, z: number, drop: number) {
    this.box(x, y - drop / 2, z, 0.027, drop, 0.027, dark);
    const top = y - drop;
    this.bulbs.oval(x, top - 0.24, z, 0.43, 0.49, 0.43, linen, undefined, 8);
    for (const dy of [0, 0.48]) this.disc(x, top - dy, z, 0.28, 0.075, 0.28, teak, 8);
    for (let i = 0; i < 8; i++) {
      const a = (i * PI) / 4;
      this.detail.tube(
        [0, 0.25, 0.5, 0.75, 1].map((t) => {
          const r = 0.13 + 0.145 * sin(t * PI);
          return [x + r * cos(a), top - 0.48 * t, z + r * sin(a)];
        }),
        0.028,
        oak,
        4,
      );
    }
  }
  plant(x: number, z: number, scale = 1) {
    const m = this.detail,
      h = 0.52 * scale;
    this.solid(x, h / 2, z, h, h, h);
    m.oval(x, h / 2 + 0.025, z, h * 1.14, h, h * 1.14, linen, undefined, 8);
    m.disc(x, h * 0.92, z, h, 0.075, h, oak, 10);
    m.disc(x, h * 0.96, z, h * 0.9, 0.06, h * 0.9, dark, 10);
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4,
        span = scale * (0.65 - 0.036 * i);
      m.surface(
        2,
        5,
        (u, v) => {
          const spread = (u - 0.5) * 0.28 * scale * sin(v * PI),
            r = v * span;
          return [
            x + r * cos(a) - spread * sin(a),
            h * 0.94 +
              scale * (v * (1.08 + i * 0.028) - v * v * (0.78 - i * 0.045)) -
              Math.abs(spread) * 0.46,
            z + r * sin(a) + spread * cos(a),
          ];
        },
        ["#316f46", "#78a043", "#459454"][i % 3]!,
      );
    }
  }
}

function gable(m: Pavilion, half: number, base: number, rise: number, z0: number, z1: number) {
  const z = (z0 + z1) / 2,
    depth = z1 - z0,
    length = hypot(half, rise),
    rows = Math.ceil(length / 0.56);
  const straw = ["#bf8c4c", "#c49452", "#cc9c59", "#bd8b49"];
  for (const s of sides) {
    const slope = -s * Math.atan2(rise, half);
    const rot: Point = [0, 0, slope];
    m.box((s * half) / 2, base + rise / 2, z, length, 0.24, depth, oak, 0, rot);
    m.solid((s * half) / 2, base + rise / 2, z, length, 0.24, depth, rot);
    // Overlapping courses with an irregular bottom edge, held by a dark timber fascia.
    for (let i = 0; i < rows; i++) {
      const panels = Math.ceil(depth * 2.5);
      m.surface(
        8,
        1,
        (u, v) => [
          s * half * (1 - i / rows),
          base + (rise * i) / rows + 0.14 + 0.25 * v,
          z0 + depth * u,
        ],
        "#b7824c",
      );
      m.surface(
        panels,
        1,
        (u, v) => {
          const ragged = Math.sin(63 * u + 4 * i) * 0.034;
          const t = (i + v * 1.015) / rows;
          return [
            s * half * (1 - t),
            base + rise * t + 0.25 + 0.11 * (1 - v) + ragged,
            z0 + depth * u,
          ];
        },
        straw[i % 4]!,
      );
    }
    for (const edge of [z0, z1]) {
      m.box((s * half) / 2, base + rise / 2 + 0.09, edge, length + 0.32, 0.47, 0.19, dark, 0, rot);
      m.box(
        (s * half) / 2,
        base + rise / 2 + 0.13,
        edge,
        length + 0.34,
        0.105,
        0.205,
        woven,
        0,
        rot,
      );
    }
    m.box(s * half, base + 0.06, z, 0.18, 0.48, depth, teak);
    for (let i = 0; i <= depth / 1.8; i++)
      m.box((s * half) / 2, base + rise / 2 - 0.17, z0 + i * 1.8, length, 0.16, 0.13, teak, 0, rot);
    const bundles = Math.ceil(depth * 9);
    for (let i = 0; i < bundles; i++) {
      const p = z0 + ((i + 0.5) * depth) / bundles;
      m.detail.box(
        s * (half + 0.05),
        base + sin(8 * i) * 0.054,
        p,
        0.67,
        0.14,
        depth / bundles + 0.01,
        straw[(i * 3) % 4]!,
        0,
        rot,
      );
    }
  }
  m.box(0, base + rise + 0.23, z, 0.39, 0.4, depth + 0.65, teak);
}

function sofa(m: Pavilion, x: number, z: number, dir: number, width = 2.25, y = 0) {
  const d = m.detail;
  m.solid(x, y + 0.34, z, width, 0.68, 0.92);
  d.box(x, y + 0.2, z, width, 0.19, 0.92, teak, 0.04);
  d.box(x, y + 0.39, z, width - 0.1, 0.23, 0.92, linen, 0.08);
  d.box(x, y + 0.71, z - dir * 0.36, width, 0.65, 0.24, linen, 0.08, [-dir * 0.13, 0, 0]);
  for (const s of sides) {
    const edge = x + s * (width / 2 - 0.1);
    d.box(edge, y + 0.45, z, 0.2, 0.49, 0.92, lime, 0.06);
    d.pillow(edge - s * 0.24, y + 0.68, z - dir * 0.1, 0.42, 0.43, 0.18, s === 1 ? jade : coral, [
      -dir * 0.23,
      0,
      s * 0.19,
    ]);
    for (const t of sides) d.box(edge, y + 0.1, z + t * 0.33, 0.11, 0.18, 0.11, dark);
  }
}

function table(m: Pavilion, x: number, z: number, y = 0) {
  const d = m.detail;
  m.solid(x, y + 0.23, z, 1.32, 0.46, 0.77);
  d.box(x, y + 0.43, z, 1.35, 0.08, 0.79, oak, 0.035);
  for (const a of sides)
    for (const b of sides) d.box(x + 0.54 * a, y + 0.22, z + 0.29 * b, 0.063, 0.39, 0.063, teak);
  d.oval(x, y + 0.5, z, 0.39, 0.11, 0.39, jade);
  for (let i = 0; i < 5; i++)
    d.oval(
      x + 0.1 * cos(1.25 * i),
      y + 0.57,
      z + 0.1 * sin(1.25 * i),
      0.13,
      0.14,
      0.13,
      i % 2 ? coral : brass,
      undefined,
      6,
    );
}

function terrace(m: Pavilion, half: number, rear: number) {
  const d = m.detail;
  for (const s of sides) {
    const x = s * (half - 1.4),
      z = rear + 1.36;
    m.solid(x, 0.27, z, 0.91, 0.54, 2.06);
    for (const a of sides)
      for (const b of sides) d.box(x + a * 0.34, 0.17, z + 0.74 * b, 0.085, 0.3, 0.085, teak);
    d.box(x, 0.28, z, 0.91, 0.09, 2.07, oak, 0.035);
    d.box(x, 0.39, z - 0.31, 0.87, 0.14, 1.42, linen, 0.05);
    d.box(x, 0.61, z + 0.69, 0.87, 0.15, 0.8, linen, 0.05, [-0.62, 0, 0]);
    d.pillow(x, 0.8, z + 0.78, 0.66, 0.19, 0.29, jade, [-0.62, 0, 0]);
    for (const shade of [-1, 0, 1])
      d.box(x, 0.462, z - 0.45 + 0.11 * shade, 0.88, 0.012, 0.11, shade ? jade : lime);
  }
  const pole = half - 2.43,
    z = rear + 1.29;
  m.rod([pole, 0, z], [pole, 2.65, z], 0.073, teak);
  m.solid(pole, 1.28, z, 0.18, 2.56, 0.18);
  m.disc(pole, 0.47, z, 0.72, 0.07, 0.72, oak, 12);
  m.disc(pole, 0.07, z, 0.4, 0.11, 0.4, teak, 10);
  for (let i = 0; i < 12; i++) {
    m.surface(
      4,
      3,
      (u, v) => {
        const a = ((i + u) * PI) / 6;
        return [
          pole + cos(a) * 1.22 * v,
          2.61 - 0.5 * v ** 1.5 - 0.11 * v ** 4 * sin(PI * u),
          z + sin(a) * 1.22 * v,
        ];
      },
      i % 2 ? "#eeb64b" : "#ffe39a",
    );
  }
}

function bedroom(m: Pavilion, x: number, z: number) {
  const d = m.detail;
  m.solid(x, 0.36, z, 2.24, 0.72, 2.15);
  d.box(x + 0.4, 0.043, z, 3.19, 0.035, 3.27, "#cb9967");
  d.box(x + 0.4, 0.063, z, 3.02, 0.013, 3.1, "#f7dec1");
  d.box(x, 0.29, z, 2.23, 0.38, 2.17, oak, 0.05);
  d.box(x, 0.57, z, 2.19, 0.26, 2.08, linen, 0.09);
  d.box(x + 0.3, 0.698, z, 1.62, 0.13, 2.16, "#fffbef", 0.06);
  d.box(x + 0.59, 0.774, z, 0.45, 0.035, 2.17, jade, 0.015);
  for (const t of sides) {
    d.box(x + 0.59 + 0.163 * t, 0.795, z, 0.018, 0.007, 2.07, brass);
    d.box(x + 1.83, 0.074, z + 1.4 * t, 0.39, 0.009, 0.056, teak);
  }
  d.box(x - 1.12, 0.87, z, 0.13, 1.13, 2.12, teak, 0.06);
  for (let i = 0; i < 3; i++)
    d.box(x - 1.04, 1.16, z + (i - 1) * 0.67, 0.09, 0.48, 0.6, woven, 0.035);
  for (const s of sides) {
    d.pillow(x - 0.76, 0.79, z + 0.48 * s, 0.45, 0.22, 0.79, linen, [0, -s * 0.045, -0.18]);
    d.pillow(x - 0.54, 0.87, z + 0.49 * s, 0.23, 0.31, 0.56, coral, [0, 0, -0.41]);
    const side = z + 1.43 * s;
    m.solid(x - 0.82, 0.3, side, 0.55, 0.6, 0.52);
    d.box(x - 0.535, 0.43, side, 0.03, 0.22, 0.48, teak);
    d.box(x - 0.501, 0.43, side, 0.05, 0.04, 0.17, brass);
    d.box(x - 0.82, 0.32, side, 0.56, 0.55, 0.53, oak, 0.035);
    d.disc(x - 0.82, 0.67, side, 0.22, 0.12, 0.22, teak, 8);
    d.disc(x - 0.82, 0.81, side, 0.05, 0.23, 0.05, brass, 6);
    m.bulbs.disc(x - 0.82, 1.04, side, 0.37, 0.33, 0.37, linen, 10);
  }
}

// Framed pressed leaves on the ivory panels of the sliding doors.
function botanical(d: FurnitureMesh, x: number, y: number, z: number) {
  d.box(x, y, z, 1.17, 1.47, 0.082, oak);
  d.box(x, y, z + 0.045, 1.08, 1.38, 0.018, linen);
  d.box(x, y, z + 0.064, 0.028, 1.24, 0.013, teak, 0, [0, 0, -0.48]);
  for (let i = 0; i < 8; i++)
    for (const s of sides) {
      const t = i / 8;
      const dx = 0.264 * (1 - t * t);
      d.surface(
        2,
        3,
        (u, v) => {
          const along = i * 0.115 - 0.36 + v * 0.25;
          const across = s * dx * v + 0.09 * (u - 0.5) * sin(PI * v);
          return [
            x + 0.46 * along + across,
            y + 0.887 * along - 0.51 * across,
            z + 0.075 + v * 0.03 - 0.017 * Math.abs(u - 0.5),
          ];
        },
        s > 0 ? "#548e47" : "#296949",
      );
    }
}

function washroom(m: Pavilion, x: number, z: number) {
  const d = m.detail;
  m.solid(x, 0.45, z, 1.04, 0.9, 2.11);
  d.box(x, 0.71, z, 1.01, 0.13, 2.13, oak, 0.045);
  d.box(x + 0.39, 1.41, z, 0.09, 1.13, 1.57, brass, 0.04);
  d.box(x + 0.32, 1.41, z, 0.055, 1.04, 1.47, "#aacdcb", 0.025);
  for (const side of sides) {
    d.disc(x - 0.12, 0.83, z + 0.46 * side, 0.5, 0.16, 0.6, linen, 14);
    d.disc(x - 0.12, 0.915, z + 0.46 * side, 0.4, 0.018, 0.5, "#a1dbda", 14);
    d.tube(
      [
        [x + 0.18, 0.77, z + 0.46 * side],
        [x + 0.18, 1.09, z + 0.46 * side],
        [x, 1.09, z + 0.46 * side],
      ],
      0.05,
      brass,
    );
    d.box(x, 0.36, z + side * 0.92, 0.77, 0.7, 0.1, teak);
  }
  // Timber screen separates the vanity from the lounge, with a gap towards the terrace.
  m.solid(x - 1.65, 1.09, z + 0.37, 0.1, 2.18, 1.84);
  for (let i = 0; i < 12; i++) d.box(x - 1.65, 1.09, z - 0.47 + i * 0.15, 0.1, 2.18, 0.081, oak);
  for (const h of [0.08, 2.13]) d.box(x - 1.65, h, z + 0.36, 0.12, 0.09, 1.91, teak);
}

function entry(m: Pavilion, half: number, front: number, eave: number, deluxe: boolean) {
  const r = deluxe ? 2.35 : 1.24,
    spring = 2.12;
  const archTop = spring + r * 0.73;
  const crown = (t: number): [number, number] => [cos(t * PI) * r, spring + sin(t * PI) * r * 0.73];
  const arc = Array.from({ length: 17 }, (_, i) => crown(i / 16));
  m.panel([...arc, [-r, eave], [r, eave]], front, 0.16, lime);
  m.tube(
    arc.map(([x, y]) => [x, y, front + 0.045]),
    0.24,
    teak,
  );
  m.solid(0, (archTop + eave) / 2, front, 2 * r, eave - archTop, 0.18);
  for (const s of sides) {
    const w = half - r,
      x = s * (r + w / 2);
    m.box(x, eave / 2, front, w, eave, 0.16, lime);
    m.solid(x, eave / 2, front, w, eave, 0.18);
    m.box(s * r, spring / 2, front, 0.23, spring, 0.26, teak);
    m.box(s * r, spring, front, 0.32, 0.14, 0.31, woven);
    m.box(x, 0.19, front, w, 0.36, 0.21, teak);
    for (let i = -3; i <= 3; i++)
      m.box(x + i * 0.13, eave / 2, front + 0.13, 0.061, eave, 0.09, oak);
    m.box(x, 1.92, front + 0.25, 0.36, 0.61, 0.24, dark);
    m.bulbs.box(x, 1.92, front + 0.39, 0.25, 0.46, 0.075, linen);
    m.plant(s * (half - 0.53), front + 0.54, 1.16);
  }
}

function upperDeck(m: Pavilion, w: number, back: number) {
  const loft = loftLayout(w, -2 * back, {
    y: 3.14,
    frontZ: -0.63,
    stairsX: -2.1,
    stairsWidth: 1.82,
    bottomZ: 4.18,
  });
  m.ramp = loft.ramp;
  // The landing must share the ramp's surface-normal support on the final step.
  m.landing = loft.colliders[0]!;
  m.blocks.push(...loft.colliders.slice(1));
  for (const p of [...loft.parts, ...loft.stairs]) {
    if (p.finish === "window") continue;
    m.box(...p.p, ...p.s, p.color, 0, [p.rx ?? 0, p.ry ?? 0, p.rz ?? 0]);
  }
  for (const [x, span] of [
    [-4.41, 2.8],
    [2.31, 7.0],
  ] as const)
    m.box(x, 3.66, -0.63, span, 0.05, 0.04, oak);
  sofa(m, 2.1, back + 0.77, 1, 2.84, 3.14);
  table(m, 2.1, back + 1.99, 3.14);
}

function villa(m: Pavilion, deluxe: boolean) {
  const width = deluxe ? 13 : 9,
    depth = deluxe ? 12 : 9,
    half = width / 2 - 0.69;
  const front = depth / 2 - 0.91,
    back = 2.68 - depth / 2,
    eave = deluxe ? 5.9 : 3.34,
    rise = deluxe ? 4.31 : 3.94;
  const ridge = eave + rise;
  m.floor(width, depth);
  gable(m, width / 2, eave, rise, back - 0.42, depth / 2);
  entry(m, half, front, eave, deluxe);
  for (const s of sides) {
    const x = s * half,
      length = front - back,
      z = (front + back) / 2;
    m.solid(x, eave / 2, z, 0.17, eave, length);
    m.box(x, eave / 2, z, 0.15, eave, length, lime);
    for (const h of [0.18, eave * 0.52, eave - 0.09]) m.box(x, h, z, 0.23, 0.15, length, teak);
    for (let j = 0; j < 4; j++) m.box(x, eave / 2, back + (j * length) / 3, 0.25, eave, 0.21, dark);
    for (const base of deluxe ? [0, 2.94] : [0]) {
      m.box(x + s * 0.13, base + 1.52, z, 0.07, 1.61, 1.81, dark);
      for (let i = 0; i < 9; i++)
        m.detail.box(x + s * 0.18, base + 0.88 + i * 0.16, z, 0.07, 0.12, 1.66, oak, 0, [
          0,
          0,
          0.24 * s,
        ]);
      m.box(x + s * 0.21, base + 0.74, z, 0.35, 0.095, 1.96, teak);
    }
    const screen = half * 0.46,
      sx = s * (half - screen / 2);
    m.solid(sx, eave / 2, back, screen, eave, 0.14);
    m.box(sx, eave / 2, back, screen, eave, 0.14, lime);
    m.box(s * (half - screen), eave / 2, back, 0.13, eave, 0.23, dark);
    m.box(sx, 0.18, back, screen, 0.36, 0.21, teak);
    if (s === 1 || deluxe) botanical(m.detail, sx, 1.84, back + 0.13);
    if (deluxe) botanical(m.detail, sx, 4.73, back + 0.13);
  }
  if (deluxe) {
    upperDeck(m, half * 2, back);
    const d = m.detail;
    // Oval soaking tub and a teak bath tray in the private corner by the vanity.
    const x = 4.99,
      z = 0.46;
    m.solid(x, 0.37, z, 1.2, 0.74, 2.12);
    d.disc(x, 0.15, z, 1.05, 0.27, 1.9, linen);
    d.surface(
      24,
      4,
      (u, v) => [
        x + (0.475 + 0.18 * v) * cos(2 * PI * u),
        0.15 + v * 0.51,
        z + (0.92 + 0.17 * v) * sin(2 * PI * u),
      ],
      linen,
    );
    d.tube(
      Array.from({ length: 24 }, (_, i) => [
        x + 0.655 * cos((i * PI) / 12),
        0.66,
        z + 1.09 * sin((i * PI) / 12),
      ]),
      0.116,
      linen,
      6,
      true,
    );
    d.disc(x, 0.593, z, 1.28, 0.022, 2.14, "#83d9df", 24);
    for (const offset of [-0.13, 0, 0.13])
      d.box(x, 0.74, z + 0.42 + offset, 1.32, 0.048, 0.105, oak);
    d.disc(x, 0.84, z + 0.43, 0.18, 0.16, 0.18, linen, 10);
    d.disc(x, 0.93, z + 0.43, 0.14, 0.03, 0.14, brass, 10);
    d.box(2.93, 0.028, back + 1.62, 3.37, 0.014, 2.49, woven);
    d.box(2.93, 0.043, back + 1.62, 3.22, 0.014, 2.34, lime);
    // Inlaid wind rose over the entrance.
    m.rod([0, 4.88, front + 0.08], [0, 4.88, front + 0.16], 1.52, teak, 16);
    m.rod([0, 4.88, front + 0.16], [0, 4.88, front + 0.18], 1.38, jade, 16);
    for (let i = 0; i < 8; i++) {
      const a = (i * PI) / 4;
      m.panel(
        [
          [-0.22 * sin(a), 4.88 + 0.22 * cos(a)],
          [(i % 2 ? 0.41 : 0.68) * cos(a), 4.88 + (i % 2 ? 0.41 : 0.68) * sin(a)],
          [0.22 * sin(a), 4.88 - 0.22 * cos(a)],
        ],
        front + 0.2 + (i % 2 ? 0 : 0.014),
        0.012,
        i % 2 ? woven : brass,
      );
    }
    m.box(0, 3.16, back, half * 2, 0.24, 0.26, dark);
    m.box(0, 3.67, back, half * 2, 0.09, 0.11, oak);
    m.box(0, 4.06, back, half * 2, 0.13, 0.14, teak);
    for (let i = -2; i <= 2; i++) m.box(i * 1.27, 3.61, back, 0.067, 0.98, 0.08, teak);
    m.solid(0, 3.6, back, half * 2, 1.02, 0.17);
    m.solid(0, 5.01, back, half * 2, 1.8, 0.1);
    m.glass.surface(1, 1, (u, v) => [(u - 0.5) * half * 1.08, 4.1 + 1.82 * v, back], "#99e1e5");
    sofa(m, 2.91, back + 0.71, 1, 2.79);
    table(m, 2.91, back + 2.14);
    m.plant(4.96, back + 0.77, 1.54);
    m.plant(-5.08, front - 0.81, 1.48);
  }
  // Slatted gable vents admit light into the roof space.
  for (const z of [front, back]) {
    m.box(0, eave, z, half * 2, 0.19, 0.31, dark);
    for (let i = 1; i <= 13; i++) {
      const t = (i - 0.5) / 13;
      m.box(0, eave + t * rise, z, (1 - t) * width, rise / 17, 0.093, i % 2 ? oak : woven);
    }
    m.box(0, eave + rise / 2, z, 0.14, rise, 0.18, teak);
  }
  m.pendant(0, ridge - 0.04, 1.41, ridge - (deluxe ? 4.86 : 3.56));
  bedroom(m, 1.35 - half, 0.48);
  washroom(m, half - 0.69, front - 1.48);
  terrace(m, half + 0.65, -depth / 2);
}

function stringLights(m: Pavilion, x0: number, z0: number, x1: number, z1: number, count: number) {
  const path: Point[] = [];
  for (let i = 0; i <= count; i++) {
    const t = i / count,
      x = x0 + (x1 - x0) * t,
      z = z0 + (z1 - z0) * t;
    const y = 3.19 - 0.52 * 4 * t * (1 - t);
    path.push([x, y, z]);
    if (i === 0 || i === count) continue;
    m.detail.box(x, y - 0.056, z, 0.055, 0.12, 0.055, dark);
    m.bulbs.oval(x, y - 0.17, z, 0.15, 0.18, 0.15, linen, undefined, 6);
  }
  m.tube(path, 0.032, dark, 4);
}

function thatchedBar(m: Pavilion) {
  const d = m.detail;
  m.floor(10, 7);
  for (const s of sides) {
    for (const t of sides) m.column(4.52 * s, 3.06 * t, 3.58, 0.25);
    m.box(4.52 * s, 3.46, 0, 0.24, 0.26, 6.4, dark);
    m.box(0, 3.46, 3.06 * s, 9.34, 0.26, 0.23, dark);
    stringLights(m, s * 4.52, 3.06, s * 4.52, -3.06, 12);
    stringLights(m, 0, 3.06, s * 4.52, 3.06, 8);
    stringLights(m, 0, -3.06, s * 4.52, -3.06, 8);
    m.pendant(2.34 * s, 3.99, 0.68, 1.1);
    m.plant(4.15 * s, -2.51, 1.47);
    // Lifebuoys on the beach side.
    for (let i = 0; i < 8; i++)
      d.tube(
        Array.from({ length: 5 }, (_, j) => {
          const a = ((i + j / 4) * PI) / 4;
          return [4.52 * s + 0.39 * cos(a), 1.81 + 0.39 * sin(a), 3.29];
        }),
        0.18,
        i % 2 ? linen : "#ed5745",
        6,
      );
  }
  // Hipped thatch roof. The underside uses exposed bamboo rafters.
  for (const s of sides) {
    for (const long of [true, false]) {
      const face = (u: number, t: number, y: number): Point => {
        const x = 5.27 - 3.92 * t,
          z = 3.84 * (1 - t);
        return [
          s * x * (long ? 2 * u - 1 : 1),
          3.43 + 2.54 * t ** 1.2 + y,
          s * z * (long ? 1 : 2 * u - 1),
        ];
      };
      m.surface(1, 8, (u, v) => face(u, v, 0), teak);
      for (let i = 0; i < 9; i++) {
        m.surface(
          16,
          1,
          (u, v) => face(u, i / 9, 0.09 + 0.17 * v + sin(31 * u + i * 7) * 0.018),
          "#b68246",
        );
        m.surface(
          16,
          1,
          (u, v) => face(u, (i + v) / 9, 0.14 + 0.115 * (1 - v) + sin(31 * u + i * 7) * 0.018),
          i % 2 ? "#c99755" : "#d7a865",
        );
      }
      for (let j = 0; j <= (long ? 6 : 4); j++) {
        const u = j / (long ? 6 : 4);
        m.tube(
          Array.from({ length: 7 }, (_, i) => face(u, i / 6, -0.04)),
          0.125,
          dark,
          6,
        );
      }
      m.rod(face(0, 0, 0.08), face(1, 0, 0.08), 0.28, oak);
      for (let i = 0; i < (long ? 88 : 62); i++) {
        const u = (i + 0.5) / (long ? 88 : 62);
        d.box(...face(u, 0, sin(i * 5) * 0.06), 0.2, 0.39, 0.2, i % 2 ? oak : woven);
      }
    }
  }
  m.box(0, 6.12, 0, 2.92, 0.31, 0.25, teak);
  m.solid(0, 3.61, 0, 9.62, 0.21, 6.54);
  m.box(0, 3.47, 0, 0.18, 0.17, 6.34, teak);
  m.box(0, 4.09, 0.68, 7.4, 0.16, 0.16, teak);
  m.box(0, 0.53, 0.37, 6.32, 1, 0.76, jade);
  m.box(0, 1.06, 0.37, 6.65, 0.13, 1.04, linen, 0.04);
  m.solid(0, 0.56, 0.37, 6.57, 1.12, 0.97);
  for (let i = -19; i <= 19; i++) d.box(i * 0.16, 0.53, 0.759, 0.073, 0.97, 0.05, oak);
  for (const y of [0.08, 0.94]) m.box(0, y, 0.77, 6.34, 0.085, 0.084, teak);
  for (let i = -2; i <= 2; i++) {
    const x = 1.22 * i;
    d.disc(x, 0.7, 1.63, 0.59, 0.09, 0.59, oak, 12);
    d.disc(x, 0.785, 1.63, 0.55, 0.095, 0.55, coral, 12);
    d.disc(x, 0.25, 1.63, 0.41, 0.041, 0.41, teak, 10);
    for (const s of sides)
      for (const t of sides)
        d.box(x + s * 0.15, 0.34, 1.63 + t * 0.15, 0.062, 0.68, 0.062, dark, 0, [
          t * -0.15,
          0,
          s * 0.15,
        ]);
    m.solid(x, 0.4, 1.63, 0.51, 0.8, 0.51);
    // Fresh coconuts with straws and lime wedges.
    d.oval(x, 1.26, 0.29, 0.3, 0.31, 0.3, "#99ab4f", undefined, 8);
    d.disc(x, 1.39, 0.29, 0.23, 0.023, 0.23, linen, 8);
    d.box(x + 0.057, 1.51, 0.29, 0.023, 0.26, 0.02, coral, 0, [0, 0, -0.34]);
    d.oval(x - 0.105, 1.42, 0.29, 0.13, 0.13, 0.036, "#f6cf47", undefined, 6);
  }
  m.box(0, 0.51, -2.3, 5.02, 0.97, 0.82, teak);
  m.solid(0, 1.01, -2.3, 5.02, 2.02, 0.82);
  for (const s of sides) m.box(s * 2.44, 1.59, -2.6, 0.12, 2.08, 0.17, dark);
  for (let row = 0; row < 3; row++) {
    const y = 1 + 0.55 * row;
    m.box(0, y, -2.32, 5.19, 0.085, 0.86, oak);
    for (let i = -7; i <= 7; i++) {
      const x = i * 0.294,
        h = i % 3 === 0 ? 0.19 : 0.24;
      const shade = ["#417966", coral, "#b27936", jade][(i + row + 8) % 4]!;
      d.disc(x, y + 0.05 + h / 2, -2.28, 0.133, h, 0.133, shade, 6);
      d.disc(x, y + 0.13 + h, -2.28, 0.063, 0.17, 0.063, shade, 6);
      d.disc(x, y + 0.13, -2.28, 0.138, 0.09, 0.138, lime, 6);
    }
  }
}

function compass(m: Pavilion) {
  const colors = [brass, "#8c432c", "#bd8455"];
  for (let i = 0; i < 3; i++) {
    const r = [7.7, 7.44, 6.29][i]!;
    m.disc(0, 0.023 + i * 0.006, 0, r, 0.007, r, colors[i]!, 8);
  }
  for (let i = 0; i < 8; i++) {
    const a = (i * PI) / 4,
      long = i % 2 === 0;
    for (const s of sides) {
      const tip = long ? 3.36 : 2.59;
      m.surface(
        1,
        1,
        (u, v) => {
          const along = tip * u,
            across = s * (1 - u) * v * (long ? 0.36 : 0.19);
          return [
            along * cos(a) - across * sin(a),
            long ? 0.053 : 0.045,
            along * sin(a) + across * cos(a),
          ];
        },
        long ? (s < 0 ? "#ffcf64" : "#975326") : s < 0 ? oak : "#995231",
      );
    }
  }
  m.disc(0, 0.059, 0, 0.55, 0.015, 0.55, dark, 12);
  m.disc(0, 0.073, 0, 0.33, 0.023, 0.33, brass, 12);
}

function lobby(m: Pavilion) {
  const d = m.detail;
  m.floor(20, 14);
  gable(m, 10, 3.78, 8.94, -7, 7);
  compass(m);
  // Each arch uses two laminated bent beams tied back to the A-frame.
  for (const s of sides) {
    const x = s * 9.13;
    m.box(x, 4.24, 0, 0.36, 0.31, 13.6, dark);
    for (const z of [-6.53, 0, 6.53]) {
      m.column(x, z, 4.34, 0.42);
      const rib = (t: number): [number, number] => [
        s * 9.13 * (1 - t ** 1.62),
        11.09 * (1 - (1 - t) ** 1.18),
      ];
      const arc = Array.from({ length: 17 }, (_, i) => rib(i / 16));
      const lower = arc.map(([x, y]): [number, number] => [x - s * 0.57, y - 0.18]);
      m.panel([...arc, ...lower.reverse()], z, 0.41, teak);
      for (const f of sides)
        m.tube(
          arc.map(([x, y]) => [x - 0.26 * s, y, z + 0.21 * f]),
          0.071,
          woven,
          5,
        );
      for (const t of [0.4, 0.52, 0.64, 0.76, 0.88]) {
        const [px, py] = rib(t);
        m.box(
          px,
          (py + 12.72 - Math.abs(px) * 0.894) / 2,
          z,
          0.16,
          Math.abs(12.72 - Math.abs(px) * 0.894 - py),
          0.18,
          dark,
        );
      }
      m.solid(x - s * 0.43, 1.52, z, 1.04, 3.04, 0.44);
    }
    for (const t of sides) {
      m.plant(x - s * 0.84, t * 5.34, 1.71);
      const center = 5.97 * s;
      d.box(center, 0.031, t * 3.71, 4.3, 0.018, 4.17, dark);
      d.box(center, 0.047, t * 3.71, 4.18, 0.02, 4.05, "#edd6b5");
      sofa(m, center, t * 5.09, -t, 3.19);
      table(m, center, t * 3.73);
      m.pendant(center, 7.32, t * 3.69, 3.91);
    }
  }
  // Low curved reception and brass service bell to the left of the through path.
  for (let i = -3; i <= 3; i++) {
    const x = -6.28 - i * i * 0.082,
      z = i * 0.591;
    const ry = -i * 0.241;
    m.box(x, 0.57, z, 0.92, 1.1, 0.81, teak, 0, [0, ry, 0]);
    m.box(x, 1.12, z, 1.05, 0.094, 0.82, oak, 0.02, [0, ry, 0]);
    m.box(x, 0.22, z, 0.95, 0.06, 0.82, brass, 0, [0, ry, 0]);
  }
  m.solid(-6.59, 0.58, 0, 1.52, 1.16, 4.11);
  d.box(-6.38, 1.25, 0.91, 0.26, 0.21, 0.08, night);
  d.box(-6.38, 1.47, 0.91, 0.08, 0.38, 0.63, night, 0.024, [0, 0, -0.14]);
  d.disc(-6.05, 1.21, -0.91, 0.23, 0.075, 0.23, dark, 12);
  d.oval(-6.05, 1.26, -0.91, 0.19, 0.16, 0.19, brass);
  d.oval(-6.05, 1.36, -0.91, 0.061, 0.04, 0.061, dark);
  m.pendant(0, 12.67, 0, 6.89);
  for (let i = 0; i < 8; i++) {
    const a = (i * PI) / 4,
      x = cos(a) * 1.53,
      z = sin(a) * 1.53;
    m.rod([0, 9.16, 0], [x, 7.02, z], 0.042, brass, 5);
    m.pendant(x, 7.02, z, i % 2 ? 0.87 : 1.32);
  }
}

export type ResortKind = "villa" | "deluxe" | "lobby" | "bar";

function build(kind: ResortKind) {
  const m = new Pavilion();
  if (kind === "lobby") lobby(m);
  else if (kind === "bar") thatchedBar(m);
  else villa(m, kind === "deluxe");
  return {
    shell: m.finish(),
    details: m.detail.finish(),
    lights: m.bulbs.finish(),
    window: m.glass.empty ? null : m.glass.finish(),
    blocks: m.blocks,
    ramp: m.ramp,
    landing: m.landing,
  };
}

// Four immutable model variants. Reuse both mesh buffers and collider descriptions across piers.
const models: Partial<Record<ResortKind, ReturnType<typeof build>>> = {};
export function resortModel(kind: ResortKind) {
  return (models[kind] ??= build(kind));
}
