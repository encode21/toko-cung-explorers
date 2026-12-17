import * as T from "three";
import type { MikaFootwear } from "./companion-appearance.ts";

type Style = Exclude<MikaFootwear, "none">;
type Point = [number, number, number];
const smooth = T.MathUtils.smoothstep;

// Dimensions in mm in the level foot frame, with +Z pointing to the toes.
// Use the same last for the stocking, the insole and the outside of the shoe.
function shoeProfile(style: Style) {
  const sole = style === "sneakers" ? 22 : style === "sandals" ? 13 : 8;
  const heel = style === "heels" ? 66 : 0;
  const rise = (z: number) => heel * (1 - smooth(z, 28, 143));
  return { sole, heel, rise };
}

// Loft closed sections along the foot. Both shoes and their trim share a
// single vertex-coloured mesh, including the underside visible at the bar.
function pair(style: Style, frames: T.Matrix4[]) {
  const { sole, rise } = shoeProfile(style);
  const vertices: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  const p = new T.Vector3();
  function loft(color: string, rings: Point[][]) {
    const tint = new T.Color(color);
    const n = rings[0]!.length;
    for (const frame of frames) {
      const start = vertices.length / 3;
      for (const [row, ring] of rings.entries()) {
        for (const [i, point] of ring.entries()) {
          const a = start + row * n + i,
            b = start + row * n + ((i + 1) % n);
          p.set(...point)
            .multiplyScalar(0.001)
            .applyMatrix4(frame);
          vertices.push(p.x, p.y, p.z);
          colors.push(tint.r, tint.g, tint.b);
          if (row) indices.push(a - n, b - n, a, b - n, b, a);
        }
      }
      const end = start + (rings.length - 1) * n;
      for (let i = 1; i < n - 1; i++)
        indices.push(start, start + i + 1, start + i, end, end + i, end + i + 1);
    }
  }

  const pumps = style === "heels";
  const trainers = style === "sneakers";
  const leather = pumps ? "#c51c42" : "#fff6e6";
  const wine = "#8c2249",
    gold = "#ffcc71";
  // Depth, half-width and height above the insole. The pumps taper past
  // the toes and dip at the instep, leaving the top of the stocking visible.
  const outline: Point[] = [
    [-11, 5, 33],
    [-8, 20, 55],
    [2, 32, 68],
    [20, 37, 72],
    [42, 38, 70],
    [65, 37, 79],
    [87, 36, 81],
    [107, 39, 70],
    [126, 42, 59],
    [144, 43, 52],
    [162, 42, 47],
    [180, 38, 43],
    [193, 30, 39],
    [202, 19, 30],
    [206, 5, 13],
  ];
  if (pumps) outline.splice(-3, 3, [195, 28, 37], [209, 15, 25], [216, 3, 8]);

  function layer(color: string, low: number, high: number, margin = 0) {
    loft(
      color,
      outline.map(([z, w]) => {
        const bottom = rise(z) + low,
          top = rise(z) + high,
          r = w + margin;
        return [
          [-r + 2, bottom, z],
          [r - 2, bottom, z],
          [r, bottom + 2, z],
          [r, top, z],
          [-r, top, z],
          [-r, bottom + 2, z],
        ];
      }),
    );
  }
  layer(pumps ? "#50162d" : trainers ? wine : "#6b382a", 0, 5, 1);
  layer(pumps ? gold : trainers ? "#fff8ef" : "#d5854c", 5, sole, 2);

  if (trainers || pumps) {
    loft(
      leather,
      outline.map(([z, w, h]) => {
        const y = rise(z) + sole;
        const height = pumps
          ? 13 + 42 * (1 - smooth(z, 3, 74)) + (h - 13) * smooth(z, 105, 142)
          : h;
        const r = w + (trainers ? 1 : 0);
        return [
          [-r, y, z],
          [r, y, z],
          [r, y + height * 0.52, z],
          [r * 0.83, y + height * 0.84, z],
          [r * 0.48, y + height * 0.97, z],
          [0, y + height, z],
          [-r * 0.48, y + height * 0.97, z],
          [-r * 0.83, y + height * 0.84, z],
          [-r, y + height * 0.52, z],
        ];
      }),
    );
  }

  // Horizontal oval sections, ordered around the vertical axis.
  const oval = (y: number, z: number, rx: number, rz: number): Point[] =>
    Array.from({ length: 16 }, (_, i) => {
      const a = (i * Math.PI) / 8;
      return [rx * Math.sin(a), y, z + rz * Math.cos(a)];
    });
  if (!trainers) {
    const ankle = pumps ? 156 : 93;
    const strap = pumps ? leather : "#e9a45f";
    const back = pumps ? 116 : 10;
    // Heel loop connects the strap to the shoe, even with legs dangling.
    loft(strap, [oval(back, pumps ? 1 : 9, 10, 6), oval(ankle, 1, 10, 5)]);
    loft(strap, [oval(ankle - 6, 51, 34, 55), oval(ankle + 6, 49, 33, 52)]);
    loft(gold, [oval(ankle - 5, 104, 8, 5), oval(ankle + 5, 104, 8, 5)]);
  }
  if (pumps) {
    loft(wine, [
      oval(0, 28, 6, 6),
      oval(23, 28, 6, 6),
      oval(50, 26, 11, 11),
      oval(63, 24, 21, 19),
      oval(68, 24, 26, 25),
    ]);
    loft(gold, [oval(2, 28, 6.5, 6.5), oval(9, 28, 6.5, 6.5)]);
  }
  if (trainers) {
    // Wrap the heel counter around both sides, tapering toward the laces.
    loft(
      wine,
      outline.slice(1, 8).map(([z, w, upper]) => {
        const r = w + 2;
        const y = Math.min(75 - 0.42 * z, sole + upper * 0.82);
        const h = 15 * (1 - smooth(z, 36, 110));
        return [
          [-r, y - h, z],
          [r, y - h, z],
          [r, y, z],
          [-r, y, z],
        ];
      }),
    );
    loft(wine, [oval(78, 38, 37, 44), oval(96, 38, 36, 43)]);
    loft("#f9d2bf", [oval(96, 38, 36, 43), oval(100, 38, 35, 42)]);
  }

  // Wrap the laces or two crossing straps over the instep.
  function band(z: number, angle: number, height: number, width: number, color: string) {
    loft(
      color,
      Array.from({ length: 13 }, (_, i) => {
        const a = (i / 12 - 0.5) * Math.PI;
        const x = (trainers ? 27 : 38) * Math.sin(a);
        const d = z + x * angle;
        const y =
          sole +
          (trainers
            ? (0.74 + 0.26 * Math.cos(a)) * height
            : Math.pow(Math.cos(a), 0.76) * (height - 0.48 * (d - z)) - 2);
        const outerX = x + (trainers ? 0 : 3 * Math.sin(a));
        const outerY = y + (trainers ? 4 : 4 * Math.cos(a));
        const slope = trainers ? 0 : 6 * Math.cos(a);
        return [
          [x, y + slope, d - width],
          [outerX, outerY + slope, d - width],
          [outerX, outerY - slope, d + width],
          [x, y - slope, d + width],
        ];
      }),
    );
  }
  if (trainers) {
    for (let i = 0; i < 4; i++) band(85 + i * 13, 0, 83 - i * 7, 3.5, wine);
  } else if (!pumps) {
    band(130, 0.58, 54, 11, "#d78c45");
    band(130, -0.58, 59, 11, gold);
  }

  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const material = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: pumps ? 0.26 : 0.55,
    metalness: 0.08,
  });
  const shoes = new T.Mesh(geometry, material);
  shoes.name = "MikaFootwear";
  return shoes;
}

// The seated scan has no ankle bones. Align both soles after levelling the
// toes, then blend into the calves. Keep the skirt, hips and seat anchor fixed.
export function fitMikaFootwear(
  pos: T.BufferAttribute | T.InterleavedBufferAttribute,
  style: Style,
  floor: number,
  soles: number[],
) {
  const { sole, heel, rise } = shoeProfile(style);
  const hanging = floor <= 0;
  const pitch = hanging ? (heel ? 0.23 : 0.64) : 0;
  const pivot = new T.Vector3(0, 0.08 + (sole + heel) / 1000, 0.04);
  const feet = soles.map((base, side) => {
    // Centre of each stocking and heel edge measured in the levelled GLB.
    const x = side ? 0.164 : -0.145,
      z = side ? 0.327 : 0.347;
    const frame = new T.Matrix4().makeRotationX(pitch);
    const lift = floor - base + (sole + heel) / 1000;
    const origin = hanging
      ? new T.Vector3(x, base + 0.08, z + 0.04).sub(pivot.clone().applyMatrix4(frame))
      : new T.Vector3(x, floor, z + Math.max(0, lift) * 0.86);
    return { base, x, z, frame: frame.setPosition(origin) };
  });
  const point = new T.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y >= 0.43) continue;
    const x = pos.getX(i),
      z = pos.getZ(i);
    const foot = feet[x < 0 ? 0 : 1]!;
    const dy = y - foot.base;
    const toe = 1 - smooth(dy, 0.048, 0.092);
    const depth = (z - foot.z) * 1000;
    // Allow room for the rounded toe box and unroll the curled stocking
    // against the footbed. The heel rises independently of the forefoot.
    const d = depth + toe * (style === "sandals" ? 6 - 0.04 * depth : 8 - 0.11 * depth);
    const curl = 20 * (1 - smooth(d, 64, 115)) + 27 * smooth(d, 145, 180) + 9 * smooth(d, 177, 191);
    const height = sole + T.MathUtils.lerp(heel, rise(d), toe);
    point
      .set(
        (x - foot.x) * (1 - 0.12 * toe),
        Math.max(-0.002, dy - (toe * curl) / 1000) + height / 1000,
        d / 1000,
      )
      .applyMatrix4(foot.frame);
    const weight = 1 - smooth(y, 0.14, hanging ? 0.215 : 0.43);
    pos.setXYZ(
      i,
      x + (point.x - x) * weight,
      y + (point.y - y) * weight,
      z + (point.z - z) * weight,
    );
  }
  return pair(
    style,
    feet.map((foot) => foot.frame),
  );
}
