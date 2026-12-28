import assert from "node:assert/strict";
import test from "node:test";
import RAPIER from "@dimforge/rapier3d-compat";
import { DECK_Y, SERIBU_DECK_PANELS, SERIBU_SEA, SUITE_BASIN } from "../src/game/seribu/model.ts";
import {
  shouldSwim,
  SWIM_SPEED,
  swimVerticalVelocity,
  waterAt,
} from "../src/game/swimming/model.ts";
import { coastalSpot } from "../src/game/fishing/coast.ts";

import {
  CRATER_RISE_LIMIT,
  CRATER_SUPPORT_MARGIN,
  craterStairVelocity,
} from "../src/game/bromo/crater.ts";
import { WALK_SPEED, WORLD_GRAVITY } from "../src/game/player/movement.ts";

await RAPIER.init();
const { minX, maxX, minZ, maxZ, vertices, indices, surface, bottom } = SUITE_BASIN;
const x = (minX + maxX) / 2,
  z = (minZ + maxZ) / 2;

test("Suite Senja keeps its private pool above the sea and away from fishing", () => {
  assert.ok(bottom > SERIBU_SEA && surface < DECK_Y);
  const pool = waterAt(x, z);
  assert.equal(pool.surface, surface);
  assert.ok(shouldSwim(pool, pool.floor, false));
  assert.equal(coastalSpot([x, DECK_Y + 0.83, z]), null);
  assert.equal(waterAt(maxX + 1, z).surface, SERIBU_SEA);
});

for (const analog of [0.25, 1])
  for (const hz of [30, 40, 60])
    test(analog * 100 + "% walk in, swim and climb out on both sides at " + hz + " Hz", (t) => {
      const world = new RAPIER.World({ x: 0, y: WORLD_GRAVITY, z: 0 });
      t.after(() => world.free());
      world.timestep = 1 / hz;
      const basin = world.createCollider(
        RAPIER.ColliderDesc.trimesh(vertices, indices).setFriction(0.15),
      );
      for (const p of SERIBU_DECK_PANELS)
        world.createCollider(
          RAPIER.ColliderDesc.cuboid(p.width / 2, 0.13, p.depth / 2).setTranslation(
            p.x,
            DECK_Y - 0.13,
            p.z,
          ),
        );
      const body = world.createRigidBody(
        RAPIER.RigidBodyDesc.dynamic()
          .setTranslation(x, DECK_Y + 0.84, minZ - 1)
          .lockRotations()
          .setCanSleep(false)
          .setCcdEnabled(true),
      );
      world.createCollider(RAPIER.ColliderDesc.capsule(0.45, 0.38), body);
      let swimming = false;
      for (const target of [maxZ + 1, minZ - 1]) {
        let crossed = false;
        for (let i = 0; i < 20 * hz; i++) {
          const p = body.translation();
          const distance = target - p.z;
          if (Math.abs(distance) < 0.1) break;
          const water = waterAt(p.x, p.z);
          swimming = shouldSwim(water, p.y - 0.83, swimming);
          crossed ||= swimming;
          body.setGravityScale(swimming ? 0 : 1, true);
          const floor = world.castRayAndGetNormal(
            new RAPIER.Ray(p, { x: 0, y: -1, z: 0 }),
            0.83 + CRATER_SUPPORT_MARGIN,
            true,
            RAPIER.QueryFilterFlags.ONLY_FIXED,
          );
          const speed = swimming
            ? SWIM_SPEED
            : WALK_SPEED * (water && p.y - 0.83 < water.surface - 0.1 ? 0.7 : 1);
          const move = { x: 0, y: body.linvel().y, z: Math.sign(distance) * speed * analog };
          if (swimming) move.y = swimVerticalVelocity(p.y, water.surface, move.y, world.timestep);
          else if (floor?.collider === basin && move.y <= CRATER_RISE_LIMIT)
            move.y = craterStairVelocity(floor.normal, move);
          body.setLinvel(move, true);
          world.step();
        }
        assert.ok(crossed, "should switch to swim");
        assert.ok(
          Math.abs(body.translation().z - target) < 0.1,
          "blocked at " + JSON.stringify(body.translation()),
        );
        assert.ok(!swimming && body.translation().y > DECK_Y + 0.8);
      }
    });
