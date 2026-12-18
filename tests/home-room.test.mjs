import test from "node:test";
import assert from "node:assert/strict";
import RAPIER from "@dimforge/rapier3d-compat";
import {
  homeRoom,
  HOME_ORIGIN,
  HOME_SPOTS,
  homeWorld,
  insideHomeBounds,
  nearHomeSpot,
} from "../src/game/home/model.ts";
import { loftLayout, stairVelocity } from "../src/game/home/loft.ts";
import { WALK_SPEED, RUN_SPEED, WORLD_GRAVITY } from "../src/game/player/movement.ts";

test("five room footprints and ceilings grow, with wall actions on the current shell", () => {
  let previous = { w: 0, d: 0, h: 0 };
  for (let level = 1; level <= 5; level++) {
    const room = homeRoom(level);
    for (const key of ["w", "d", "h"]) assert.ok(room[key] > previous[key]);
    assert.equal(room.door[1], room.d / 2 - 0.6);
    assert.equal(room.window[1], -room.d / 2 + 0.6);
    assert.equal(!!room.loft, level >= 4);
    assert.ok(insideHomeBounds(homeWorld(HOME_SPOTS.spawn), room));
    if (room.loft) {
      assert.ok(room.h - room.loft.y > 4);
      for (const spot of [room.window, HOME_SPOTS.box, room.door]) {
        const p = homeWorld(spot);
        assert.equal(nearHomeSpot(p, spot), true);
        p[1] += room.loft.y;
        assert.equal(nearHomeSpot(p, spot), false, "no interaction through mezzanine");
      }
    }
    previous = room;
  }
  assert.equal(homeRoom(0), homeRoom(1));
  assert.equal(homeRoom(6), homeRoom(5));
  assert.ok(!insideHomeBounds(homeWorld(homeRoom(5).door), homeRoom(1)));
});

await RAPIER.init();
for (const level of [4, 5]) {
  for (const hz of [30, 60]) {
    test(`level ${level} stairs support walking and running up and down at ${hz} Hz`, (t) => {
      const { w, d, loft } = homeRoom(level);
      const { ramp, colliders } = loftLayout(w, d, loft);
      const [x, , z] = HOME_ORIGIN;
      const world = new RAPIER.World({ x: 0, y: WORLD_GRAVITY, z: 0 });
      t.after(() => world.free());
      world.timestep = 1 / hz;
      const stage = world.createRigidBody(
        RAPIER.RigidBodyDesc.fixed().setTranslation(...HOME_ORIGIN),
      );
      const shape = RAPIER.ColliderDesc;
      const stairs = world.createCollider(shape.convexHull(ramp).setFriction(0.95), stage);
      world.createCollider(shape.cuboid(w / 2, 0.05, d / 2).setTranslation(0, -0.05, 0), stage);
      for (const { args, position, rotation } of colliders) {
        const desc = shape.cuboid(...args).setTranslation(...position);
        if (rotation)
          desc.setRotation({
            x: Math.sin(rotation[0] / 2),
            y: 0,
            z: 0,
            w: Math.cos(rotation[0] / 2),
          });
        world.createCollider(desc, stage);
      }
      // Start a metre before the bottom step and cross the balustrade opening in both directions.
      const actor = world.createRigidBody(
        RAPIER.RigidBodyDesc.dynamic()
          .lockRotations()
          .setTranslation(x + loft.stairsX, 0.83, z + loft.bottomZ + 1)
          .setCcdEnabled(true),
      );
      world.createCollider(shape.capsule(0.45, 0.38), actor);
      world.step();
      for (const speed of [WALK_SPEED, RUN_SPEED]) {
        for (const dir of [-1, 1]) {
          const target = z + (dir < 0 ? loft.frontZ - 1.5 : loft.bottomZ + 1);
          for (let tick = 0; tick < 6 * hz; tick++) {
            const p = actor.translation();
            if ((p.z - target) * dir >= 0) break;
            const hit = world.castRay(
              new RAPIER.Ray(p, { x: 0, y: -1, z: 0 }),
              1.03,
              true,
              RAPIER.QueryFilterFlags.ONLY_FIXED,
            );
            const vy =
              hit?.collider === stairs
                ? stairVelocity(loft, p.y - 0.83, dir * speed, world.timestep)
                : actor.linvel().y;
            actor.setLinvel({ x: 0, y: vy, z: dir * speed }, true);
            world.step();
            assert.ok(
              actor.translation().y < loft.y + 0.93,
              "the crest does not launch the avatar",
            );
          }
          const p = actor.translation();
          assert.ok((p.z - target) * dir >= 0, "unobstructed stairs");
          assert.ok(
            Math.abs(p.y - 0.83 - (dir < 0 ? loft.y : 0)) < 0.04,
            "standing on the destination floor",
          );
        }
      }
    });
  }
}
