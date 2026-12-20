import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import RAPIER from "@dimforge/rapier3d-compat";
import {
  CRATER_RISE_LIMIT,
  CRATER_SUPPORT_MARGIN,
  craterStairVelocity,
  craterTrail,
} from "../src/game/bromo/crater.ts";
import { vent } from "../src/game/bromo/crater-relief.ts";
import { setHeightData, terrain } from "../src/game/bromo/model.ts";
import { people } from "../src/game/bromo/places.ts";
import { JUMP_SPEED, RUN_SPEED, WALK_SPEED, WORLD_GRAVITY } from "../src/game/player/movement.ts";

await RAPIER.init();
setHeightData(readFileSync(new URL("../public/assets/bromo/height.bin", import.meta.url)).buffer);
const { rails, barriers, ramp } = craterTrail();
const [, median, , rim] = rails;
const foot = median[0],
  head = median.at(-1);
const capsule = new RAPIER.Capsule(0.45, 0.38);
const upright = { x: 0, y: 0, z: 0, w: 1 };

function fenced(t) {
  const world = new RAPIER.World({ x: 0, y: WORLD_GRAVITY, z: 0 });
  t.after(() => world.free());
  world.createCollider(RAPIER.ColliderDesc.trimesh(barriers.vertices, barriers.indices));
  world.step();
  return world;
}

test("the three stair rails and rim stop the player at posts and between them, even at jump height", (t) => {
  const world = fenced(t);
  const apex = JUMP_SPEED ** 2 / (-2 * WORLD_GRAVITY);
  assert.ok(CRATER_RISE_LIMIT < JUMP_SPEED, "a deliberate jump still lifts off");
  assert.equal(rails.length, 4);
  for (const [rail, path] of rails.entries()) {
    assert.ok(path.length > 1);
    for (const [i, a] of path.entries()) {
      const label = `rail ${rail}, post ${i}`;
      assert.ok(world.intersectionWithShape({ ...a, y: a.y + 0.83 }, upright, capsule), label);
      const b = path[i + 1];
      if (!b) break;
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      for (const sign of [-1, 1]) {
        const x = (sign * (b.z - a.z)) / length,
          z = (sign * (a.x - b.x)) / length;
        for (const lift of [0, apex]) {
          const from = {
            x: (a.x + b.x) / 2 - x,
            y: (a.y + b.y) / 2 + 0.83 + lift,
            z: (a.z + b.z) / 2 - z,
          };
          const hit = world.castShape(from, upright, { x, y: 0, z }, capsule, 0, 1, true);
          assert.ok(hit && hit.time_of_impact > 0.2 && hit.time_of_impact < 0.7, label);
        }
      }
    }
  }
});

test("the closed fence encloses the volcanic vent and leaves the landing and tourists outside", (t) => {
  const world = fenced(t);
  assert.deepEqual(rim.at(-1), rim[0]);
  function inside(x, z) {
    let odd = false;
    for (let i = 1; i < rim.length; i++) {
      const a = rim[i - 1],
        b = rim[i];
      if (z < Math.min(a.z, b.z) || z >= Math.max(a.z, b.z)) continue;
      if (x < a.x + ((z - a.z) * (b.x - a.x)) / (b.z - a.z)) odd = !odd;
    }
    return odd;
  }
  assert.ok(inside(vent.x, vent.z));
  const visitors = people.filter((p) => Math.hypot(p.x - head.x, p.z - head.z) < 60);
  assert.ok(visitors.length >= 2);
  for (const { x, z } of [head, ...visitors]) assert.ok(!inside(x, z), `inside fence: ${x}, ${z}`);
  for (const { x, z } of visitors) {
    assert.equal(
      world.intersectionWithShape({ x, y: terrain(x, z) + 0.83, z }, upright, capsule),
      null,
    );
  }
});

// Terrain.tsx uses 10 m cells split NW–SE. Include both approaches to catch lips at the ramp ends.
function addGround(world) {
  const positions = [],
    triangles = [];
  for (let z = -5800; z <= -5700; z += 10) {
    for (let x = -5460; x <= -5410; x += 10) {
      const k = positions.length / 3;
      positions.push(x, terrain(x, z), z);
      if (x < -5410 && z < -5700) triangles.push(k, k + 6, k + 7, k, k + 7, k + 1);
    }
  }
  world.createCollider(
    RAPIER.ColliderDesc.trimesh(
      new Float32Array(positions),
      new Uint32Array(triangles),
    ).setFriction(0.92),
  );
  return world.createCollider(
    RAPIER.ColliderDesc.trimesh(ramp.vertices, ramp.indices).setFriction(0.92),
  );
}

for (const hz of [30, 40, 60]) {
  for (const speed of [WALK_SPEED, RUN_SPEED]) {
    test(`ascend, cross the landing and descend at ${speed} m/s and ${hz} Hz`, (t) => {
      const world = fenced(t);
      const deck = addGround(world);
      world.timestep = 1 / hz;
      const yaw = Math.atan2(head.x - foot.x, head.z - foot.z);
      const s = Math.sin(yaw),
        c = Math.cos(yaw);
      const point = (end, side, ahead) => [
        end.x + side * c + ahead * s,
        end.z - side * s + ahead * c,
      ];
      const [x, z] = point(foot, -1.1, -2);
      const player = world.createRigidBody(
        RAPIER.RigidBodyDesc.dynamic()
          .setTranslation(x, terrain(x, z) + 0.9, z)
          .lockRotations()
          .setCanSleep(false)
          .setCcdEnabled(true),
      );
      world.createCollider(RAPIER.ColliderDesc.capsule(0.45, 0.38), player);
      for (const [tx, tz] of [
        point(head, -1.1, 1.9),
        point(head, 1.1, 1.9),
        point(foot, 1.1, -2),
      ]) {
        for (let i = 0; i < 40 * hz; i++) {
          const p = player.translation();
          const distance = Math.hypot(tx - p.x, tz - p.z);
          if (distance < 0.12) break;
          // Match Player's support query. Sprinting off a rest should not send
          // the capsule flying down the next flight or under the visible stairs.
          const floor = world.castRayAndGetNormal(
            new RAPIER.Ray(p, { x: 0, y: -1, z: 0 }),
            0.83 + CRATER_SUPPORT_MARGIN,
            true,
            RAPIER.QueryFilterFlags.ONLY_FIXED,
          );
          const onDeck = floor?.collider === deck;
          if (p.z > foot.z + 1 && p.z < head.z - 1)
            assert.ok(onDeck, `lost stair support at ${p.z}`);
          const scale = Math.min(speed / distance, hz);
          const move = { x: (tx - p.x) * scale, y: player.linvel().y, z: (tz - p.z) * scale };
          if (onDeck && move.y <= CRATER_RISE_LIMIT)
            move.y = craterStairVelocity(floor.normal, move);
          player.setLinvel(move, true);
          world.step();
        }
        const p = player.translation();
        assert.ok(Math.hypot(tx - p.x, tz - p.z) < 0.12, `blocked at ${JSON.stringify(p)}`);
        assert.ok(Math.abs(p.y - 0.83 - terrain(p.x, p.z)) < 0.25, "standing on the trail");
      }
    });
  }
}

test("diagonal running jumps cannot cut across a handrail on a descending flight", (t) => {
  const world = fenced(t);
  addGround(world);
  const yaw = Math.atan2(head.x - foot.x, head.z - foot.z);
  const s = Math.sin(yaw),
    c = Math.cos(yaw);
  // Start on the steep third flight and try to leave either side of the right lane.
  const start = median.find(({ y }) => y > 770);
  for (const hz of [30, 60]) {
    world.timestep = 1 / hz;
    for (const side of [-1, 1]) {
      for (const angle of [0.32, 0.55, 0.85]) {
        const player = world.createRigidBody(
          RAPIER.RigidBodyDesc.dynamic()
            .setTranslation(start.x + 1.1 * c, start.y + 0.92, start.z - 1.1 * s)
            .lockRotations()
            .setCcdEnabled(true),
        );
        world.createCollider(RAPIER.ColliderDesc.capsule(0.45, 0.38), player);
        const across = side * RUN_SPEED * Math.sin(angle),
          down = RUN_SPEED * Math.cos(angle);
        for (let i = 0; i < hz; i++) {
          player.setLinvel(
            {
              x: c * across - s * down,
              z: -s * across - c * down,
              y: i ? player.linvel().y : JUMP_SPEED,
            },
            true,
          );
          world.step();
          const p = player.translation();
          const lane = (p.x - start.x) * c - (p.z - start.z) * s;
          assert.ok(lane > 0 && lane < 2.2, `crossed rail at ${hz} Hz, angle ${angle}`);
        }
        world.removeRigidBody(player);
      }
    }
  }
});
