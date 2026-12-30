import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { distantGround, ground, terrainWindow, paveRoad } from "../src/game/bromo/ground.ts";
import { ngadasBeds, ngadasLand } from "../src/game/bromo/ngadas.ts";
import { nearRoad, setHeightData, terrain } from "../src/game/bromo/model.ts";

const heightData = readFileSync(
  new URL("../public/assets/bromo/height.bin", import.meta.url),
).buffer;
setHeightData(heightData);

test("the asphalt beside Malang arrivals follows the walking and tyre surface across the slope", () => {
  const verts = [-8509, 0, 2256, -8492, 0, 2256, -8509, 0, 2265, -8492, 0, 2265];
  const uvs = [0, 0, 17, 0, 0, 9, 17, 9];
  const colors = new Array(16).fill(1);
  const faces = paveRoad(verts, colors, uvs, 2);
  let area = 0;
  for (let i = 0; i < faces.length; i += 3) {
    const [a, b, c] = faces.slice(i, i + 3).map((index) => index * 3);
    const center = (axis) => (verts[a + axis] + verts[b + axis] + verts[c + axis]) / 3;
    const gap = center(1) - terrain(center(0), center(2));
    assert.ok(gap > 0.002 && gap < 0.01, `surface gap ${gap} m`);
    area +=
      ((verts[b + 2] - verts[a + 2]) * (verts[c] - verts[a]) -
        (verts[b] - verts[a]) * (verts[c + 2] - verts[a + 2])) /
      2;
  }
  assert.ok(Math.abs(area - 17 * 9) < 1e-6);
  assert.equal(colors.length, (verts.length / 3) * 4);
  for (let i = 0; i < verts.length / 3; i++) {
    assert.ok(Math.abs(uvs[2 * i] - (verts[3 * i] + 8509)) < 1e-6);
    assert.ok(Math.abs(uvs[2 * i + 1] - (verts[3 * i + 2] - 2256)) < 1e-6);
  }
});

test("Ngadas fields continue on the distant hills and leave the road and sand plain clear", () => {
  assert.equal(ngadasLand(-8870, -810), "v");
  assert.equal(ngadasLand(-8750, -1010), "f");
  assert.equal(ngadasLand(-9380, -900), "w");
  assert.equal(ngadasLand(-8630, -1130), "r");
  assert.equal(ngadasLand(-8240, -1250), "t");
  const raw = new Uint16Array(heightData);
  let planted = 0;
  for (let x = -8900; x <= -8400; x += 10)
    for (let z = -900; z <= -400; z += 10) {
      const original = raw[((z + 9900) / 10) * 901 + (x + 9900) / 10] / 50;
      const delta = Math.abs(terrain(x, z) - original);
      if (nearRoad(x, z, 18) || ngadasLand(x, z) !== "f") assert(delta < 0.001);
      if (delta > 0.02) planted++;
    }
  assert(planted > 700 && planted < 1500);
  assert.equal(terrain(-5400, -5400), raw[450 * 901 + 450] / 50);
});

test("Ngadas shelves and earth banks are cut into the visible and walkable surface", () => {
  const { geometry, positions, triangles } = ground(-8400, -900, 50, 50, 10);
  assert.equal(geometry.index.array, triangles);
  assert.equal(geometry.getAttribute("position").array, positions);
  const normal = geometry.getAttribute("normal");
  let shelves = 0,
    banks = 0,
    area = 0;
  for (let k = 0; k < triangles.length; k += 3) {
    const a = triangles[k] * 3,
      b = triangles[k + 1] * 3,
      c = triangles[k + 2] * 3;
    const center = (axis) => (positions[a + axis] + positions[b + axis] + positions[c + axis]) / 3;
    const twice =
      (positions[b + 2] - positions[a + 2]) * (positions[c] - positions[a]) -
      (positions[b] - positions[a]) * (positions[c + 2] - positions[a + 2]);
    assert(twice > 0);
    area += twice / 2;
    assert(Math.abs(terrain(center(0), center(2)) - center(1)) < 0.001);
    if (triangles[k] < 51 * 51) continue;
    const up = normal.getY(triangles[k]);
    if (up > 0.995) shelves++;
    if (up < 0.78) banks++;
  }
  assert(Math.abs(area - 500 * 500) < 0.001);
  assert(shelves > 1000 && banks > 1000);
  geometry.dispose();
});

test("Ngadas crops stand on the planting shelves and clear of the road", () => {
  const rows = ngadasBeds(-8880, -960);
  assert(rows.length > 100);
  for (const {
    p: [x, y, z],
  } of rows) {
    assert.equal(ngadasLand(x, z), "f");
    assert(!nearRoad(x, z, 15));
    assert(Math.abs(y + 0.07 - terrain(x, z)) < 0.001);
  }
});

test("the far grid reuses its buffers and meets the 10 m tiles across Bromo", () => {
  const { geometry, focus } = distantGround();
  const position = geometry.getAttribute("position");
  const index = geometry.index;
  // Ngadas, Jemplang, both sides of the detail switch above Dingklik, and the map edges.
  for (const [x, z, low] of [
    [-8900, -900, false],
    [-8900, -1900, true],
    [-6900, 1100, true],
    [-6900, -2900, false],
    [-7400, -8400, true],
    [-7400, -8900, false],
    [-9900, -9900, false],
    [-1400, 3100, true],
    [-8900, -900, false],
  ]) {
    focus(x, z, low);
    assert.equal(geometry.index, index);
    assert.equal(geometry.getAttribute("position"), position);
    const { west, east, north, south } = terrainWindow(x, z);
    if (x === -8900) assert(west <= -9800 && east >= -7400 && north <= -1600 && south >= 400);
    const left = Math.max(-9900, west),
      right = Math.min(-900, east);
    const top = Math.max(-9900, north),
      bottom = Math.min(3600, south);
    const rim = new Set();
    let area = 0;
    for (let i = 0; i < geometry.drawRange.count; i += 3) {
      const a = index.getX(i),
        b = index.getX(i + 1),
        c = index.getX(i + 2);
      const ax = position.getX(a),
        az = position.getZ(a);
      const bx = position.getX(b),
        bz = position.getZ(b);
      const cx = position.getX(c),
        cz = position.getZ(c);
      const twice = (bz - az) * (cx - ax) - (bx - ax) * (cz - az);
      assert.ok(twice > 0, "all triangles face up");
      area += twice / 2;
      const u = (ax + bx + cx) / 3,
        v = (az + bz + cz) / 3;
      assert.ok(u <= left || u >= right || v <= top || v >= bottom, "no overlap");
      for (const k of [a, b, c]) {
        const px = position.getX(k),
          pz = position.getZ(k);
        if (px < left || px > right || pz < top || pz > bottom) continue;
        assert.equal(position.getY(k), Math.fround(terrain(px, pz)));
        rim.add(px + "/" + pz);
      }
    }
    assert.equal(area, 9000 * 13500 - (right - left) * (bottom - top));
    for (let u = left; u <= right; u += 10) {
      if (top > -9900) assert.ok(rim.has(u + "/" + top));
      if (bottom < 3600) assert.ok(rim.has(u + "/" + bottom));
    }
    for (let v = top; v <= bottom; v += 10) {
      if (left > -9900) assert.ok(rim.has(left + "/" + v));
      if (right < -900) assert.ok(rim.has(right + "/" + v));
    }
  }
  geometry.dispose();
});

test("the visible tile and its Rapier collider share the terrain's NW-SE triangles", () => {
  const tile = ground(-7400, -8400, 50, 50, 10);
  assert.equal(tile.geometry.index.array, tile.triangles);
  assert.equal(tile.geometry.getAttribute("position").array, tile.positions);
  assert.equal(tile.triangles.length, 50 * 50 * 6);
  assert.deepEqual([...tile.triangles.subarray(0, 6)], [0, 51, 52, 0, 52, 1]);
  tile.geometry.dispose();
});
