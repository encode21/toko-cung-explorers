import { FurnitureMesh, type Point } from "../home/furniture-mesh";
import { HEARTH_Z, POOL_CUSHIONS, READING_CHAIRS, SUITE_BENCH, SUITE_SOFAS } from "./seats";
import { terraceBeds, SPA_BEDS } from "./sunbeds";
import { resortBeds } from "./beds";
import { SUITE, SUITE_POOL } from "./model";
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
  plant(x: number, z: number, scale = 1, y = 0) {
    const m = this.detail,
      h = 0.52 * scale;
    this.solid(x, y + h / 2, z, h, h, h);
    m.oval(x, y + h / 2 + 0.025, z, h * 1.14, h, h * 1.14, linen, undefined, 8);
    m.disc(x, y + h * 0.92, z, h, 0.075, h, oak, 10);
    m.disc(x, y + h * 0.96, z, h * 0.9, 0.06, h * 0.9, dark, 10);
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
            y +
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

function terrace(m: Pavilion, width: number) {
  const d = m.detail;
  for (const { x, z } of terraceBeds(width)) {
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
  const pole = width / 2 - 2.47,
    z = 1.29 - width / 2;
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

function bedroom(m: Pavilion, x: number, z: number, y: number) {
  const d = m.detail;
  m.solid(x, y + 0.36, z, 2.24, 0.72, 2.15);
  d.box(x + 0.4, y + 0.043, z, 3.19, 0.035, 3.27, "#cb9967");
  d.box(x + 0.4, y + 0.063, z, 3.02, 0.013, 3.1, "#f7dec1");
  d.box(x, y + 0.29, z, 2.23, 0.38, 2.17, oak, 0.05);
  d.box(x, y + 0.57, z, 2.19, 0.26, 2.08, linen, 0.09);
  d.box(x + 0.3, y + 0.698, z, 1.62, 0.13, 2.16, "#fffbef", 0.06);
  d.box(x + 0.59, y + 0.774, z, 0.45, 0.035, 2.17, jade, 0.015);
  for (const t of sides) {
    d.box(x + 0.59 + 0.163 * t, y + 0.795, z, 0.018, 0.007, 2.07, brass);
    d.box(x + 1.83, y + 0.074, z + 1.4 * t, 0.39, 0.009, 0.056, teak);
  }
  d.box(x - 1.12, y + 0.87, z, 0.13, 1.13, 2.12, teak, 0.06);
  for (let i = 0; i < 3; i++)
    d.box(x - 1.04, y + 1.16, z + (i - 1) * 0.67, 0.09, 0.48, 0.6, woven, 0.035);
  for (const s of sides) {
    d.pillow(x - 0.76, y + 0.79, z + 0.48 * s, 0.45, 0.22, 0.79, linen, [0, -s * 0.045, -0.18]);
    d.pillow(x - 0.54, y + 0.87, z + 0.49 * s, 0.23, 0.31, 0.56, coral, [0, 0, -0.41]);
    const side = z + 1.43 * s;
    m.solid(x - 0.82, y + 0.3, side, 0.55, 0.6, 0.52);
    d.box(x - 0.535, y + 0.43, side, 0.03, 0.22, 0.48, teak);
    d.box(x - 0.501, y + 0.43, side, 0.05, 0.04, 0.17, brass);
    d.box(x - 0.82, y + 0.32, side, 0.56, 0.55, 0.53, oak, 0.035);
    d.disc(x - 0.82, y + 0.67, side, 0.22, 0.12, 0.22, teak, 8);
    d.disc(x - 0.82, y + 0.81, side, 0.05, 0.23, 0.05, brass, 6);
    m.bulbs.disc(x - 0.82, y + 1.04, side, 0.37, 0.33, 0.37, linen, 10);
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

// The arched door can be offset so it lines up with the jetty beside the pool.
function arch(m: Pavilion, center: number, z: number, r: number, top: number) {
  const spring = 2.12,
    rise = Math.min(r * 0.73, top - spring - 0.19);
  const arc: [number, number][] = Array.from({ length: 21 }, (_, i) => {
    const a = (PI * i) / 20;
    return [center + r * cos(a), spring + rise * sin(a)];
  });
  m.panel([...arc, [center - r, top], [center + r, top]], z, 0.16, lime);
  m.tube(
    arc.map(([x, y]) => [x, y, z]),
    0.29,
    teak,
    8,
  );
  m.solid(center, (spring + rise + top) / 2, z, 2 * r, top - spring - rise, 0.18);
  for (const s of sides) {
    const x = center + s * r;
    m.box(x, spring / 2, z, 0.24, spring, 0.28, teak);
    m.box(x, spring, z, 0.32, 0.14, 0.33, woven);
    m.box(x, 0.18, z, 0.33, 0.36, 0.34, dark);
  }
}

function entry(m: Pavilion, half: number, front: number, eave: number, center = 0, r = 1.24) {
  arch(m, center, front, r, eave);
  for (const s of sides) {
    const w = half - r,
      x = center + s * (r + w / 2);
    m.box(x, eave / 2, front, w, eave, 0.16, lime);
    m.solid(x, eave / 2, front, w, eave, 0.18);
    m.box(x, 0.19, front, w, 0.36, 0.21, teak);
    for (let i = -3; i <= 3; i++)
      m.box(x + i * 0.13, eave / 2, front + 0.13, 0.061, eave, 0.09, oak);
    m.box(x, 1.92, front + 0.25, 0.36, 0.61, 0.24, dark);
    m.bulbs.box(x, 1.92, front + 0.39, 0.25, 0.46, 0.075, linen);
    m.plant(center + s * (half - 0.53), front + 0.54, 1.16);
  }
}

function soakingTub(m: Pavilion, x: number, z: number) {
  const d = m.detail;
  // Oval soaking tub and a teak bath tray in the private corner by the vanity.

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
  for (const offset of [-0.13, 0, 0.13]) d.box(x, 0.74, z + 0.42 + offset, 1.32, 0.048, 0.105, oak);
  d.disc(x, 0.84, z + 0.43, 0.18, 0.16, 0.18, linen, 10);
  d.disc(x, 0.93, z + 0.43, 0.14, 0.03, 0.14, brass, 10);
}

function vents(
  m: Pavilion,
  front: number,
  back: number,
  half: number,
  eave: number,
  rise: number,
  width: number,
) {
  // Slatted gable vents admit light into the roof space.
  for (const z of [front, back]) {
    m.box(0, eave, z, half * 2, 0.19, 0.31, dark);
    for (let i = 1; i <= 13; i++) {
      const t = (i - 0.5) / 13;
      m.box(0, eave + t * rise, z, (1 - t) * width, rise / 17, 0.093, i % 2 ? oak : woven);
    }
    m.box(0, eave + rise / 2, z, 0.14, rise, 0.18, teak);
  }
}

// Large panes on the seaward walls. One uninterrupted hull for collisions, with
// openings in the opaque geometry so both floors actually overlook the sea.
function suiteWindows(
  m: Pavilion,
  x: number,
  z: number,
  span: number,
  sideWall: boolean,
  eave: number,
) {
  const slab = (offset: number, y: number, w: number, h: number, t: number, c: string) => {
    if (sideWall) m.box(x, y, z + offset, t, h, w, c);
    else m.box(x + offset, y, z, w, h, t, c);
  };
  m.solid(x, eave / 2, z, sideWall ? 0.14 : span, eave, sideWall ? span : 0.14);
  const bays = Math.ceil(span / 5.2),
    step = span / bays;
  for (let i = 0; i <= bays; i++) {
    const offset = -span / 2 + i * step;
    slab(offset, eave / 2, 0.24, eave, 0.28, teak);
    if (i === bays) continue;
    for (const y of [0, SUITE.upperY]) {
      const mid = offset + step / 2,
        glazed = sideWall ? i === 0 || (y !== 0 && (x < 0 || i === 1)) : y === 0 || z > 0 || x > 0;
      if (!glazed) {
        slab(mid, y + 2.1, step - 0.22, 4.2, 0.16, linen);
        slab(mid, y + 0.18, step - 0.2, 0.32, 0.22, oak);
        continue;
      }
      slab(mid, y + 0.27, step - 0.2, 0.54, 0.18, lime);
      slab(mid, y + 0.56, step - 0.2, 0.09, 0.34, teak);
      slab(mid, y + 3.84, step - 0.21, 0.72, 0.16, linen);
      slab(mid, y + 3.48, step - 0.2, 0.14, 0.23, teak);
      slab(mid, y + 2.02, 0.054, 2.9, 0.1, brass);
      m.glass.surface(
        1,
        1,
        (u, v) => {
          const along = offset + step * u;
          return [sideWall ? x : x + along, y + 0.6 + v * 2.83, sideWall ? z + along : z];
        },
        "#79dbe5",
      );
    }
  }
  slab(0, SUITE.upperY, span, 0.33, 0.36, dark);
}

const wing = -4.65;

function suiteFront(m: Pavilion, half: number, front: number, eave: number) {
  const x = SUITE.entryX,
    radius = 1.57,
    side = half - x,
    jamb = x - side;
  entry(m, side, front, 4.08, x, radius);
  suiteWindows(m, (wing - half) / 2, front, half + wing, false, eave);
  // Timber-framed two-storey opening over the water, next to the covered entrance.
  m.column(jamb, front, eave, 0.35);
  m.box((wing + jamb) / 2, eave - 0.36, front, jamb - wing, 0.74, 0.28, teak);
  m.box((wing + jamb) / 2, eave - 0.76, front, jamb - wing, 0.09, 0.34, brass);
  m.box(x, 6.23, front, 2 * side, 4.3, 0.17, lime);
  m.solid(x, 6.23, front, 2 * side, 4.3, 0.17);
  for (const s of sides) {
    m.box(x + s * (side - 0.25), 6.2, front + 0.12, 0.3, 4.4, 0.24, dark);
    m.box(x + s * 2.04, 2.04, front + 1.98, 0.18, 4.08, 0.18, dark);
    m.solid(x + s * 2.04, 2.04, front + 1.98, 0.18, 4.08, 0.18);
    m.bulbs.box(x + s * 2.04, 0.42, front + 2.09, 0.17, 0.42, 0.09, linen);
    m.box(x + s * 2.04, 0.66, front + 2.05, 0.25, 0.06, 0.28, brass);
  }
  m.box(x, 4.08, front + 0.04, side * 2, 0.21, 0.4, teak);
  m.box(x, 4.1, front + 1.1, 4.68, 0.23, 2.29, dark);
  for (let i = -8; i <= 8; i++)
    m.detail.box(x + i * 0.25, 3.95, front + 1.11, 0.105, 0.14, 2.24, oak);
  m.bulbs.box(x, 4.1, front + 2.25, 4.57, 0.055, 0.019, linen);
  // Sunburst and waves carved above the portico.
  m.oval(x, 6.25, front + 0.15, 0.56, 0.55, 0.15, brass);
  for (let i = 0; i < 17; i++) {
    const a = (PI * i) / 16;
    const radius = i % 2 ? 1.03 : 1.49;
    m.rod(
      [x + 0.41 * cos(a), 6.25 + 0.41 * sin(a), front + 0.14],
      [x + radius * cos(a), 6.25 + radius * sin(a), front + 0.14],
      0.095,
      oak,
      6,
    );
  }
  for (let j = 0; j < 3; j++)
    m.tube(
      Array.from({ length: 24 }, (_, i) => [
        x + (i - 11.5) * (0.17 - j * 0.03),
        6.01 - 0.21 * j + 0.08 * sin((PI * i) / 6),
        front + 0.14,
      ]),
      0.095,
      j === 1 ? brass : jade,
    );
  m.detail.box(x, 0.04, front - 0.98, 2.21, 0.02, 1.32, teak);
  m.detail.box(x, 0.054, front - 0.98, 2.07, 0.012, 1.18, woven);
  m.detail.box(x, 0.064, front - 0.98, 0.69, 0.011, 0.69, linen, 0, [0, PI / 4, 0]);
}

function suiteFloor(m: Pavilion, half: number, front: number, back: number) {
  const { x, width, start } = SUITE_POOL;
  const tile = (left: number, right: number, from: number, to: number) =>
    m.box((left + right) / 2, 0.01, (from + to) / 2, right - left, 0.038, to - from, "#f8e8d2");
  tile(-half, half, back, start);
  tile(-half, x - width / 2, start, front);
  tile(x + width / 2, half, start, front);
  for (const s of sides) m.box(s * half, 0.12, (front + back) / 2, 0.33, 0.19, front - back, dark);
}

function upperDeck(m: Pavilion, half: number, back: number, front: number) {
  const y = SUITE.upperY,
    landingZ = 0.5;
  const stairs = { y, frontZ: landingZ, stairsX: 4.6, stairsWidth: 2.64, bottomZ: 7.2 };
  const loft = loftLayout(half * 2, -2 * back, stairs);
  m.ramp = loft.ramp;
  m.landing = loft.colliders[0]!;
  // The wider return above the guest room needs a continuous opening in the
  // gallery railing. Keep the original stair stringers and their physics.
  for (const wall of loft.colliders.slice(1)) if (wall.rotation) m.blocks.push(wall);
  for (const p of loft.stairs) m.box(...p.p, ...p.s, p.color, 0, [p.rx ?? 0, p.ry ?? 0, p.rz ?? 0]);
  const centerZ = (front + landingZ) / 2;
  m.solid((wing - half) / 2, y - 0.155, centerZ, half + wing, 0.31, front - landingZ);
  for (const [x, z, w, d] of [
    [0, (back + landingZ) / 2, half * 2, landingZ - back],
    [(wing - half) / 2, centerZ, half + wing, front - landingZ],
  ] as const) {
    m.box(x, y - 0.17, z, w, 0.28, d, linen);
    m.box(x, y - 0.025, z, w, 0.05, d, "#f7e6cb");
    const rows = Math.ceil(d / 0.52);
    for (let i = 0; i < rows; i++)
      m.detail.box(
        x,
        y + 0.005,
        z - d / 2 + (d * (i + 0.5)) / rows,
        w,
        0.01,
        d / rows - 0.007,
        i % 2 ? "#f7e7d0" : "#f5e4c9",
      );
  }
  function rail(x: number, z: number, span: number, side = false) {
    const w = side ? 0.12 : span,
      d = side ? span : 0.12;
    // The lower side rail clears a walking jump into the pool.
    const h = side ? 0.78 : 1.04;
    m.solid(x, y + h / 2, z, w, h, d);
    m.box(x, y - 0.12, z, side ? 0.23 : w, 0.29, side ? d : 0.23, teak);
    m.box(x, y + h - 0.035, z, w, 0.095, d, oak);
    m.box(x, y + 0.07, z, w, 0.08, d, brass);
    const count = Math.ceil(span / 1.9);
    for (let j = 0; j <= count; j++) {
      const a = (j / count - 0.5) * span;
      m.box(side ? x : x + a, y + h / 2, side ? z + a : z, 0.073, h - 0.065, 0.073, teak);
    }
    m.glass.surface(
      1,
      1,
      (u, v) => [
        side ? x : x + (u - 0.5) * span,
        y + 0.085 + (h - 0.13) * v,
        side ? z + (u - 0.5) * span : z,
      ],
      "#a1ebee",
    );
  }
  const l = stairs.stairsX - stairs.stairsWidth / 2,
    r = l + stairs.stairsWidth;
  rail((wing + l) / 2, landingZ, l - wing);
  rail((half + r) / 2, landingZ, half - r);
  rail(wing, centerZ, front - landingZ, true);
}

function suite(m: Pavilion) {
  const width = SUITE.span,
    half = width / 2 - 0.69;
  const front = width / 2 - 0.91,
    back = 2.68 - width / 2,
    eave = 8.4,
    rise = 4.87;
  suiteFloor(m, half, front, back);
  gable(m, width / 2, eave, rise, back - 0.51, width / 2);
  vents(m, front, back, half, eave, rise, width);
  suiteFront(m, half, front, eave);
  for (const s of sides) {
    suiteWindows(m, s * half, (back + front) / 2, front - back, true, eave);
    const start = 2.52;
    suiteWindows(m, (s * (half + start)) / 2, back, half - start, false, eave);
  }
  arch(m, 0, back, 2.52, 4);
  // Upper picture window above the open passage to the sunset terrace.
  m.box(0, 4.13, back, 5.04, 0.32, 0.3, teak);
  m.box(0, 7.99, back, 5.04, 0.82, 0.19, lime);
  m.box(0, 7.58, back, 5.04, 0.16, 0.22, teak);
  m.box(0, 4.74, back, 5.04, 0.95, 0.19, lime);
  m.box(0, 5.22, back, 5.04, 0.095, 0.32, oak);
  m.solid(0, 6.19, back, 5.04, 4.42, 0.17);
  m.glass.surface(1, 1, (u, v) => [(u - 0.5) * 5.04, 5.25 + 2.27 * v, back], "#79dbe5");
  upperDeck(m, half, back, front);
  terrace(m, width);
  spa(m, half, back);
  downstairs(m, half, front);
  atrium(m);
  gallery(m, half, back);
}

// The open gallery overlooks the pool. The brass rings hang in the void,
// leaving a clear view through them from the landing and the bedroom.
function atrium(m: Pavilion) {
  const { x, width, start } = SUITE_POOL,
    z = start + 1.53;
  m.box(0, 8.49, z, SUITE.span - 0.86, 0.17, 0.16, dark);
  for (const [r, y] of [
    [2.12, 7.55],
    [1.51, 6.68],
  ] as const) {
    const ring = (height: number): Point[] =>
      Array.from({ length: 40 }, (_, i) => {
        const angle = (i * PI) / 20;
        return [x + r * cos(angle), height, z + r * sin(angle)];
      });
    m.tube(ring(y), 0.142, brass, 8, true);
    m.bulbs.tube(ring(y - 0.06), 0.064, linen, 5, true);
    for (const a of [0, (2 * PI) / 3, (4 * PI) / 3])
      m.rod([x + r * cos(a), y, z + r * sin(a)], [x, 8.49, z], 0.023, oak, 4);
  }
  for (const p of [start + 2.24, 9.52]) {
    const w = width + 0.33;
    m.box(x, 3.15, p, w + 0.13, 0.13, 0.14, oak);
    m.bulbs.box(x, 3.07, p, w, 0.044, 0.067, linen);
    for (const s of sides) {
      const edge = x + (s * w) / 2;
      m.box(edge, 1.56, p, 0.13, 3.12, 0.14, oak);
      m.bulbs.box(edge - s * 0.07, 1.53, p, 0.05, 3.07, 0.067, linen);
      m.solid(edge, 1.56, p, 0.13, 3.12, 0.14);
    }
  }
  // A low crescent of linen cushions wraps the landward end of the pool.
  const d = m.detail,
    hearth = HEARTH_Z;
  for (const { x: px, z: pz, yaw } of POOL_CUSHIONS) {
    const rot: Point = [0, yaw, 0];
    m.solid(px, 0.41, pz, 0.72, 0.82, 0.74, rot);
    d.box(px, 0.19, pz, 0.75, 0.34, 0.71, "#e5c9ab", 0.063, rot);
    d.box(px, 0.43, pz, 0.74, 0.24, 0.78, linen, 0.067, rot);
    d.box(px - 0.32 * sin(yaw), 0.69, pz - 0.32 * cos(yaw), 0.87, 0.62, 0.26, linen, 0.08, rot);
  }
  m.solid(x, -0.27, hearth, 1.22, 1.7, 1.22);
  d.disc(x, -0.36, hearth, 1.17, 1.64, 1.17, lime, 16);
  m.bulbs.disc(x, 0.49, hearth, 1.29, 0.09, 1.29, linen, 16);
  d.disc(x, 0.57, hearth, 1.38, 0.105, 1.38, linen, 16);
  d.disc(x, 0.651, hearth, 1.18, 0.075, 1.18, "#34313a", 16);
  for (let i = 0; i < 7; i++) {
    const a = (i * 2 * PI) / 7;
    d.rod(
      [x + 0.42 * cos(a), 0.7, hearth + 0.42 * sin(a)],
      [x + 0.12 * cos(a), 0.96, hearth + 0.12 * sin(a)],
      0.099,
      dark,
      6,
    );
    // Glowing coals between the logs and charcoal chips around the rim.
    const gap = a + PI / 7;
    d.oval(
      x + 0.23 * cos(gap),
      0.716,
      hearth + 0.23 * sin(gap),
      0.195,
      0.104,
      0.134,
      "#a52c19",
      [0, -gap, 0],
      5,
    );
    const radius = 0.37 + 0.044 * sin(3 * a);
    d.oval(
      x + radius * cos(gap),
      0.706,
      hearth + radius * sin(gap),
      0.145,
      0.072,
      0.175,
      "#292332",
      [0, a, 0],
      5,
    );
  }
}

function floorLamp(m: Pavilion, x: number, z: number, y = 0) {
  m.solid(x, y + 0.89, z, 0.28, 1.78, 0.28);
  const d = m.detail;
  d.disc(x, y + 0.07, z, 0.39, 0.094, 0.39, brass, 12);
  d.disc(x, y + 0.85, z, 0.04, 1.6, 0.04, oak, 6);
  m.bulbs.disc(x, y + 1.77, z, 0.48, 0.42, 0.48, linen, 12);
  for (const h of [1.56, 1.98]) d.disc(x, y + h, z, 0.49, 0.027, 0.49, brass, 12);
}

function gallery(m: Pavilion, half: number, back: number) {
  const y = SUITE.upperY,
    d = m.detail;
  // Reading nook by the balustrade.
  for (const { x, z, s, angle } of READING_CHAIRS) {
    m.solid(x, y + 0.45, z, 1.04, 0.9, 0.95);
    d.disc(x, y + 0.18, z, 0.85, 0.26, 0.85, oak, 16);
    d.disc(x, y + 0.37, z, 1.04, 0.24, 1.04, linen, 18);
    d.pillow(x, y + 0.5, z, 0.94, 0.19, 0.87, linen);
    for (let i = -3; i <= 3; i++) {
      const a = 0.49 * i + angle,
        h = 0.72 - 0.085 * Math.abs(i);
      d.box(x + 0.5 * sin(a), y + 0.33 + h / 2, z + 0.5 * cos(a), 0.31, h, 0.17, linen, 0.058, [
        0,
        a,
        0,
      ]);
    }
    d.pillow(x + 0.13 * s, y + 0.73, z + 0.21, 0.46, 0.41, 0.18, "#eeb675", [0.23, angle, 0]);
  }
  const x = SUITE_POOL.x;
  m.solid(x, y + 0.3, -0.61, 0.77, 0.6, 0.77);
  d.disc(x, y + 0.31, -0.61, 0.57, 0.57, 0.57, oak, 16);
  d.disc(x, y + 0.61, -0.61, 0.86, 0.065, 0.86, linen);
  d.oval(x, y + 0.74, -0.61, 0.21, 0.22, 0.21, jade);
  for (let i = -1; i <= 1; i++) {
    d.rod([x, y + 0.8, -0.61], [x + i * 0.12, y + 1 - 0.055 * i * i, -0.61], 0.016, "#50734f", 4);
    d.oval(
      x + i * 0.12,
      y + 1 - 0.055 * i * i,
      -0.61,
      0.13,
      0.11,
      0.13,
      i ? coral : brass,
      undefined,
      6,
    );
  }
  floorLamp(m, -3.65, -0.29, y);
  m.plant(2.54, -0.33, 1.39, y);
  m.plant(7.16, -0.43, 1.58, y);
  // Low dressing table and a tall brass-framed mirror on the sea-facing wall.
  const dz = back + 0.57;
  m.solid(-4.21, y + 0.44, dz, 2.53, 0.88, 0.74);
  for (const s of sides) {
    for (const t of sides)
      d.box(-4.21 + s * 1.12, y + 0.44, dz + t * 0.26, 0.057, 0.83, 0.057, brass);
    d.box(-4.21 + s * 0.66, y + 0.685, dz, 1.13, 0.29, 0.64, night, 0.034);
    d.box(-4.21 + s * 0.66, y + 0.69, dz + 0.34, 0.42, 0.035, 0.056, brass);
  }
  d.box(-4.21, y + 0.86, dz, 2.53, 0.09, 0.74, brass, 0.035);
  d.box(-4.21, y + 0.912, dz, 2.45, 0.038, 0.7, night);
  d.oval(-4.21, y + 1.56, dz - 0.27, 1.26, 1.43, 0.1, brass);
  d.oval(-4.21, y + 1.56, dz - 0.234, 1.16, 1.32, 0.095, "#c5dfdf");
  for (let i = 0; i < 3; i++) {
    const h = 0.27 - i * 0.05;
    d.disc(-3.48 + 0.16 * i, y + 0.93 + h / 2, dz, 0.12, h, 0.12, [jade, linen, coral][i]!, 8);
    d.disc(-3.48 + 0.16 * i, y + 0.96 + h, dz, 0.08, 0.057, 0.08, brass, 8);
  }
  d.box(-7.58, y + 1.13, dz, 0.9, 2.22, 0.11, brass, 0.05, [-0.1, 0, 0]);
  d.box(-7.58, y + 1.13, dz + 0.055, 0.79, 2.1, 0.028, "#bdd9df", 0, [-0.1, 0, 0]);
  m.solid(-7.58, y + 1.13, dz, 0.9, 2.22, 0.28);
  for (let i = 0; i < 5; i++) d.box(-6.58 + 0.21 * i, y + 2.11, back + 0.14, 0.074, 4.2, 0.11, oak);
  m.plant(-8.93, dz + 0.27, 1.25, y);
  m.plant(-2.32, dz + 0.11, 1.24, y);
  // A bench clear of both wake-up points at the foot of the bed.
  const { x: bx, z: bz } = SUITE_BENCH;
  m.solid(bx, y + 0.25, bz, 0.52, 0.5, 1.67);
  for (const s of sides)
    for (const t of sides) d.box(bx + s * 0.18, y + 0.14, bz + t * 0.72, 0.076, 0.26, 0.076, dark);
  d.box(bx, y + 0.34, bz, 0.52, 0.24, 1.67, teak, 0.042);
  d.box(bx, y + 0.49, bz, 0.54, 0.14, 1.7, "#cc8654", 0.054);
  // The front wing overlooks the jetty.
  sofa(m, ...SUITE_SOFAS.gallery);
  table(m, -7.36, 6.33, y);
  floorLamp(m, -9.13, 7.43, y);
  m.plant(-5.43, 8.79, 1.19, y);
  m.plant(-8.96, 0.29, 1.49, y);
  m.plant(-9, -5.35, 1.18, y);
  for (const p of [-4.99, -0.24, 5.15, 8.63]) {
    for (let j = 0; j < 6; j++)
      d.box(
        -half + 0.25 + 0.076 * (j % 2),
        y + 1.93,
        p + (j - 2.5) * 0.15,
        0.17,
        3.79,
        0.174,
        j % 2 ? linen : "#ead1ab",
      );
    d.box(-half + 0.3, y + 3.78, p, 0.37, 0.13, 1.08, oak);
  }
}

// The spa opens onto the rear terrace via a short passage under the gallery.
function spa(m: Pavilion, half: number, back: number) {
  const d = m.detail;
  const portal = 0.39;
  arch(m, 0, portal, 2.57, 3.89);
  // Leave space for the stair support to the right of the arch.
  for (const s of sides) {
    const extent = s < 0 ? half : 3.28,
      span = extent - 2.57,
      x = s * (2.57 + span / 2);
    m.box(x, 1.94, portal, span, 3.88, 0.16, lime);
    m.solid(x, 1.94, portal, span, 3.88, 0.16);
    m.box(x, 0.13, portal, span, 0.24, 0.22, teak);
    m.box(2.58 * s, 3.05, portal, 0.26, 1.69, 0.3, dark);
    m.plant(s * 3.06, back + 0.92, 1.48);
  }
  // Flush chevron tiles. Each face stops at the grout instead of overlapping its neighbour.
  d.box(6.95, 0.039, -5.41, 5.2, 0.016, 3.74, "#d8c2a3");
  for (let row = 0; row < 13; row++)
    for (let col = 0; col < 12; col++) {
      const x = 4.43 + 0.42 * col,
        z = -7.21 + row * 0.25;
      d.surface(
        1,
        1,
        (u, v) => [x + u * 0.412, 0.051, z + (col % 2 ? 1 - u : u) * 0.35 + 0.239 * v],
        (col + row) % 2 ? linen : "#e6d7c1",
      );
    }
  for (const { x, z } of SPA_BEDS) {
    m.solid(x, 0.26, z, 0.94, 0.52, 2.13);
    d.box(x, 0.32, z, 0.95, 0.085, 2.13, dark, 0.032);
    d.box(x, 0.43, z + 0.3, 0.92, 0.18, 1.51, linen, 0.055);
    d.box(x, 0.59, z - 0.72, 0.92, 0.18, 0.73, linen, 0.055, [0.48, 0, 0]);
    for (const a of sides)
      for (const b of sides) d.box(x + a * 0.4, 0.17, z + b * 0.96, 0.074, 0.3, 0.074, dark);
    d.rod([x - 0.31, 0.625, z + 0.89], [x + 0.31, 0.625, z + 0.89], 0.22, "#fcfcf7", 12);
    d.rod([x - 0.26, 0.625, z + 0.89], [x - 0.2, 0.625, z + 0.89], 0.227, brass, 12);
  }
  m.plant(9.02, -3.7, 1.11);
  m.pendant(5.6, 3.88, -4.2, 0.78);
  m.pendant(8.33, 3.88, -5.65, 0.73);
  m.pendant(0, 3.88, -3.5, 0.66);
  washroom(m, half - 0.69, -2.02);
  soakingTub(m, 8.42, -5.71);
  // Lounge across the passage with its own view out over the water.
  sofa(m, ...SUITE_SOFAS.spa);
  table(m, -6.63, -4.82);
  m.pendant(-6.63, 3.89, -4.82, 0.87);
  m.plant(-9, -1.13, 1.31);
  floorLamp(m, -8.97, -6.29);
}

function downstairs(m: Pavilion, half: number, front: number) {
  const d = m.detail;
  // A privacy screen between the guest bed and the pool, open at both ends.
  m.solid(wing, 1.95, 5.08, 0.15, 3.91, 3.7);
  m.box(wing, 0.37, 5.08, 0.19, 0.74, 3.76, lime);
  m.box(wing, 0.76, 5.08, 0.24, 0.11, 3.79, oak);
  for (let i = -8; i <= 8; i++)
    m.box(wing, 2.32, 5.08 + i * 0.22, 0.157, 3.1, 0.092, i % 2 ? oak : teak);
  for (const z of [0.55, 3.16, 7.02]) m.column(wing, z, 3.92, 0.18);
  for (const x of [-8.2, -6.44]) botanical(d, x, 1.91, 0.53);
  m.plant(-8.97, 7.14, 1.42);
  m.plant(-5.3, 8.67, 1.31);
  m.pendant(-6.36, 3.89, 4.51, 0.51);
  // Three seascapes along the stairs, with alternating bands of shallows.
  for (let i = 0; i < 3; i++) {
    const z = 2.98 + (i - 1) * 1.13,
      y = 5.67 - i * 0.36;
    const face = half - 0.19;
    d.box(face, y, z, 0.09, 2.04, 1.084, oak);
    d.box(face - 0.05, y, z, 0.032, 1.94, 0.984, "#91e6df");
    d.oval(face - 0.085, y + 0.51, z - 0.15, 0.024, 0.42, 0.42, "#fff3b8");
    for (let j = 0; j < 4; j++) {
      const h = y - 0.02 - j * 0.205;
      d.surface(
        10,
        1,
        (u, v) => [
          face - 0.086 - 0.004 * j,
          h + 0.085 * sin(5 * u + 2 * i + j) - 0.31 * v,
          z + 0.982 * (u - 0.5),
        ],
        ["#5fcfbb", "#359eaf", "#167d94", "#225476"][j]!,
      );
    }
  }
  for (const i of [-1, 0, 1]) botanical(d, SUITE.entryX + i * 1.52, 5.97, front - 0.19);
  // Low lights mark the two ends of the entrance wall.
  for (const z of [3.92, 7.08]) {
    d.box(half - 0.12, 1.89, z, 0.18, 1.52, 0.14, teak);
    m.bulbs.box(half - 0.22, 1.89, z, 0.05, 1.39, 0.096, linen);
  }
  m.plant(8.86, 8.71, 1.54);
  m.plant(6.76, 6.65, 1.13);
  floorLamp(m, 9.01, 3.42);
  sofa(m, ...SUITE_SOFAS.entry);
}

function villa(m: Pavilion) {
  const width = 9,
    depth = 9,
    half = width / 2 - 0.69;
  const front = depth / 2 - 0.91,
    back = 2.68 - depth / 2,
    eave = 3.34,
    rise = 3.94;
  const ridge = eave + rise;
  m.floor(width, depth);
  gable(m, width / 2, eave, rise, back - 0.42, depth / 2);
  entry(m, half, front, eave);
  for (const s of sides) {
    const x = s * half,
      length = front - back,
      z = (front + back) / 2;
    m.solid(x, eave / 2, z, 0.17, eave, length);
    m.box(x, eave / 2, z, 0.15, eave, length, lime);
    for (const h of [0.18, eave * 0.52, eave - 0.09]) m.box(x, h, z, 0.23, 0.15, length, teak);
    for (let j = 0; j < 4; j++) m.box(x, eave / 2, back + (j * length) / 3, 0.25, eave, 0.21, dark);
    m.box(x + s * 0.13, 1.52, z, 0.07, 1.61, 1.81, dark);
    for (let i = 0; i < 9; i++)
      m.detail.box(x + s * 0.18, 0.88 + i * 0.16, z, 0.07, 0.12, 1.66, oak, 0, [0, 0, 0.24 * s]);
    m.box(x + s * 0.21, 0.74, z, 0.35, 0.095, 1.96, teak);
    const screen = half * 0.46,
      sx = s * (half - screen / 2);
    m.solid(sx, eave / 2, back, screen, eave, 0.14);
    m.box(sx, eave / 2, back, screen, eave, 0.14, lime);
    m.box(s * (half - screen), eave / 2, back, 0.13, eave, 0.23, dark);
    m.box(sx, 0.18, back, screen, 0.36, 0.21, teak);
    if (s === 1) botanical(m.detail, sx, 1.84, back + 0.13);
  }
  vents(m, front, back, half, eave, rise, width);
  m.pendant(0, ridge - 0.04, 1.41, ridge - 3.56);

  washroom(m, half - 0.69, front - 1.48);
  terrace(m, width);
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
  else {
    if (kind === "deluxe") suite(m);
    else villa(m);
    for (const { x, y, z } of resortBeds(kind === "deluxe")) bedroom(m, x, z, y);
  }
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
