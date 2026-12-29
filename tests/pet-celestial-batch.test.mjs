import assert from "node:assert/strict";
import test from "node:test";
import { Group, Vector3 } from "three";
import { createCelestialBatch } from "../src/game/pets/celestial-batch.ts";
import { limits } from "../src/game/pets/celestial-config.ts";

test("sprites and ribbons reuse one draw, respect each tier and clear stale effects", () => {
  const batch = createCelestialBatch();
  const { stats, mesh } = batch;
  const pos = mesh.geometry.getAttribute("position");
  const a = new Vector3(0, 0.01, 0),
    b = new Vector3(1, 1, 1);
  const normal = new Vector3(0.1, 1, 0.05).normalize();
  for (const tier of [2, 1, 0, 2]) {
    batch.begin(tier);
    for (let i = 0; i < 100; i++) {
      batch.sprite("rune", a, 0.4, 0.4, 0xffffff, 0.5, 0.3, normal);
      batch.ribbon(a, b, 0.3, 0x6daaff, 0.5);
    }
    batch.end();
    assert.equal(batch.stats, stats);
    assert.deepEqual(stats, {
      sprites: limits[tier].sprites,
      segments: limits[tier].segments,
      calls: 1,
    });
    assert.equal(mesh.geometry.drawRange.count, 6 * (stats.sprites + stats.segments));
    assert.equal(mesh.geometry.getAttribute("position"), pos);
    assert.ok(pos.array.every(Number.isFinite));
    // Every corner of the first ground decal stays in the contact plane.
    for (let i = 0; i < 4; i++)
      assert.ok(Math.abs(new Vector3().fromBufferAttribute(pos, i).sub(a).dot(normal)) < 1e-6);
  }
  batch.begin(0);
  batch.end();
  assert.equal(stats.calls, 0);
  assert.equal(mesh.visible, false);
  assert.equal(mesh.geometry.drawRange.count, 0);
  batch.dispose();
});

test("50 overlapping batch lifecycles release the shared atlas only after its last user", () => {
  const scene = new Group();
  let released = 0;
  for (let i = 0; i < 50; i++) {
    const a = createCelestialBatch(),
      b = createCelestialBatch();
    scene.add(a.mesh, b.mesh);
    const shared = a.mesh.material.uniforms.atlas.value;
    assert.equal(shared, b.mesh.material.uniforms.atlas.value);
    shared.addEventListener("dispose", () => released++);
    a.dispose();
    a.dispose();
    assert.equal(released, i);
    b.dispose();
    assert.equal(released, i + 1);
    assert.equal(scene.children.length, 0);
  }
});
