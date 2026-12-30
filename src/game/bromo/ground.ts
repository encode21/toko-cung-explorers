import * as T from "three";
import { ngadasLand, SHELF, terraceCell } from "./ngadas.ts";
import { cemoroFarmland, malangVillage, nearRoad, onPlain, plainSand, terrain } from "./model.ts";

/** Split each asphalt quad at the 10 m grid and its NW–SE diagonals. Every resulting
 * face lies on a single terrain triangle, including the wide shoulders at Pakis. */
export function paveRoad(verts: number[], colors: number[], uvs: number[], columns: number) {
  const faces: number[] = [];
  const original = verts.length / 3;
  const coord = (i: number, axis: number) =>
    axis === 0 ? verts[i * 3]! : axis === 1 ? verts[i * 3 + 2]! : verts[i * 3]! - verts[i * 3 + 2]!;
  function split(poly: number[], axis: number) {
    for (; axis < 3; axis++) {
      const values = poly.map((i) => coord(i, axis));
      const boundary = (Math.floor((Math.min(...values) + 1e-6) / 10) + 1) * 10;
      if (Math.max(...values) <= boundary + 1e-6) continue;
      const low: number[] = [],
        high: number[] = [];
      for (let k = 0; k < poly.length; k++) {
        const next = (k + 1) % poly.length;
        const a = poly[k]!,
          b = poly[next]!;
        const da = values[k]! - boundary,
          db = values[next]! - boundary;
        if (da <= 0) low.push(a);
        if (da >= 0) high.push(a);
        if (da * db >= 0) continue;
        const t = da / (da - db);
        low.push(verts.length / 3);
        high.push(verts.length / 3);
        // Preserve the lane paint, shoulder fade and longitudinal markings across the cut.
        for (const [data, size] of attributes)
          for (let j = 0; j < size; j++)
            data.push(data[a * size + j]! * (1 - t) + data[b * size + j]! * t);
      }
      split(low, axis + 1);
      split(high, axis);
      return;
    }
    for (let k = 2; k < poly.length; k++) faces.push(poly[0]!, poly[k - 1]!, poly[k]!);
  }
  const attributes = [
    [verts, 3],
    [colors, 4],
    [uvs, 2],
  ] as const;
  for (let i = columns + 1; i < original; i++)
    if (i % columns) split([i - columns - 1, i - 1, i, i - columns], 0);
  for (let i = 0; i < verts.length; i += 3)
    verts[i + 1] = terrain(verts[i]!, verts[i + 2]!) + 0.005;
  return faces;
}

function gridTriangles(nx: number, nz: number, stride = 1) {
  const triangles = new Uint32Array((nx / stride) * (nz / stride) * 6);
  let offset = 0;
  for (let j = 0; j < nz; j += stride)
    for (let i = 0; i < nx; i += stride) {
      const k = j * (nx + 1) + i,
        b = k + stride * (nx + 1);
      triangles[offset++] = k;
      triangles[offset++] = b;
      triangles[offset++] = b + stride;
      triangles[offset++] = k;
      triangles[offset++] = b + stride;
      triangles[offset++] = k + stride;
    }
  return triangles;
}

// Cut only the cultivated cells. Other parts of the map keep their original index.
function terraceFaces(x: number, z: number, nx: number, nz: number) {
  const cells = new Map<number, Float32Array>();
  let vertices = 0;
  if (x < -7400 && x + nx * 10 > -9800 && z < 400 && z + nz * 10 > -1600) {
    for (let j = 0; j < nz; j++)
      for (let i = 0; i < nx; i++) {
        const cell = terraceCell(x + i * 10, z + j * 10);
        if (!cell) continue;
        cells.set((j * nx + i) * 6, cell);
        vertices += cell.length / 5;
      }
  }
  return { cells, vertices };
}

export function ground(x0: number, z0: number, nx: number, nz: number, step: number, extra = 0) {
  const gridSize = (nx + 1) * (nz + 1);
  const farms = step === 10 ? terraceFaces(x0, z0, nx, nz) : null;
  const positions = new Float32Array((gridSize + extra + (farms?.vertices ?? 0)) * 3);
  const colors = new Float32Array(positions.length);
  const coverage = new Uint8Array(positions.length / 3);
  let triangles = gridTriangles(nx, nz);
  const green = new T.Color("#5f7340"),
    meadow = new T.Color("#a8a556"),
    sand = new T.Color("#7b736c"),
    ash = new T.Color("#5b524d"),
    stone = new T.Color("#685c51"),
    leaf = new T.Color("#4d7a3a"),
    straw = new T.Color("#94835a"),
    brush = new T.Color("#4b4d33"),
    soil = new T.Color("#7a5d42"),
    crop = new T.Color("#3b652e"),
    sprout = new T.Color("#91ad49"),
    ink = new T.Color(),
    c = new T.Color();
  for (let j = 0; j <= nz; j++)
    for (let i = 0; i <= nx; i++) {
      const x = x0 + i * step,
        z = z0 + j * step,
        y = terrain(x, z);
      const k = j * (nx + 1) + i;
      positions[3 * k] = x;
      positions[3 * k + 1] = y;
      positions[3 * k + 2] = z;
      const steep = Math.hypot(terrain(x + 10, z) - y, terrain(x, z + 10) - y) / 10;
      const variation =
        Math.sin(0.013 * x + 0.008 * z) * 0.045 + Math.cos(0.009 * x - 0.026 * z) * 0.06;
      // Bare ash around the active crater; the older cones to the south-west are overgrown.
      const active = Math.hypot(x + 5400, z + 5400);
      const ashen =
        1 - T.MathUtils.smoothstep(active + 160 * Math.sin(0.011 * x + 0.007 * z), 850, 1350);
      const plain = onPlain(x, z, y);
      c.copy(green).lerp(meadow, T.MathUtils.clamp((z + 3400) / 1800 + variation, 0, 1) * 0.7);
      if (z > -1400) c.copy(green).lerp(meadow, 0.28 + 0.14 * Math.sin(x * 0.02 + z * 0.009));
      // Savanna grass thins out into the Sea of Sand.
      const loose = plainSand(x, z, y);
      coverage[k] = Math.round(255 * loose);
      if (plain) c.lerp(sand, loose);
      c.lerp(sand, ashen);
      c.lerp(
        ashen > 0.5 ? ash : stone,
        T.MathUtils.clamp((steep - 0.18) * 1.8, 0, ashen > 0.5 || plain ? 0.92 : 0.4),
      ).multiplyScalar(1 + variation * (plain ? 0.35 : 1));
      // Rain gullies run straight down both cones.
      if (active > 330 && active < 900)
        c.multiplyScalar(
          1 + 0.13 * Math.min(1, steep * 2) * Math.sin(Math.atan2(x + 5400, z + 5400) * 34),
        );
      const batok = Math.hypot(x + 6047, z + 6309);
      if (batok < 680 && y > 668) {
        // Batok's ribs are dry gold with dark scrub in the gullies between them.
        const turn = Math.atan2(x + 6047, z + 6309);
        const rib = Math.sin(turn * 28 + 0.8 * Math.sin(turn * 9));
        const scrubby = T.MathUtils.clamp(0.5 - 0.55 * rib + 5 * variation, 0, 1);
        c.lerp(straw, T.MathUtils.clamp((y - 662) / 70, 0, 0.92))
          .lerp(brush, scrubby * T.MathUtils.clamp((y - 668) / 90, 0, 0.8))
          .multiplyScalar(1 + 0.12 * rib);
      }
      // Vegetable plots around Cemoro Lawang and the villages below Jemplang.
      const land = ngadasLand(x, z);
      if (land === "f") c.lerp(leaf, 0.28);
      if (land === "w" || land === "s" || land === "r") {
        c.lerp(green, 0.56)
          .lerp(brush, 0.25)
          .multiplyScalar(land === "s" ? 0.86 : 0.52 + variation);
      } else if (land === "t") c.lerp(soil, 0.62);
      const farm =
        (cemoroFarmland(x, z) && steep < 0.5) ||
        (z > 400 && z < 1700 && Math.abs(x + 8500) < 800 && steep < 0.5);
      if (farm) {
        const plot = Math.abs(Math.sin(Math.floor(x / 60) * 12.99 + Math.floor(z / 50) * 78.23));
        c.lerp(plot > 0.66 ? leaf : plot > 0.33 ? soil : meadow, 0.5);
      }
      // The canopy gives way to cultivated plots at the villages.
      if (z > -1710 && z < 2210 && x < -8000 && nearRoad(x, z, 30)) {
        const edge = nearRoad(x, z, 13);
        c.lerp(brush, edge ? 0.92 : 0.55).lerp(soil, 0.17 + variation);
        if (!malangVillage(z)) c.multiplyScalar(edge ? 0.46 : 0.72);
      }
      c.toArray(colors, k * 3);
    }
  const geometry = new T.BufferGeometry<Record<string, T.BufferAttribute>>();
  if (farms?.vertices) {
    const beds = new Float32Array(coverage.length * 2);
    const indices = new Uint32Array(triangles.length - 6 * farms.cells.size + farms.vertices);
    let index = 0,
      v = gridSize,
      prev = 0;
    for (const [offset, cell] of farms.cells) {
      indices.set(triangles.subarray(prev, offset), index);
      index += offset - prev;
      prev = offset + 6;
      const base = triangles[offset]!;
      for (let k = 0; k < cell.length; k += 15) {
        const level = (cell[k + 4]! + cell[k + 9]! + cell[k + 14]!) / 3;
        const wall = Math.abs(level - Math.round(level)) > SHELF;
        const shelf = wall ? Math.floor(level) : Math.round(level);
        for (let i = k; i < k + 15; i += 5) {
          const x = cell[i]!,
            y = cell[i + 1]!,
            z = cell[i + 2]!;
          positions[v * 3] = x;
          positions[v * 3 + 1] = y;
          positions[v * 3 + 2] = z;
          indices[index++] = v;
          const w = cell[i + 3]!;
          const t = cell[i + 4]! - shelf - (wall ? 0.5 : 0);
          // Planter coordinates run up the slope, from the outer lip to the next bank.
          beds[v * 2] = t;
          beds[v * 2 + 1] = wall ? -w : w;
          const tone =
            0.5 + 0.27 * Math.sin(shelf * 1.9 + x * 0.019) + 0.23 * Math.sin(z * 0.036 - x * 0.031);
          if (wall)
            c.copy(green)
              .lerp(soil, 0.12 + 0.62 * tone)
              .multiplyScalar(1.04 + 1.5 * t);
          else
            c.copy(crop)
              .lerp(sprout, 0.04 + 0.75 * tone)
              .multiplyScalar(0.78 - 0.27 * t);
          const u = Math.round((x - positions[base * 3]!) / 10),
            d = Math.round((z - positions[base * 3 + 2]!) / 10);
          c.lerp(ink.fromArray(colors, (base + u + d * (nx + 1)) * 3), 1 - w).toArray(
            colors,
            v * 3,
          );
          v++;
        }
      }
    }
    indices.set(triangles.subarray(prev), index);
    triangles = indices;
    geometry.setAttribute("uv", new T.BufferAttribute(beds, 2));
  }
  geometry.setAttribute("position", new T.BufferAttribute(positions, 3));
  geometry.setAttribute("color", new T.BufferAttribute(colors, 3));
  geometry.setAttribute("sandCoverage", new T.BufferAttribute(coverage, 1, true));
  geometry.setIndex(new T.BufferAttribute(triangles, 1));
  geometry.computeVertexNormals();
  return { geometry, positions, triangles };
}

// Keep the entire cultivated bowl in the detailed mesh when visible from Ngadas.
// Its outer rim is uncut, so it still meets the far grid every ten metres.
export function terrainWindow(x: number, z: number) {
  const gardens = x <= -6900 && z >= -2900 && z <= 1100;
  return {
    west: gardens ? -9900 : x - 500,
    east: gardens ? Math.max(x + 1000, -7400) : x + 1000,
    north: gardens ? Math.min(z - 500, -1900) : z - 500,
    south: gardens ? Math.max(z + 1000, 600) : z + 1000,
  };
}

/** Both resolutions share the same vertices so climbing past Dingklik on LOW
 * only changes the index. The detailed tiles fit into a moving opening. */
export function distantGround() {
  const width = 180,
    depth = 270;
  const gridSize = (width + 1) * (depth + 1);
  const extra = (4 * 4000) / 10;
  const { geometry, triangles: full } = ground(-9900, -9900, width, depth, 50, extra);
  const coarse = gridTriangles(width, depth, 2);
  const position = geometry.getAttribute("position");
  const normal = geometry.getAttribute("normal");
  const color = geometry.getAttribute("color");
  const coverage = geometry.getAttribute("sandCoverage");
  const index = new T.Uint16BufferAttribute(full.length + 3 * extra, 1);
  geometry.setIndex(index);

  function focus(x: number, z: number, low: boolean) {
    const stride = low ? 2 : 1,
      step = stride * 50;
    const nx = width / stride,
      nz = depth / stride;
    const triangles = low ? coarse : full;
    const { west, east, north, south } = terrainWindow(x, z);
    const left = (west + 9900) / step,
      right = (east + 9900) / step;
    const top = (north + 9900) / step,
      bottom = (south + 9900) / step;
    if (right <= 0 || left >= nx || bottom <= 0 || top >= nz) return;
    let next = gridSize,
      count = 0,
      cursor = 0;

    // Copy runs of unchanged triangles. Only the cells bordering the opening need a fan.
    function copyUntil(end: number) {
      index.array.set(triangles.subarray(cursor, end), count);
      count += end - cursor;
    }
    function triangle(a: number, b: number, c: number) {
      index.array[count++] = a;
      index.array[count++] = b;
      index.array[count++] = c;
    }
    function stitch(i: number, j: number, side: number) {
      const k = (j * (width + 1) + i) * stride,
        b = k + (width + 1) * stride;
      const corners = [k, b, b + stride, k + stride];
      const a = corners[side]!,
        end = corners[(side + 1) % 4]!,
        opposite = corners[(side + 2) % 4]!;
      let prev = a;
      for (let n = 10; n < step; n += 10) {
        const u = T.MathUtils.lerp(position.getX(a), position.getX(end), n / step);
        const v = T.MathUtils.lerp(position.getZ(a), position.getZ(end), n / step);
        position.setXYZ(next, u, terrain(u, v), v);
        normal.copyAt(next, normal, a);
        color.copyAt(next, color, k);
        coverage.copyAt(next, coverage, k);
        triangle(prev, next, opposite);
        prev = next++;
      }
      triangle(prev, end, opposite);
      triangle(a, opposite, corners[(side + 3) % 4]!);
    }

    for (let j = Math.max(0, top - 1); j <= Math.min(nz - 1, bottom); j++) {
      const across = j < top || j === bottom;
      const start = Math.max(0, across ? left : left - 1);
      const end = Math.min(nx, across ? right : right + 1);
      copyUntil((j * nx + start) * 6);
      cursor = (j * nx + end) * 6;
      if (across) {
        for (let i = start; i < end; i++) stitch(i, j, j < top ? 1 : 3);
      } else {
        if (left > 0) stitch(left - 1, j, 2);
        if (right < nx) stitch(right, j, 0);
      }
    }
    copyUntil(triangles.length);
    geometry.setDrawRange(0, count);
    index.clearUpdateRanges();
    index.addUpdateRange(0, count);
    index.needsUpdate = true;
    for (const attribute of [position, normal, color, coverage]) {
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(
        gridSize * attribute.itemSize,
        (next - gridSize) * attribute.itemSize,
      );
      attribute.needsUpdate = true;
    }
  }
  return { geometry, focus };
}
