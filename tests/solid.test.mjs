import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import R from "@dimforge/rapier3d-compat";
import { setSolid } from "../src/game/physics/solid.ts";

test("a car removed from the road no longer blocks the bus query, and blocks again on return", async () => {
  await R.init();
  const world = new R.World({ x: 0, y: 0, z: 0 });
  const car = world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased());
  world.createCollider(R.ColliderDesc.cuboid(0.9, 0.7, 2), car);
  const blocked = () => {
    world.step();
    return !!world.intersectionWithShape(
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: 0, w: 1 },
      new R.Cuboid(1.4, 1.4, 5.65),
      R.QueryFilterFlags.EXCLUDE_SENSORS,
    );
  };
  assert.equal(blocked(), true);
  setSolid(car, false);
  assert.equal(blocked(), false);
  setSolid(car, true);
  assert.equal(blocked(), true);
});

test("a hidden kulakan truck or bus never keeps an invisible body on the road", () => {
  for (const file of ["warung/KulakanDeliveryScene.tsx", "world/BusCollider.tsx"]) {
    const source = readFileSync(new URL(`../src/game/${file}`, import.meta.url), "utf8");
    assert.match(source, /setSolid\(/, file);
    assert.doesNotMatch(source, /\.setEnabled\(/, file);
  }
});
