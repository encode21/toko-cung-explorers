import test from "node:test";
import assert from "node:assert/strict";
import { Box3 } from "three";
import { BUILTINS, HOME_ITEMS, placementIssue } from "../src/game/home/design.ts";
import { editView } from "../src/game/home/edit-view.ts";
import { FurnitureMesh } from "../src/game/home/furniture-mesh.ts";
import { petModels } from "../src/game/home/pet-models.ts";

test("the Pet shop offers floor models sized for their saved placement", () => {
  const items = HOME_ITEMS.filter((i) => i.category === "pet");
  assert.deepEqual(Object.keys(petModels).sort(), items.map((i) => i.id).sort());
  assert.deepEqual(
    ["petBeds", "petTubs", "petPens"].map(
      (section) => items.filter((i) => i.section === section).length,
    ),
    [10, 10, 12],
  );
  for (const item of items) {
    assert.equal(item.mount, "floor");
    assert.ok(item.price > 0 && !item.sleepHeight && !item.rug);
    assert.equal(!!item.penSize && item.penInset > 0, item.section === "petPens");
    const mesh = new FurnitureMesh();
    petModels[item.id](mesh);
    const bounds = new Box3();
    let triangles = 0;
    for (const part of [mesh, mesh.glass]) {
      if (part.empty) continue;
      const geometry = part.finish();
      for (const attr of Object.values(geometry.attributes))
        assert.ok(attr.array.every(Number.isFinite), item.id);
      triangles += geometry.index.count / 3;
      geometry.computeBoundingBox();
      bounds.union(geometry.boundingBox);
      geometry.dispose();
    }
    const { min, max } = bounds;
    const [w, d, h] = item.size;
    assert.ok(triangles > 0 && triangles <= 5000, item.id);
    assert.ok(Math.abs(min.y) < 0.001 && max.y <= h + 0.001, item.id);
    assert.ok(
      Math.max(-min.x, max.x) <= w / 2 + 0.001 && Math.max(-min.z, max.z) <= d / 2 + 0.001,
      item.id,
    );
  }
});

function piece(itemId, x = -1.2, rotation = 0) {
  return { id: itemId, itemId, x, z: 2.8, rotation, floor: 0 };
}

test("beds and tubs fit inside a pet pen in either order, keeping the rails clear", () => {
  const pen = piece("petpagaralam3"),
    bed = piece("petbunga", -1.75),
    tub = piece("petbakkeramik", -0.65, 1);
  for (const p of [pen, bed, tub])
    assert.equal(placementIssue(p, 1, [...BUILTINS, pen, bed, tub]), "");
  for (const bad of [
    { ...bed, x: -2.2 },
    { ...tub, x: -0.6, rotation: 0 },
    piece("petpagarlucu1"),
    piece("kantin"),
  ]) {
    assert.match(placementIssue(bad, 1, [pen]), /bertumpuk/);
    assert.match(placementIssue(pen, 1, [bad]), /bertumpuk/);
  }
  assert.match(placementIssue(piece("petpersik"), 1, [pen, bed]), /bertumpuk/);
  assert.equal(placementIssue({ ...pen, floor: 1, z: -6 }, 4, [{ ...bed, z: -6 }]), "");
  const view = editView(1, 0, {
    left: 0,
    top: 0,
    width: 844,
    height: 390,
    canvasWidth: 844,
    x: -1.2,
    z: 2.8,
    y: 0.3,
    yaw: 0,
    pitch: 0.95,
    zoom: 1,
  });
  for (const p of [bed, tub, pen]) assert.equal(view.hit(...view.center(p), [bed, tub, pen]), p);
});
