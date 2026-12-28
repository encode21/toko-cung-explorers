import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { distantGround, ground } from "../src/game/bromo/ground.ts";
import { setHeightData, terrain } from "../src/game/bromo/model.ts";

setHeightData(readFileSync(new URL("../public/assets/bromo/height.bin", import.meta.url)).buffer);

test("the far grid reuses its buffers and meets the 10 m tiles across Bromo", () => {
  const { geometry, focus } = distantGround();
  const position = geometry.getAttribute("position");
  const index = geometry.index;
  // Ngadas, Jemplang, both sides of the detail switch above Dingklik, and the map edges.
  for (const [x, z, low] of [
    [-8900, -900, false],
    [-8900, -1900, true],
    [-7400, -8400, true],
    [-7400, -8900, false],
    [-9900, -9900, false],
    [-1400, 3100, true],
    [-8900, -900, false],
  ]) {
    focus(x, z, low);
    assert.equal(geometry.index, index);
    assert.equal(geometry.getAttribute("position"), position);
    const left = Math.max(-9900, x - 500),
      right = Math.min(-900, x + 1000);
    const top = Math.max(-9900, z - 500),
      bottom = Math.min(3600, z + 1000);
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
