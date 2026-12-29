import assert from "node:assert/strict";
import test from "node:test";
import RAPIER from "@dimforge/rapier3d-compat";
import { createNearColliders } from "../src/game/world/near-colliders.ts";

test("only nearby city walls stay solid and a teleport waits for its destination", async () => {
  await RAPIER.init();
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
  const box = (x, half = 2) =>
    world.createCollider(RAPIER.ColliderDesc.cuboid(half, 2, 2).setTranslation(x, 0, 0), body);
  const near = box(10);
  const far = box(500);
  // The centre is distant, but one end of the long ground slab is under the player.
  const ground = box(-300, 300);
  const solid = (x) =>
    !!world.intersectionWithShape(
      { x, y: 0, z: 0 },
      { x: 0, y: 0, z: 0, w: 1 },
      new RAPIER.Ball(0.3),
    );
  const colliders = createNearColliders();
  const step = () => {
    world.step();
    colliders.stepped();
  };
  colliders.add(body);
  colliders.update([0, 0, 0]);
  step();
  assert.equal(colliders.update([0, 0, 0]), true);
  step();
  assert.deepEqual(
    [near, far, ground].map((c) => c.isEnabled()),
    [true, false, true],
  );
  assert.equal(solid(500), false);

  assert.equal(colliders.update([500, 0, 0]), false, "walls are not solid before a step");
  step();
  assert.equal(colliders.update([500, 0, 0]), true);
  assert.equal(solid(500), true);
  assert.equal(near.isEnabled(), false);

  // Driving towards a wall always finds it solid long before contact.
  for (let x = 500; x > 14; x -= 2) {
    colliders.update([x, 0, 0]);
    step();
    if (x < 110) assert.equal(near.isEnabled(), true);
  }
  assert.equal(solid(10), true);
  colliders.remove(body);
  world.free();
});
