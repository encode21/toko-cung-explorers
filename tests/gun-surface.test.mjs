import test from "node:test";
import assert from "node:assert/strict";
import { BoxGeometry, BufferAttribute, Matrix4, PlaneGeometry } from "three";
import { existsSync } from "node:fs";
import { markSurfaces, modelOf } from "../src/game/arena/surface.ts";
import { fields, gunMaps } from "../relay/arena-world.mjs";

function painted(geometry, color) {
  const count = geometry.getAttribute("position").count;
  const data = Float32Array.from({ length: count * 3 }, (_, i) => color[i % 3]);
  return geometry.setAttribute("color", new BufferAttribute(data, 3));
}
const kinds = (geometry) => [...new Set(geometry.getAttribute("surface").array)];

test("a gun map takes its materials from the colliders", () => {
  const bus = fields.downtown.boxes.find((b) => b.kind === "bus");
  const place = new Matrix4().makeTranslation(bus.x, bus.h / 2 + 0.2, bus.z);
  const shape = () => new BoxGeometry(bus.w, bus.h, bus.d);
  const body = painted(shape(), [0.5, 0.1, 0.1]);
  markSurfaces(body, place, "downtown");
  assert.deepEqual(kinds(body), [2], "a bus is metal");
  const window = painted(shape(), [0.013, 0.024, 0.038]);
  markSurfaces(window, place, "downtown");
  assert.deepEqual(kinds(window), [6], "dark blue is glass");
  const road = painted(new PlaneGeometry(4, 4).rotateX(-Math.PI / 2), [0.1, 0.1, 0.1]);
  markSurfaces(road, new Matrix4(), "downtown");
  assert.deepEqual(kinds(road), [1], "the road is asphalt");
});

test("every map a room can pick has a model, at every team size", () => {
  for (const { id } of gunMaps)
    for (const size of [0, 1, 2, 3, 4, 5])
      assert.ok(existsSync("public" + modelOf(id, size).split("?")[0]), id + size);
});
