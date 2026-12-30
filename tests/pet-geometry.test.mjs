import assert from "node:assert/strict";
import { test } from "node:test";
import { BufferAttribute, SphereGeometry } from "three";
import { optimizeGeometry, prepare, sourceIndices } from "../scripts/pets/geometry.mjs";
import { safariRig } from "../src/game/pets/safari.ts";

await prepare();

// Check actual surface connectivity including seams split by UVs or normals.
// Some pieces intentionally have open cuffs or separate double-sided faces.
function edges(g) {
  const positions = new Map(),
    edges = new Map();
  const p = g.attributes.position;
  const remap = Array.from({ length: p.count }, (_, i) => {
    const key = [p.getX(i), p.getY(i), p.getZ(i)].map((x) => Math.round(x * 1e7)).join(",");
    if (!positions.has(key)) positions.set(key, positions.size);
    return positions.get(key);
  });
  const indices = g.index.array;
  for (let i = 0; i < indices.length; i += 3)
    for (let k = 0; k < 3; k++) {
      const a = remap[indices[i + k]],
        b = remap[indices[i + ((k + 1) % 3)]];
      assert.notEqual(a, b);
      const key = Math.min(a, b) * p.count + Math.max(a, b);
      edges.set(key, (edges.get(key) ?? 0) + 1);
    }
  return Array.from(edges.values())
    .filter((count) => count !== 2)
    .sort();
}

function checkStreams(source, output) {
  assert.notEqual(source, output);
  const remap = sourceIndices(output);
  assert.equal(remap.length, output.attributes.position.count);
  assert.deepEqual(Object.keys(output.attributes), Object.keys(source.attributes));
  for (const [name, attr] of Object.entries(output.attributes)) {
    const input = source.attributes[name];
    assert.notEqual(attr.array, input.array);
    assert.equal(attr.normalized, input.normalized);
    assert.equal(attr.array.constructor, input.array.constructor);
    assert.equal(attr.count, remap.length);
    for (let i = 0; i < attr.count; i++)
      for (let k = 0; k < attr.itemSize; k++) {
        assert.equal(attr.getComponent(i, k), input.getComponent(remap[i], k), name);
      }
  }
}

test("Gorilla at every age keeps seams, pad extents and skin streams within all three triangle budgets", () => {
  for (const stage of [0, 1, 2, 3]) {
    const rig = safariRig("gorila", stage, false, false, 1);
    try {
      const levels = [0.78, 0.29, 0.095];
      const totals = [0, 0, 0];
      rig.root.traverse((obj) => {
        if (!obj.isMesh) return;
        const g = obj.geometry;
        const topology = edges(g);
        g.computeBoundingBox();
        for (const [index, ratio] of levels.entries()) {
          const lod = optimizeGeometry(g, ratio);
          checkStreams(g, lod);
          assert.deepEqual(edges(lod), topology, obj.name);
          lod.computeBoundingBox();
          assert.ok(lod.boundingBox.min.distanceTo(g.boundingBox.min) < 1e-6);
          assert.ok(lod.boundingBox.max.distanceTo(g.boundingBox.max) < 1e-6);
          totals[index] += lod.index.count / 3;
        }
      });
      assert.ok(totals[0] >= 15000 && totals[0] <= 20000);
      assert.ok(totals[1] >= 6000 && totals[1] <= 8000);
      assert.ok(totals[2] >= 1500 && totals[2] <= 3000);
    } finally {
      rig.dispose();
    }
  }
});

test("texture seams, normalized coat colours, material groups and paint indices survive welding", () => {
  const g = new SphereGeometry(1, 32, 24).toNonIndexed();
  const count = g.attributes.position.count;
  const color = new Uint8Array(count * 3);
  color.fill(120, 0, (count * 3) / 2);
  color.fill(255, (count * 3) / 2);
  g.setAttribute("color", new BufferAttribute(color, 3, true));
  g.setAttribute("alternate", new BufferAttribute(color.slice().reverse(), 3, true));
  g.addGroup(0, count / 2, 2);
  g.addGroup(count / 2, count / 2, 1);
  const lod = optimizeGeometry(g, 0.35);
  checkStreams(g, lod);
  assert.equal(g.index, null);
  assert.ok(lod.index.count < count * 0.5);
  assert.equal(lod.groups[0].count + lod.groups[1].count, lod.index.count);
  for (const { start, count, materialIndex } of lod.groups)
    for (const index of lod.index.array.subarray(start, start + count))
      assert.equal(lod.attributes.color.array[3 * index], materialIndex === 2 ? 120 : 255);
});
