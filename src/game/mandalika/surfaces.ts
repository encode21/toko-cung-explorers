import * as T from "three";
import { ImprovedNoise } from "three/examples/jsm/math/ImprovedNoise.js";
import type { OutdoorPart } from "../world/OutdoorBatch";
import { access, circuit } from "./track";
import { MX, MZ, GRID } from "./model";
import type { TreeSpot } from "../world/vegetation";

const normals = circuit.map((_, i) => {
  const next = circuit[(i + 1) % (circuit.length - 1)]!;
  const prev = circuit[i ? i - 1 : circuit.length - 2]!;
  return new T.Vector3(prev.z - next.z, 0, next.x - prev.x).normalize();
});

// Widen only the outside of bends. Sample the change of direction over 48 m.
const turn = normals.map((_, i) => {
  const before = normals[(i + circuit.length - 7) % (circuit.length - 1)]!;
  const after = normals[(i + 6) % (circuit.length - 1)]!;
  return before.x * after.z - before.z * after.x;
});
export function circuitSurface() {
  const road = new T.BufferGeometry(),
    walls = new T.BufferGeometry();
  const vertices: number[] = [],
    colors: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  const fence: number[] = [],
    faces: number[] = [],
    paint: number[] = [];
  const color = new T.Color();
  for (let i = 0; i < circuit.length - 1; i++) {
    const point = circuit[i]!;
    const pit = i < 200 && Math.abs(point.x) < 275;
    function strip(
      a: number,
      b: number,
      tint: string,
      y = 0.03,
      top = y,
      wall = false,
      endA = a,
      endB = b,
    ) {
      const target = wall ? fence : vertices;
      const base = target.length / 3;
      color.set(tint).multiplyScalar(wall ? 1 : 2.15);
      for (const j of [i, i + 1]) {
        const p = circuit[j]!,
          n = normals[j]!;
        for (const d of j === i ? [a, b] : [endA, endB]) {
          target.push(p.x + n.x * d, (target.length / 3) % 2 ? top : y, p.z + n.z * d);
          (wall ? paint : colors).push(color.r, color.g, color.b);
          if (!wall) uv.push(d / 8, j / 2);
        }
      }
      (wall ? faces : indices).push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
    }
    strip(-7.4, 7.4, "#71747c");
    for (const sign of [-1, 1]) {
      const edge = (a: number, b: number, tint: string) => strip(a * sign, b * sign, tint);
      edge(7.4, 7.63, "#fffdf2");
      const entry =
        sign < 0 &&
        ((pit && Math.abs(point.x) > 208) || (point.x < -430 && point.z > 39 && point.z < 75));
      if (entry) {
        edge(7.63, 14, "#898a8d");
        continue;
      }
      const straight = i < 178;
      edge(7.63, 8.9, straight ? "#82878b" : i % 2 ? "#ea2439" : "#fffaf1");
      edge(8.9, 9.65, straight ? "#969a9c" : "#c31937");
      edge(9.65, 9.8, "#fff8e8");
      const width = (j: number) =>
        (pit && sign < 0 ? 11 : 12.5) + 9 * T.MathUtils.smoothstep(-turn[j]! * sign, 0.05, 0.76);
      const a = width(i) * sign,
        c = width(i + 1) * sign;
      strip(9.8 * sign, a, "#baa69e", 0.03, 0.03, false, 9.8 * sign, c);
      const panel = Math.floor(i / 4) % 3;
      const tint = panel === 0 ? "#cf2e41" : panel === 1 ? "#efece1" : "#197c85";
      const b = a + sign * 0.36,
        d = c + sign * 0.36;
      strip(a, a, tint, 0, 0.86, true, c, c);
      strip(b, b, tint, 0, 0.86, true, d, d);
      strip(a, b, "#efece1", 0.86, 0.86, true, c, d);
    }
  }
  // Spur from the jetty to the approach of the final bends.
  for (let i = 0; i < access.length; i++) {
    const p = access[i]!,
      next = access[Math.min(i + 1, access.length - 1)]!,
      prev = access[Math.max(i - 1, 0)]!;
    const angle = Math.atan2(next.z - prev.z, next.x - prev.x);
    const k = vertices.length / 3;
    for (const d of [-6, 6]) {
      vertices.push(p.x - d * Math.sin(angle), 0.018, p.z + d * Math.cos(angle));
      colors.push(0.71, 0.69, 0.65);
      uv.push(d / 8, i / 2);
    }
    if (i > 0) indices.push(k - 2, k - 1, k, k, k - 1, k + 1);
  }
  for (const [g, v, c, f] of [
    [road, vertices, colors, indices],
    [walls, fence, paint, faces],
  ] as const) {
    g.setAttribute("position", new T.Float32BufferAttribute(v, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(c, 3));
    g.setIndex(new T.Uint32BufferAttribute(f, 1));
    g.computeVertexNormals();
  }
  road.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  return { road, walls };
}

// Render the same heights that Rapier uses. The far hills only need every fourth sample.
/** Share the full grid's vertex buffers and normals. Only the index ranges are tiled.
 * Physics keeps the original continuous grid, including every cell at tile boundaries. */
export function terrainTiles(grid: T.PlaneGeometry) {
  const { widthSegments: cols, heightSegments: rows } = grid.parameters;
  const vertices = grid.getAttribute("position");
  const source = grid.index!.array;
  const tiles: T.BufferGeometry[] = [];
  const point = new T.Vector3();
  const size = 80;
  for (let z = 0; z < rows; z += size) {
    for (let x = 0; x < cols; x += size) {
      const width = Math.min(size, cols - x),
        height = Math.min(size, rows - z);
      const indices = new Uint32Array(width * height * 6);
      const bounds = new T.Box3();
      for (let j = 0; j <= height; j++) {
        const first = ((z + j) * cols + x) * 6;
        if (j < height) indices.set(source.subarray(first, first + width * 6), j * width * 6);
        const row = (z + j) * (cols + 1) + x;
        for (let i = 0; i <= width; i++)
          bounds.expandByPoint(point.fromBufferAttribute(vertices, row + i));
      }
      const tile = new T.BufferGeometry();
      for (const [key, attribute] of Object.entries(grid.attributes))
        tile.setAttribute(key, attribute);
      tile.setIndex(new T.BufferAttribute(indices, 1));
      tile.boundingBox = bounds;
      tile.boundingSphere = bounds.getBoundingSphere(new T.Sphere());
      tiles.push(tile);
    }
  }
  return tiles;
}

export function landscape(data: Int16Array) {
  const { west, north, step, cols, rows } = GRID;
  const axis = (start: number, count: number, lo: number, hi: number) =>
    Array.from({ length: count }, (_, i) => i).filter(
      (i) => i % 4 === 0 || (start + i * step >= lo && start + i * step <= hi),
    );
  const xs = axis(west, cols, -1504, 1504),
    zs = axis(north, rows, -672, 1792);
  const g = new T.PlaneGeometry(1, 1, xs.length - 1, zs.length - 1);
  const pos = g.getAttribute("position"),
    colors: number[] = [],
    coverage: number[] = [];
  const trees: TreeSpot[] = [],
    rocks: OutdoorPart[] = [];
  const noise = new ImprovedNoise();
  // Reserve the track, paddock and access road before planting on the coastal plain.
  const verge = new Set<number>();
  for (const p of [...circuit, ...access]) {
    const k = Math.round((p.z - north) / step) * cols + Math.round((p.x - west) / step);
    for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) verge.add(k + dz * cols + dx);
  }
  const rock = new T.Color("#766657"),
    sand = new T.Color("#f5deb3"),
    scrub = new T.Color("#728348");
  const tint = new T.Color(),
    depths = new Uint8Array(cols * rows * 2);
  for (let i = 0; i < data.length; i += 2) {
    const d = data[i + 1]! / 10;
    depths[i] = T.MathUtils.clamp(Math.round(64 + d * 2), 0, 255);
    depths[i + 1] = T.MathUtils.clamp(Math.round(d / 2), 0, 255);
  }
  for (const j of zs)
    for (const i of xs) {
      const k = (j * cols + i) * 2;
      const x = west + i * step,
        z = north + j * step,
        d = data[k + 1]! / 10,
        y = Math.max(-8, data[k]! / 100);
      const n = colors.length / 3;
      pos.setXYZ(n, x, y, z);
      const grain =
        noise.noise(x * 0.013, z * 0.013, 13.7) + 0.52 * noise.noise(x * 0.049, z * 0.049, 4.1);
      const grass = T.MathUtils.smoothstep(-d + grain * 6, 6, 27);
      const crag = T.MathUtils.smoothstep(z, 630, 900) * T.MathUtils.smoothstep(-grain, 0.04, 0.42);
      tint
        .copy(sand)
        .lerp(scrub, grass)
        .lerp(rock, crag * (1 - grass * 0.6))
        .multiplyScalar(0.84 + grain * 0.46);
      colors.push(tint.r, tint.g, tint.b);
      coverage.push(grass * (0.49 + grain * 0.35));
      const random = Math.abs(Math.sin(n * 721.97) * Math.sin(n * 9.7));
      if (crag > 0.2 && d > -17 && d < 6 && random > 0.27) {
        const w = 3 + random * 12;
        rocks.push({
          p: [x, y - 0.8, z],
          s: [w, w * (0.27 + random * 0.32), w * 0.82],
          ry: n,
          color: random > 0.63 ? "#756356" : "#99846d",
        });
      }
      if (
        Math.abs(x) > 1300 ||
        z > 1600 ||
        z < -510 ||
        (Math.abs(x) < 310 && Math.abs(z) < 105) ||
        verge.has(k / 2) ||
        d > -20 ||
        grain > -0.04 ||
        random < 0.83
      )
        continue;
      trees.push({
        x: MX + x,
        z: MZ + z,
        y: y - 0.28,
        palm: d > -75 && y < 5,
        scale: 1.12 + (i % 7) * 0.18,
        seed: i % 4,
      });
    }
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.setAttribute("grassCoverage", new T.Float32BufferAttribute(coverage, 1));
  g.computeVertexNormals();
  g.setIndex(new T.Uint32BufferAttribute(g.index!.array, 1));
  const depthMap = new T.DataTexture(depths, cols, rows, T.RGFormat);
  depthMap.minFilter = depthMap.magFilter = T.LinearFilter;
  depthMap.needsUpdate = true;
  return { g, trees, rocks, depthMap };
}
