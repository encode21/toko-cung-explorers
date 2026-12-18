import test from "node:test";
import assert from "node:assert/strict";
import { windowFlowers } from "../src/game/kebun/plant-geometry.ts";
import { crateCenters, marketProduce } from "../src/game/kebun/market-produce.ts";
import { rearWidth, windowOffset } from "../src/game/kebun/homestead.ts";

function checkGeometry(mesh) {
  const { position, normal, color } = mesh.attributes;
  for (const attr of [position, normal, color]) {
    assert.equal(attr.count, position.count);
    assert.ok(attr.array.every(Number.isFinite));
  }
  assert.ok(mesh.index.array.every((i) => i < position.count));
  mesh.computeBoundingBox();
  return mesh.boundingBox;
}

test("Market produce fills the four crates while keeping the vendor and walkway clear", () => {
  const mesh = marketProduce();
  const { min, max } = checkGeometry(mesh);
  assert.ok(min.y >= 0.88 && max.y < 2.5 && max.z < 1.79);
  const { position } = mesh.attributes;
  const full = new Set();
  for (let i = 0; i < position.count; i++) {
    if (position.getZ(i) < 0.9 || position.getY(i) > 1.8) continue;
    const x = position.getX(i);
    assert.ok(Math.abs(x) > 0.74 && Math.abs(x) < 3.1);
    if (position.getY(i) > 1.25) {
      const bin = crateCenters.find((cx) => Math.abs(x - cx) < 0.48);
      if (bin !== undefined) full.add(bin);
    }
  }
  assert.equal(full.size, 4);
});

test("Both window arrangements fit beside the rear door at every house level", () => {
  for (const warm of [false, true]) {
    const { min, max } = checkGeometry(windowFlowers(warm));
    const halfWidth = Math.max(-min.x, max.x);
    for (let level = 1; level <= 5; level++) {
      const offset = windowOffset(level);
      assert.ok(offset - halfWidth > 0.96 && offset + halfWidth < rearWidth(level) / 2);
    }
    assert.ok(0.65 + max.y < 1.64 && 0.65 + min.y > 0.14);
  }
});
