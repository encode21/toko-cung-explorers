import assert from "node:assert/strict";
import test from "node:test";
import { Box3 } from "three";
import { BedMesh } from "../src/game/home/bed-mesh.ts";
import { bedModels } from "../src/game/home/bed-parts.ts";
import { HOME_ITEMS } from "../src/game/home/design.ts";

test("shop bed geometry fits its placement box and stays within the triangle budget", () => {
  const beds = HOME_ITEMS.filter((item) => item.sleepHeight);
  assert.deepEqual(Object.keys(bedModels).sort(), beds.map((item) => item.id).sort());
  for (const item of beds) {
    const mesh = new BedMesh(item.sleepHeight);
    bedModels[item.id](mesh);
    const bounds = new Box3();
    let triangles = 0;
    for (const part of [mesh, mesh.glass]) {
      if (part.empty) continue;
      const geometry = part.finish();
      for (const name of ["position", "normal", "color"]) {
        const attribute = geometry.getAttribute(name);
        assert.equal(attribute.count, geometry.getAttribute("position").count, item.id);
        assert.ok(attribute.array.every(Number.isFinite), item.id + " " + name);
      }
      triangles += geometry.index.count / 3;
      geometry.computeBoundingBox();
      bounds.union(geometry.boundingBox);
      geometry.dispose();
    }
    const [width, depth, height] = item.size;
    const { min, max } = bounds;
    const tolerance = 0.001;
    assert.ok(Math.max(-min.x, max.x) <= width / 2 + tolerance, item.id + " width");
    assert.ok(Math.max(-min.z, max.z) <= depth / 2 + tolerance, item.id + " depth");
    assert.ok(Math.abs(min.y) <= tolerance, item.id + " ground");
    assert.ok(max.y <= height + tolerance && max.y >= item.sleepHeight, item.id + " height");
    assert.ok(triangles > 0 && triangles <= 5000, item.id + " triangles " + triangles);
  }
});
