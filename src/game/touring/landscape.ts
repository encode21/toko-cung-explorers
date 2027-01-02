import { looseShoulder, shoulderDrop } from "./gravel";
import { bend, offset } from "./curve";
import { beam } from "./raised";
import { fixture } from "../world/roadside";
import { farmland } from "./regions";
import { lots } from "./estate";
import * as T from "three";
import { type OutdoorPart } from "../world/OutdoorBatch";
import { terrain } from "../bromo/model";
import { PAKIS_MOUTH, pakisBank, pakisFlare } from "./pakis";
import { powerLine } from "../bromo/MalangRoadside";
import { entrances } from "./roadside/places";
import { herdGaps } from "./roadside/events";
import { railBuilder, type Post } from "../bromo/guardrail";
import {
  type Point,
  type Segment,
  nearest,
  biome,
  nearJunction,
  plaza,
  atStop,
  halfRoad,
  roadLevel,
} from "./model";

function shoulder(p: Point, d: number, s: Segment): Point {
  const [x, y, z] = p;
  const n = nearest(x, z);
  if (s.route === "pakis" && x > 7500 && (Math.abs(d) > 9.5 || x > 8380)) {
    const weight = T.MathUtils.smoothstep(x, 7500, 7630);
    return [x, T.MathUtils.lerp(y, terrain(x - 16945, z - 5104), weight) - 0.16, z];
  }
  const village = biome(s) === "town" || biome(s) === "village";
  if (plaza(x, z) || atStop(x, z) || nearJunction(x, z, 22) || (n && n.distance < Math.abs(d) - 1))
    return [x, (n?.y ?? y) - 0.09, z];
  const wave = Math.sin(x * 0.045) + Math.cos(z * 0.07);
  const rise = Math.max(0, Math.abs(d) - 8.8);
  const water = d < 0 && biome(s) === "coast";
  const slope = water ? -0.72 : village ? 0.09 : (0.28 + 0.078 * wave) * (d < 0 ? 1.24 : 0.66);
  return [x, y + rise * slope - 0.19, z];
}

// The edges at Pakis curve out. Keep the centre line straight and the edge lines at their own width.
const mouthPaint = [-halfRoad, 0.6 - halfRoad, -4, 4, halfRoad - 0.6, halfRoad];
function mouth(p: ReturnType<typeof bend>, column: number): Point {
  const u = mouthPaint[column]!;
  const q = offset(p, u + (Math.abs(u) > 4 ? Math.sign(u) * pakisFlare(p.x) : 0));
  const fall = q[2] - 7284;
  // The asphalt slides under that of the main road, which passes at a slight angle.
  q[1] -= pakisBank(p.x) * fall + 0.1 * T.MathUtils.smoothstep(p.x + 0.066 * fall, 8445.4, 8446.3);
  return q;
}

export function landscape(group: Segment[]) {
  const vertices: number[] = [],
    indices: number[] = [],
    colors: number[] = [],
    uv: number[] = [];
  const solid: number[] = [],
    faces: number[] = [];
  const palms: OutdoorPart[] = [],
    palmStems: OutdoorPart[] = [],
    parts: OutdoorPart[] = [],
    heads: OutdoorPart[] = [],
    pools: OutdoorPart[] = [],
    trees: OutdoorPart[] = [],
    ferns: OutdoorPart[] = [],
    bushes: OutdoorPart[] = [],
    grass: OutdoorPart[] = [],
    gravel: OutdoorPart[] = [],
    pines: OutdoorPart[] = [];
  const rails = railBuilder();
  const kerbs: ReturnType<typeof beam>[] = [],
    poles: ReturnType<typeof fixture>[] = [];
  const ink = new T.Color();
  function strip(
    quad: Point[],
    color: string,
    dy = 0,
    walk = false,
    paint: boolean | [number, number] = false,
  ) {
    const [u0, u1] = paint === true ? [-halfRoad, halfRoad] : paint || [0, 0];
    const k = vertices.length / 3;
    ink.set(color);
    for (const [x, y, z] of quad) {
      vertices.push(x, y + dy, z);
      colors.push(ink.r, ink.g, ink.b);
    }
    for (const [i, [x, , z]] of quad.entries()) {
      uv.push(paint ? (i % 2 === 0 ? u0 : u1) : x + 12000, paint ? (i < 2 ? s0 : s1) : z);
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

    const yaw = Math.atan2(dx, dz);
    const grade = (s.b[1] - s.a[1]) / len;
    const stony = looseShoulder(s);
    const open = nearJunction(s.a[0], s.a[2], 32);
    let seed = (i + 71) * 13791;
    const rng = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    const start = bend(s.route, i, 0),
      end = bend(s.route, i, 1);
    const turn = Math.hypot(start.nx - end.nx, start.nz - end.nz);
    const pakis = s.route === "pakis";
    const steps = pakis && s.b[0] > 8432 ? 12 : turn > 0.23 ? 12 : turn > 0.09 ? 6 : 4;
    const curve = Array.from({ length: steps + 1 }, (_, k) => bend(s.route, i, k / steps));
    const width = open && !pakis ? 9 : halfRoad;
    for (let k = 1; k <= steps; k++) {
      const a = curve[k - 1]!,
        b = curve[k]!;
      s0 = s1;
      s1 += len / steps;
      if (pakis && b.x > PAKIS_MOUTH - 9) {
        for (let j = 1; j < mouthPaint.length; j++)
          strip(
            [mouth(a, j - 1), mouth(a, j), mouth(b, j - 1), mouth(b, j)],
            "#404146",
            0.018,
            true,
            [mouthPaint[j - 1]!, mouthPaint[j]!],
          );
        continue;
      }
      const quad = [offset(a, -width), offset(a, width), offset(b, -width), offset(b, width)];
      if (pakis) for (const q of quad) q[1] -= pakisBank(q[0]) * (q[2] - 7284);
      strip(quad, open && !pakis ? "#48474a" : "#404146", 0.018, true, !open || pakis);
    }
    for (const side of [-1, 1]) {
      const water = (side < 0 && style === "coast") || (side > 0 && style === "lake");
      // No barrier or shrubs between the road and a warung or tambal ban.
      const entrance = entrances.has(s.route + i + side);
      const herd = herdGaps.has(s.route + i);
      const flat = atStop(s.a[0], s.a[2]) || style === "town";
      function bank(k: number, d: number) {
        const p = offset(curve[k]!, side * d);
        if (d > 7.6) return shoulder(p, side * d, s);
        p[1] -= shoulderDrop(d) + (pakis ? pakisBank(p[0]) * (p[2] - 7284) : 0);
        return p;
      }
      const verge = water ? "#9b8766" : style === "tea" ? "#708040" : flat ? "#757554" : "#505834";
      for (let k = 1; k <= steps; k++) {
        if (pakis && curve[k]!.x > PAKIS_MOUTH - 9) break;
        strip(
          [bank(k - 1, halfRoad), bank(k - 1, 7.6), bank(k, halfRoad), bank(k, 7.6)],
          "#575241",
          0,
          true,
        );
        strip([bank(k - 1, 7.6), bank(k - 1, 9.5), bank(k, 7.6), bank(k, 9.5)], verge, 0, true);
      }
      const root = (distance: number, t = rng()) =>
        shoulder(offset(bend(s.route, i, t), side * distance), distance * side, s);
      function vergeRoot(distance: number, t: number) {
        const p = offset(bend(s.route, i, t), side * distance);
        p[1] -= shoulderDrop(distance);
        return p;
      }
      const clear = ([x, , z]: Point) =>
        !plaza(x, z) &&
        (!atStop(x, z) || (side < 0 && style === "tea")) &&
        !nearJunction(x, z, 36) &&
        (nearest(x, z)?.distance ?? 50) > 7.55;
      // Test just outside the shoulder. Never run a rail across a fork or a lay-by.
      const spans = (t: number) => {
        const [x, , z] = offset(bend(s.route, i, t), side * 8.4);
        if (roadLevel(x, z) === undefined) return true;
        // On the inside of a hairpin the survey chord can be nearer than the smoothed road.
        const n = nearest(x, z);
        return (
          !open &&
          !plaza(x, z) &&
          !atStop(x, z) &&
          n?.segment.route === s.route &&
          Math.abs(n.segment.i - i) <= 1
        );
      };
      if (
        !entrance &&
        !herd &&
        s.a[2] >= 892 &&
        (s.route !== "pakis" || s.a[0] < 8425) &&
        spans(0) &&
        spans(0.5) &&
        spans(1)
      ) {
        const posts = curve.map((p) => {
          let [x, y, z] = offset(p, side * 7.18);
          // Keep the rail inside the server corridor at the two tight lay-by exits.
          const extra = (nearest(x, z)?.distance ?? 0) - 7.23;
          if (extra > 0) [x, y, z] = offset(p, side * (7.18 - extra * 1.2));
          return {
            x,
            y: y - 0.1,
            z,
            yaw: Math.atan2(-p.nz, p.nx),
            nx: side * p.nx,
            nz: side * p.nz,
          };
        });
        if (style === "village" || style === "town") {
          for (let k = 1; k < posts.length; k++) {
            const a = posts[k - 1]!,
              b = posts[k]!;
            // Walkers step up a low bank over the same kerb that vehicles ride over.
            const j = solid.length / 3;
            for (const p of [a, b])
              for (const [d, h] of [
                [-0.85, -0.14],
                [-0.19, 0.47],
                [0.19, 0.47],
                [0.85, -0.14],
              ] as const)
                solid.push(p.x + p.nx * d, p.y + h, p.z + p.nz * d);
            for (const k of [j, j + 1, j + 2])
              if (side > 0) faces.push(k, k + 4, k + 1, k + 1, k + 4, k + 5);
              else faces.push(k, k + 1, k + 4, k + 1, k + 5, k + 4);
            kerbs.push(beam([a.x, a.y + 0.47, a.z], [b.x, b.y + 0.47, b.z], 0.19));
            parts.push({
              p: [(a.x + b.x) / 2, (a.y + b.y) / 2 + 0.18, (a.z + b.z) / 2],
              ry: Math.atan2(b.x - a.x, b.z - a.z),
              rx: -Math.atan2(b.y - a.y, Math.hypot(b.x - a.x, b.z - a.z)),
              s: [0.39, 0.58, Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) + 0.03],
              color: k % 2 ? "#494a45" : "#cac7b5",
            });
          }
        } else rails.rail(posts, steps / 2);
      }
      if (s.a[2] < 897 || (s.route === "pakis" && s.a[0] > 8405) || !clear(root(8, 0))) {
        if (side < 0) last = undefined;
        continue;
      }
      if (side < 0 && i % 4 === 0) {
        const [x, y, z] = root(8, 0);
        const pole = { x, y, z, yaw, nx: dz / len, nz: -dx / len };
        powerLine(parts, pole, last);
        last = pole;
        poles.push({ ...fixture("lamp", x, y, z), rooted: true });
        const at = (d: number, h: number): Point => [x + pole.nx * d, y + h, z + pole.nz * d];
        parts.push(
          { p: at(1.27, 5.66), s: [2.65, 0.085, 0.1], ry: yaw, color: "#55584f" },
          { p: at(2.46, 5.62), s: [0.82, 0.16, 0.36], ry: yaw, color: "#373a39" },
        );
        heads.push({ p: at(2.46, 5.51), s: [0.64, 0.085, 0.29], ry: yaw, color: "#fff1c8" });
        pools.push({
          p: at(3.75, 0.32),
          s: [13, 1, 15],
          rx: (-grade * dz) / len,
          rz: (grade * dx) / len,
          color: "#c7baa0",
        });
      }
      // Keep vegetation low on the shoulder so it cannot hide a reflector or an entrance.
      if (!open && (!atStop(s.a[0], s.a[2]) || (side < 0 && style === "tea"))) {
        const n = Math.ceil(len * 3.3);
        for (let j = 0; j < n; j++) {
          const k = (j + 0.5) / n;
          const seed = Math.sin(i * 3.12 + j * 7.7 + side);
          const p = vergeRoot(6.69 + 0.41 * seed, k);
          if (stony && seed > -0.62) {
            const size = 0.64 + 0.31 * Math.sin(i * 6.7 + j * 5.33);
            gravel.push({
              p: vergeRoot(5.8 + 0.25 * seed, k),
              s: [size, size, 0.84 + 0.25 * seed],
              ry: yaw + j * 2.4,
              rx: (-grade * dz) / len,
              rz: (grade * dx) / len,
              color: j % 2 ? "#c7bda8" : "#928981",
            });
          }
          grass.push({
            p,
            s: [1.03, 0.285 + 0.1 * seed, 1.03],
            ry: i + j * 2.4,
            color: j % 3 ? "#929b54" : "#718649",
          });
          if (j % 3 === 0 && style !== "town" && !entrance && !herd) {
            const pos = root(7.75 + 0.36 * seed, k);
            if (!clear(pos)) continue;
            pos[1] += 0.46;
            bushes.push({
              p: pos,
              s: [1.8, 1.26 + seed * 0.5, 2.2],
              ry: yaw + seed,
              color: j % 2 ? "#687635" : "#8b913c",
            });
          }
        }
      }
      if (water) {
        if (i % 5 !== 1 && !herd) {
          for (let j = 0; j < 4; j++) {
            const [x, y, z] = root(8 + rng() * 1.5);
            bushes.push({
              p: [x, y + 0.34, z],
              s: [2.36, 0.85 + rng(), 2.2],
              ry: i + j,
              color: j % 2 ? "#879148" : "#687833",
            });
          }
        }
        if ((style === "coast" && rng() < 0.36) || (style === "lake" && i < 1472 && rng() < 0.19)) {
          const [x, y, z] = root(10),
            h = 7 + rng() * 5;
          palmStems.push({ p: [x, y, z], s: [1, h, 1], ry: i, color: "#926e4f" });
          palms.push({ p: [x, y + h, z], s: [4, 3, 4], ry: i, color: "#739044" });
        }
        continue;
      }
      const field = farmland(s, side * 19);
      const frontage = lots.some(
        (lot) =>
          lot.segment.route === s.route &&
          lot.side === side &&
          Math.abs(lot.segment.i - i) <= 1 &&
          Math.hypot(lot.p[0] - s.a[0], lot.p[2] - s.a[2]) < 22,
      );
      if (frontage) {
        if (style !== "tea" && i % 2 === 1 && !entrance) {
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
      if (entrance) continue;
      if (style === "tea" && !herd) {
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
          p: vergeRoot(6.14 + rng() * 1.24, rng()),
          s: [0.86, 0.22 + rng() * 0.18, 0.86],
          ry: i + j,
          color: "#908958",
        });
        if (herd || !clear(p)) continue;
        ferns.push({
          p,
          s: [size, size, size],
          ry: i + j,
          color: rng() < 0.55 ? "#697d38" : "#475c2c",
        });
        if (!field && (style === "forest" || style === "coast")) {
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
        if (s.route === "pakis" && s.a[0] > 7410 && distance > 17) continue;
        if ((field || style === "tea") && (distance > 12 || rng() < 0.8)) continue;
        const p = root(distance),
          k = 0.87 + rng() * 1.2;
        if (!clear(p) || (herd && distance < 13)) continue;
        if (s.route === "high" && rng() < 0.68)
          pines.push({ p, s: [k, k, k], ry: i, color: "#34492e" });
        else
          trees.push({
            p,
            s: [k, Math.min(1.1 + rng() * 1.9, style === "tea" ? k * 1.46 : 3), k],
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
    rails: rails.build(),
    kerbs,
    poles,
    collider: [new Float32Array(solid), new Uint32Array(faces)] as [Float32Array, Uint32Array],
    parts,
    heads,
    pools,
    trees,
    ferns,
    bushes,
    grass,
    gravel,
    pines,
    palms,
    palmStems,
  };
}
