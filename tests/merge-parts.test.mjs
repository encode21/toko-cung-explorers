import assert from "node:assert/strict";
import test from "node:test";
import { BoxGeometry, Color, Object3D } from "three";
import { mergeParts } from "../src/game/assets/merge-parts.ts";

test("baking traffic parts preserves face order, transformed normals and shared source shapes", () => {
  const box = new BoxGeometry();
  const flat = box.toNonIndexed().deleteAttribute("normal");
  const parts = [
    { shape: box, p: [2, 0, 0], s: [3, 1, 0.5], ry: 0.4, color: "#aabbcc" },
    { shape: flat, p: [0, 2, 1], s: [0.2, 2, 1], rx: -0.7, color: "#123456" },
    { shape: box, p: [0, 0, 1], s: [1, 1, 1], rz: 0.5, color: "#abcdef" },
  ];
  const original = box.attributes.position.array.slice();
  const merged = mergeParts(parts, (p) => p.shape);
  assert.equal(merged.index, null);
  assert.deepEqual(Object.keys(merged.attributes), ["position", "normal", "color"]);
  let offset = 0;
  for (const part of parts) {
    const pose = new Object3D();
    pose.position.set(...part.p);
    pose.scale.set(...part.s);
    pose.rotation.set(part.rx ?? 0, part.ry ?? 0, part.rz ?? 0);
    pose.updateMatrix();
    const expected = part.shape.index ? part.shape.toNonIndexed() : part.shape.clone();
    if (!expected.hasAttribute("normal")) expected.computeVertexNormals();
    expected.applyMatrix4(pose.matrix);
    const count = expected.attributes.position.count;
    const colors = new Float32Array(count * 3);
    const color = new Color(part.color);
    for (let j = 0; j < count; j++) color.toArray(colors, j * 3);
    const slice = (key) => merged.attributes[key].array.slice(offset, offset + count * 3);
    assert.deepEqual(slice("position"), expected.attributes.position.array);
    assert.deepEqual(slice("normal"), expected.attributes.normal.array);
    assert.deepEqual(slice("color"), colors);
    offset += count * 3;
  }
  assert.equal(merged.attributes.position.array.length, offset);
  assert.deepEqual(box.attributes.position.array, original);
  assert.ok(box.index && box.attributes.uv);
  assert.equal(flat.hasAttribute("normal"), false);
});
