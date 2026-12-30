import { lots } from "./estate";
import * as T from "three";
import { type OutdoorPart } from "../world/OutdoorBatch";
import { powerLine } from "../bromo/MalangRoadside";
import type { Post } from "../bromo/guardrail";
import {
  type Point,
  type Segment,
  paths,
  nearest,
  biome,
  nearJunction,
  plaza,
  atStop,
  pointAt,
  halfRoad,
} from "./model";

function edge(s: Segment, end: number, d: number): Point {
  const i = s.i + end,
    line = paths[s.route],
    p = line[i]!;
  const a = line[i - 1] ?? p,
    b = line[i + 1] ?? p;
  const k = d / Math.hypot(b[0] - a[0], b[2] - a[2]);
  return [p[0] + (b[2] - a[2]) * k, p[1], p[2] - (b[0] - a[0]) * k];
}

function shoulder(p: Point, d: number, s: Segment): Point {
  const [x, y, z] = p;
  const n = nearest(x, z);
  const village = biome(s) === "town" || biome(s) === "village";
  if (plaza(x, z) || atStop(x, z) || nearJunction(x, z, 22) || (n && n.distance < Math.abs(d) - 1))
    return [x, (n?.y ?? y) - 0.09, z];
  const wave = Math.sin(x * 0.045) + Math.cos(z * 0.07);
  const rise = Math.max(0, Math.abs(d) - 8.8);
  const water = d > 0 && biome(s) === "coast";
  const slope = water ? -0.72 : village ? 0.09 : (0.28 + 0.078 * wave) * (d < 0 ? 1.24 : 0.66);
  return [x, y + rise * slope - 0.19, z];
}

export function landscape(group: Segment[]) {
  const vertices: number[] = [],
    indices: number[] = [],
    colors: number[] = [],
    uv: number[] = [];
  const solid: number[] = [],
    faces: number[] = [];
  const palms: OutdoorPart[] = [],
    parts: OutdoorPart[] = [],
    heads: OutdoorPart[] = [],
    pools: OutdoorPart[] = [],
    trees: OutdoorPart[] = [],
    ferns: OutdoorPart[] = [],
    bushes: OutdoorPart[] = [],
    grass: OutdoorPart[] = [],
    pines: OutdoorPart[] = [];
  const ink = new T.Color();
  function strip(quad: Point[], color: string, dy = 0, walk = false, paint = false) {
    const k = vertices.length / 3;
    ink.set(color);
    for (const [x, y, z] of quad) {
      vertices.push(x, y + dy, z);
      colors.push(ink.r, ink.g, ink.b);
    }
    for (const [i, [x, , z]] of quad.entries()) {
      uv.push(
        paint ? (i % 2 === 0 ? -halfRoad : halfRoad) : x + 12000,
        paint ? (i < 2 ? s0 : s1) : z,
      );
    }
    indices.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
    if (walk) {
      const j = solid.length / 3;
      for (const p of quad) solid.push(...p);
      faces.push(j, j + 2, j + 1, j + 1, j + 2, j + 3);
    }
  }
  let last: Post | undefined,
    s0 = 0,
    s1 = 0;
  for (const s of group) {
    const { i, dx, dz, len } = s,
      style = biome(s);
    s0 = s1;
    s1 += len;
    const yaw = Math.atan2(dx, dz);
    const open = nearJunction(s.a[0], s.a[2], 32);
    let seed = (i + 71) * 13791;
    const rng = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    const lane = (a: number, b: number, color: string, h = 0, walk = false) =>
      strip([edge(s, 0, a), edge(s, 0, b), edge(s, 1, a), edge(s, 1, b)], color, h, walk, !open);
    if (!open) lane(-halfRoad, halfRoad, "#404146", 0.018, true);
    else lane(-9, 9, "#48474a", 0.018, true);
    for (const side of [-1, 1]) {
      const water = side > 0 && (style === "coast" || style === "lake");
      const bank = (d: number, end: number) => shoulder(edge(s, end, d), d, s);
      const levels = [halfRoad, 7.6, 9.5];
      for (let j = 1; j < levels.length; j++) {
        const [a, b] = side < 0 ? [-levels[j]!, -levels[j - 1]!] : [levels[j - 1]!, levels[j]!];
        const flat = atStop(s.a[0], s.a[2]) || style === "town";
        const color =
          j === 1
            ? "#575241"
            : water
              ? "#9b8766"
              : style === "tea"
                ? "#708040"
                : flat
                  ? "#757554"
                  : "#505834";
        const sidePoint = (d: number, end: number) => {
          const p = bank(d, end);
          if (Math.abs(d) <= 7.6)
            p[1] = edge(s, end, d)[1] - (Math.abs(d) === halfRoad ? 0.005 : 0.11);
          return p;
        };
        strip([sidePoint(a, 0), sidePoint(b, 0), sidePoint(a, 1), sidePoint(b, 1)], color, 0, true);
      }
      const root = (distance: number, t = rng()) =>
        shoulder(pointAt(s, side * distance, t), distance * side, s);
      const clear = ([x, , z]: Point) =>
        !plaza(x, z) &&
        !atStop(x, z) &&
        !nearJunction(x, z, 36) &&
        (nearest(x, z)?.distance ?? 50) > 7.55;
      if (s.a[2] < 897 || (s.a[0] < -7400 && s.route === "pakis") || !clear(root(8, 0))) {
        if (side < 0) last = undefined;
        continue;
      }
      if (side < 0 && i % 4 === 0) {
        const [x, y, z] = root(8, 0);
        const pole = { x, y, z, yaw, nx: dz / len, nz: -dx / len };
        powerLine(parts, pole, last);
        last = pole;
        const at = (d: number, h: number): Point => [x + pole.nx * d, y + h, z + pole.nz * d];
        parts.push(
          { p: at(1.27, 5.66), s: [2.65, 0.085, 0.1], ry: yaw, color: "#55584f" },
          { p: at(2.46, 5.62), s: [0.82, 0.16, 0.36], ry: yaw, color: "#373a39" },
        );
        heads.push({ p: at(2.46, 5.51), s: [0.64, 0.085, 0.29], ry: yaw, color: "#fff1c8" });
        const grade = (s.b[1] - s.a[1]) / len;
        pools.push({
          p: at(3.75, 0.32),
          s: [13, 1, 15],
          rx: (-grade * dz) / len,
          rz: (grade * dx) / len,
          color: "#c7baa0",
        });
      }
      if (water) {
        const p = root(7.6, 0.5);
        parts.push({
          p: [p[0], p[1] + 0.64, p[2]],
          s: [0.15, 0.29, len + 0.4],
          ry: yaw,
          rx: -Math.atan2(s.b[1] - s.a[1], len),
          color: "#b7b9af",
        });
        for (const t of [0, 0.5]) {
          const [x, y, z] = root(7.6, t);
          parts.push({ p: [x, y + 0.39, z], s: [0.18, 0.83, 0.18], color: "#535350" });
        }
        if (style === "coast" && rng() < 0.28) {
          const [x, y, z] = root(10),
            h = 7 + rng() * 5;
          parts.push({ p: [x, y + h / 2, z], s: [0.32, h, 0.32], color: "#795841" });
          palms.push({ p: [x, y + h, z], s: [4, 3, 4], ry: i, color: "#739044" });
        }
        continue;
      }
      const frontage = lots.some(
        (lot) =>
          lot.segment.route === s.route &&
          lot.side === side &&
          Math.abs(lot.segment.i - i) <= 1 &&
          Math.hypot(lot.p[0] - s.a[0], lot.p[2] - s.a[2]) < 22,
      );
      if (frontage) {
        if (style !== "tea" && i % 2 === 1) {
          const flowers = root(9.4, 0.16);
          bushes.push({
            p: [flowers[0], flowers[1] + 0.46, flowers[2]],
            s: [2.35, 1.66, 2.2],
            ry: yaw,
            color: "#759734",
          });
          bushes.push({
            p: [flowers[0], flowers[1] + 0.86, flowers[2]],
            s: [1.6, 0.94, 1.52],
            ry: yaw,
            color: i % 4 === 1 ? "#cb475f" : "#e4ab48",
          });
        }
        const p = root(29);
        if (style !== "tea" && clear(p))
          trees.push({ p, s: [1.3, 1.6, 1.3], ry: i, color: "#99a865" });
        continue;
      }
      if (style === "tea") {
        for (const d of [10.2, 12.5]) {
          for (let j = 0; j < Math.ceil(len / 2.3); j++) {
            const p = root(d, j / Math.ceil(len / 2.3));
            if (!clear(p)) continue;
            p[1] += 0.58;
            bushes.push({
              p,
              s: [2, 1.5, 3.45],
              ry: yaw,
              color: rng() < 0.6 ? "#94a839" : "#768c2c",
            });
          }
        }
      }
      for (let j = 0; j < 7; j++) {
        const p = root(7.3 + 1.65 * rng()),
          size = 0.48 + rng() * (style === "tea" ? 0.83 : 1.86);
        grass.push({
          p: root(5.4 + rng() * 2.1),
          s: [0.8, 0.36 + rng() * 0.4, 0.8],
          ry: i + j,
          color: "#908958",
        });
        if (!clear(p)) continue;
        ferns.push({
          p,
          s: [size, size, size],
          ry: i + j,
          color: rng() < 0.55 ? "#697d38" : "#475c2c",
        });
        if (style === "forest" || style === "coast") {
          const q = root(9 + rng() * 7);
          if (clear(q))
            bushes.push({
              p: q,
              s: [4, 2 + rng() * 3, 4],
              ry: j,
              color: rng() < 0.5 ? "#526031" : "#637346",
            });
        }
      }
      for (const distance of [10 + rng() * 6, 20 + rng() * 10, 35 + rng() * 7]) {
        if (style === "tea" && (distance > 12 || rng() < 0.8)) continue;
        const p = root(distance),
          k = 0.87 + rng() * 1.2;
        if (!clear(p)) continue;
        if (s.route === "high" && rng() < 0.68)
          pines.push({ p, s: [k, k, k], ry: i, color: "#34492e" });
        else
          trees.push({
            p,
            s: [k, 1.1 + rng() * 1.9, k],
            ry: i,
            color: rng() < 0.45 ? "#968855" : "#8f9666",
          });
      }
    }
  }
  const ground = new T.BufferGeometry();
  ground.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  ground.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  ground.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  ground.setIndex(indices);
  ground.computeVertexNormals();
  return {
    ground,
    collider: [new Float32Array(solid), new Uint32Array(faces)] as [Float32Array, Uint32Array],
    parts,
    heads,
    pools,
    trees,
    ferns,
    bushes,
    grass,
    pines,
    palms,
  };
}
