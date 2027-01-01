import * as T from "three";
import type { OutdoorPart } from "../world/OutdoorBatch";
import { elevation, routes } from "./model.ts";

// Outward normal, shared at each joint even on the tight bends.
export function post(x: number, z: number, yaw: number, offset: number) {
  const nx = Math.cos(yaw),
    nz = -Math.sin(yaw);
  x += offset * nx;
  z += offset * nz;
  return { x, z, y: elevation(x, z), nx, nz, yaw };
}
export type Post = ReturnType<typeof post>;

/** The post halfway between two others. */
export const between = (a: Post, b: Post) =>
  post((a.x + b.x) / 2, (a.z + b.z) / 2, Math.atan2(-b.nz - a.nz, b.nx + a.nx), 0);

// A ribbed steel section for rendering, and one smooth vertical face for Rapier
// so a glancing blow slides past the posts rather than catching each one.
const profile = [
  [0, 0.5],
  [-0.085, 0.56],
  [-0.085, 0.62],
  [0, 0.68],
  [-0.085, 0.74],
  [-0.085, 0.8],
  [0, 0.86],
] as const;

export function railBuilder() {
  const vertices: number[] = [],
    indices: number[] = [],
    wall: number[] = [],
    faces: number[] = [];
  const parts: OutdoorPart[] = [];
  function rail(path: Post[], postEvery = 1) {
    path.forEach(({ x, y, z, nx, nz, yaw }, i) => {
      const k = wall.length / 3;
      wall.push(x, y - 0.15, z, x, y + 0.86, z);
      if (i) faces.push(k - 2, k, k + 1, k - 2, k + 1, k - 1);
      for (const [j, [offset, lift]] of profile.entries()) {
        const b = vertices.length / 3,
          a = b - profile.length;
        vertices.push(x + nx * offset, y + lift, z + nz * offset);
        if (i && j) indices.push(a - 1, b - 1, b, a - 1, b, a);
      }
      if (i % postEvery !== 0 && i !== path.length - 1) return;
      parts.push({
        p: [x + 0.065 * nx, y + 0.35, z + 0.065 * nz],
        s: [0.13, 1.04, 0.12],
        ry: yaw,
        color: "#707978",
      });
      if (i % (postEvery * 2) === 0 || i === path.length - 1)
        parts.push({
          p: [x + 0.05 * nx, y + 0.91, z + 0.05 * nz],
          s: [0.115, 0.12, 0.056],
          ry: yaw,
          color: "#ffad20",
        });
    });
  }
  function build() {
    const beam = new T.BufferGeometry();
    beam.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
    beam.setIndex(indices);
    return {
      beam,
      parts,
      vertices: new Float32Array(wall),
      indices: new Uint32Array(faces),
    };
  }
  return { rail, parts, build };
}

/** Both edges of the toll road and the mountain road up to Jemplang, in pieces the renderer can skip. */
export function tollRails(section?: "junction" | "outer") {
  const road = routes.malang;
  // The car park at Jemplang is open ground.
  const end = road.findIndex(([x, z]) => Math.hypot(x + 8500, z + 1800) < 62);
  const edge = (i: number, side: number) => {
    const [a, b] = road[Math.max(0, i - 1)]!,
      [p, q] = road[i + 1]!,
      [x, z] = road[i]!;
    // Nine metres of concrete narrow to the mountain road beyond Gerbang Tol Pakis.
    const offset = 5.9 + 3.5 * T.MathUtils.smoothstep(z, 2210, 2285);
    return post(x, z, Math.atan2(p - a, q - b) + (side < 0 ? Math.PI : 0), offset);
  };
  const pieces = [];
  for (let from = 0; from < end; from += 60) {
    if (section && (from >= 60 && from < 300) !== (section === "junction")) continue;
    const to = Math.min(from + 60, end);
    const { rail, build } = railBuilder();
    for (const side of [-1, 1]) {
      const path: Post[] = [];
      let last: Post | undefined;
      for (let i = from; i <= to; i++) {
        const p = edge(i, side),
          previous = path.at(-1),
          behind = last;
        last = p;
        // Westbound junction to Malang via the non-toll touring road.
        // The rails end right at its edges, not at the nearest road point.
        if (p.x < -8495 && p.z < 2190 && behind && behind.z > 2170) {
          const cut = (z: number) =>
            post(T.MathUtils.lerp(behind.x, p.x, (z - behind.z) / (p.z - behind.z)), z, p.yaw, 0);
          if (behind.z > 2190) {
            path.push(cut(2190));
            rail(path);
          }
          path.length = 0;
          if (p.z < 2170) path.push(cut(2170), p);
          continue;
        }
        // A pedestrian opening across the west shoulder at Malang arrivals.
        if (previous && p.x < -8500 && previous.z > 2260 && p.z < 2260 && previous.z < 2270) {
          const at = (z: number) =>
            post(
              T.MathUtils.lerp(previous.x, p.x, (z - previous.z) / (p.z - previous.z)),
              z,
              p.yaw,
              0,
            );
          path.push(at(2260.85));
          rail(path);
          path.length = 0;
          path.push(at(2259.15));
        } else if (previous) path.push(between(previous, p));
        path.push(p);
      }
      rail(path);
    }
    const [x, z] = road[Math.round((from + to) / 2)]!;
    pieces.push({ x, z, ...build() });
  }
  return pieces;
}
