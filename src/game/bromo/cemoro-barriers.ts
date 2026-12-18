import * as T from "three";
import type { OutdoorPart } from "../world/OutdoorBatch";
import { elevation, routes } from "./model.ts";

const road = routes.cemoro;
const end = road.length - 1;
const shoulder = 4.65;
const radius = 9;
const [cx, cz] = road[end]!;
const [px, pz] = road[end - 1]!;
const heading = Math.atan2(cx - px, cz - pz);

// Outward normal, shared at each joint even on the tight bends.
function post(x: number, z: number, yaw: number, offset: number) {
  const nx = Math.cos(yaw),
    nz = -Math.sin(yaw);
  x += offset * nx;
  z += offset * nz;
  return { x, z, y: elevation(x, z), nx, nz, yaw };
}
type Post = ReturnType<typeof post>;
function verge(i: number, side: number) {
  const [a, b] = road[i - 1]!,
    [p, q] = road[i + 1]!;
  return post(...road[i]!, Math.atan2(p - a, q - b) + (side < 0 ? Math.PI : 0), shoulder);
}

/** Yellow chevrons seen from the opposite direction naturally point the other way. */
function chevron(parts: OutdoorPart[], { x, y, z, yaw, nx, nz }: Post) {
  const u = x + nx * 0.16,
    v = z + nz * 0.16;
  parts.push(
    { p: [u, y + 0.76, v], s: [0.09, 1.75, 0.09], ry: yaw, color: "#747b77" },
    { p: [u, y + 1.72, v], s: [0.68, 0.83, 0.05], ry: yaw, color: "#ffc01e" },
  );
  for (const side of [-1, 1]) {
    const r = new T.Euler(0, yaw, side * 0.82, "YXZ").reorder("XYZ");
    parts.push({
      p: [u, y + 1.72 + side * 0.147, v],
      s: [0.46, 0.142, 0.07],
      rx: r.x,
      ry: r.y,
      rz: r.z,
      color: "#292921",
    });
  }
}

/** The road ends in the game. Give both off-road models room to turn back. */
function turningBay() {
  const pad = new T.PlaneGeometry(2 * radius, 2 * radius, 18, 18).rotateX(-Math.PI / 2);
  const pos = pad.getAttribute("position");
  const color = new T.BufferAttribute(new Float32Array(pos.count * 4), 4);
  const tint = new T.Color("#55554f");
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i);
    pos.setXYZ(i, cx + x, elevation(cx + x, cz + z) + 0.07, cz + z);
    color.setXYZW(
      i,
      tint.r,
      tint.g,
      tint.b,
      1 - T.MathUtils.smoothstep(Math.hypot(x, z), radius - 1.5, radius),
    );
  }
  pad.setAttribute("color", color);
  pad.computeVertexNormals();
  return pad;
}

export function cemoroBarriers() {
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
  const vertices: number[] = [],
    indices: number[] = [],
    wall: number[] = [],
    faces: number[] = [];
  const parts: OutdoorPart[] = [];
  function rail(path: Post[]) {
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
      parts.push({
        p: [x + 0.065 * nx, y + 0.35, z + 0.065 * nz],
        s: [0.13, 1.04, 0.12],
        ry: yaw,
        color: "#707978",
      });
      if (i % 2 === 0 || i === path.length - 1)
        parts.push({
          p: [x + 0.05 * nx, y + 0.91, z + 0.05 * nz],
          s: [0.115, 0.12, 0.056],
          ry: yaw,
          color: "#ffad20",
        });
    });
  }
  // The outer edge above the caldera. Leave the entrance and ticket booth open.
  const path: Post[] = [];
  for (let i = 47; i <= 122; i++) {
    const p = verge(i, 1),
      previous = path.at(-1);
    if (previous)
      path.push(
        post(
          (previous.x + p.x) / 2,
          (previous.z + p.z) / 2,
          Math.atan2(-p.nz - previous.nz, p.nx + previous.nx),
          0,
        ),
      );
    path.push(p);
  }
  rail(path);
  for (const i of [60, 62, 64, 120, 122, 151, 153]) chevron(parts, verge(i, 1));
  for (const i of [44, 46, 69, 71]) chevron(parts, verge(i, -1));

  // Arc across the far end, with an open mouth facing the approach.
  const arc = Array.from({ length: 15 }, (_, i) =>
    post(cx, cz, heading + Math.PI * (0.16 - (1.32 * i) / 14), radius),
  );
  rail(arc);
  const { x, y, z } = arc[7]!;
  parts.push(
    { p: [x, y + 1, z], s: [0.12, 0.45, 0.1], ry: heading, color: "#707978" },
    { p: [x, y + 1.33, z], s: [2.25, 0.37, 0.06], ry: heading, color: "#ffc01e" },
  );
  const r = new T.Euler(0, heading, -0.63, "YXZ").reorder("XYZ");
  for (let i = -2; i <= 2; i++)
    parts.push({
      p: [x + i * 0.43 * Math.cos(heading), y + 1.33, z - i * 0.43 * Math.sin(heading)],
      s: [0.17, 0.33, 0.08],
      rx: r.x,
      ry: r.y,
      rz: r.z,
      color: "#292921",
    });

  const beam = new T.BufferGeometry();
  beam.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  beam.setIndex(indices);
  return {
    beam,
    parts,
    pad: turningBay(),
    vertices: new Float32Array(wall),
    indices: new Uint32Array(faces),
  };
}
