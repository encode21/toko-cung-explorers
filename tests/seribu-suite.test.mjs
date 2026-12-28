import test from "node:test";
import assert from "node:assert/strict";
import R from "@dimforge/rapier3d-compat";
import { Euler, Quaternion } from "three";
import { CRATER_SUPPORT_MARGIN, craterStairVelocity } from "../src/game/bromo/crater.ts";
import { shouldSwim, waterAt } from "../src/game/swimming/model.ts";
import { JUMP_SPEED, RUN_SPEED, WALK_SPEED, WORLD_GRAVITY } from "../src/game/player/movement.ts";
import { nearbyResortBed, resortBeds } from "../src/game/seribu/beds.ts";
import {
  DECK_Y,
  SERIBU_DECKS,
  SERIBU_DECK_PANELS,
  SUITE,
  SUITE_BASIN,
  SX,
  SZ,
  VILLAS,
} from "../src/game/seribu/model.ts";
import { resortModel } from "../src/game/seribu/resort-model.ts";
import { PLAYER_VISUAL_DROP as feet } from "../src/game/world/street-props.ts";

await R.init();

// Keep the pier and player in world space to exercise both orientations of the villas.
function visit(t, villa, hz, speed) {
  const model = resortModel(villa.deluxe ? "deluxe" : "villa");
  const world = new R.World({ x: 0, y: WORLD_GRAVITY, z: 0 });
  t.after(() => world.free());
  world.timestep = 1 / hz;
  const side = villa.x < 24 ? 1 : -1;
  const point = (x, y, z) => [SX + villa.x + side * z, DECK_Y + y, SZ + villa.z - side * x];
  const deck = SERIBU_DECKS.find((d) => d.x === SX + villa.x && d.z === SZ + villa.z);
  const room = world.createRigidBody(
    R.RigidBodyDesc.fixed()
      .setTranslation(...point(0, 0, 0))
      .setRotation(new Quaternion().setFromEuler(new Euler(0, (side * Math.PI) / 2, 0))),
  );
  for (const d of SERIBU_DECK_PANELS) {
    world.createCollider(
      R.ColliderDesc.cuboid(d.width / 2, 0.13, d.depth / 2).setTranslation(d.x, DECK_Y - 0.13, d.z),
    );
  }
  world.createCollider(
    R.ColliderDesc.trimesh(SUITE_BASIN.vertices, SUITE_BASIN.indices).setFriction(0.15),
  );
  function solid({ position, args, rotation }) {
    const shape = R.ColliderDesc.cuboid(...args).setTranslation(...position);
    if (rotation) shape.setRotation(new Quaternion().setFromEuler(new Euler(...rotation)));
    return world.createCollider(shape, room);
  }
  model.blocks.forEach(solid);
  const ramp =
    model.ramp &&
    world.createCollider(R.ColliderDesc.convexHull(model.ramp).setFriction(0.95), room);
  const landing = model.landing && solid(model.landing);
  const entryX = villa.deluxe ? SUITE.entryX : 0;
  const entryZ = deck.width / 2 - 0.6;
  const player = world.createRigidBody(
    R.RigidBodyDesc.dynamic()
      .setTranslation(...point(entryX, feet, entryZ))
      .lockRotations()
      .setCcdEnabled(true)
      .setCanSleep(false),
  );
  world.createCollider(R.ColliderDesc.capsule(0.45, 0.38), player);
  world.step();

  // Match Player's support ray and velocity projected onto the ramp through the landing.
  function walk(localX, localZ, floor = 0) {
    const [x, y, z] = point(localX, floor + feet, localZ);
    for (let step = 0; step < 6 * hz; step++) {
      const p = player.translation();
      const distance = Math.hypot(x - p.x, z - p.z);
      if (distance < 0.06 && Math.abs(p.y - y) < 0.08) return [p.x, p.y, p.z];
      const scale = Math.min(speed / distance, hz);
      const move = { x: (x - p.x) * scale, y: player.linvel().y, z: (z - p.z) * scale };
      const support = world.castRayAndGetNormal(
        new R.Ray(p, { x: 0, y: -1, z: 0 }),
        feet + CRATER_SUPPORT_MARGIN,
        true,
        undefined,
        undefined,
        undefined,
        player,
      );
      if (support && (support.collider === ramp || support.collider === landing))
        move.y = craterStairVelocity(support.normal, move);
      player.setLinvel(move, true);
      world.step();
    }
    assert.fail(`Blocked before ${[x, y, z]} at ${JSON.stringify(player.translation())}`);
  }

  const footOffset = 1.7;
  function roundTrip({ x, y, z }, route) {
    for (const waypoint of route) walk(...waypoint);
    const foot = x + footOffset;
    assert.ok(nearbyResortBed(walk(foot, z, y), []));
    for (const sign of [-1, 1]) {
      const wake = walk(foot, z + sign * 0.48, y);
      const pillow = nearbyResortBed(wake, []);
      assert.ok(pillow);
      const [u, v, w] = pillow.access[0];
      assert.ok(Math.hypot(u - wake[0], v + feet - wake[1], w - wake[2]) < 0.12);
      walk(foot, z + sign * 1.65, y);
      assert.equal(nearbyResortBed(walk(x, z + sign * 1.65, y), []), pillow);
      walk(foot, z + sign * 1.65, y);
      walk(foot, z, y);
    }
    for (const waypoint of route.toReversed()) walk(...waypoint);
  }
  const [lower, upper] = resortBeds(villa.deluxe);
  if (villa.deluxe) {
    // Follow the dry walkway around the pool instead of crossing the middle of the atrium.
    roundTrip(lower, [
      [entryX, 8.25],
      [1.95, 8.25],
      [1.95, 1.35],
      [-5.85, 1.35],
      [-5.85, lower.z],
    ]);
    // Walk behind the bench at the foot of the upstairs bed.
    roundTrip(upper, [
      [entryX, 8.25],
      [4.6, 8.25],
      [4.6, -4.45, upper.y],
      [upper.x + footOffset, -4.45, upper.y],
    ]);
  } else {
    roundTrip(lower, [[0, lower.z]]);
  }
  walk(entryX, entryZ);
  if (!villa.deluxe || speed !== WALK_SPEED) return;
  // The open side of the upper lounge overlooks the pool between the light frames.
  walk(entryX, 8.25);
  walk(4.6, 8.25);
  walk(4.6, -4.23, upper.y);
  walk(-6.7, -4.23, upper.y);
  walk(-6.7, 0.96, upper.y);
  walk(-5.74, 0.96, upper.y);
  walk(-5.74, 7.24, upper.y);
  for (let i = 0; i < 2 * hz; i++) {
    const { x, y, z } = player.translation();
    const water = waterAt(x, z);
    if (shouldSwim(water, y - feet, false)) {
      assert.equal(water.surface, SUITE_BASIN.surface);
      return;
    }
    player.setLinvel({ x: 0, y: i === 0 ? JUMP_SPEED : player.linvel().y, z: -WALK_SPEED }, true);
    world.step();
  }
  assert.fail("Jump missed the suite pool: " + JSON.stringify(player.translation()));
}

test("each Vila Laut bed is reachable from its jetty on both sides", (t) => {
  for (const villa of VILLAS.filter((v) => !v.deluxe)) visit(t, villa, 60, WALK_SPEED);
});
for (const hz of [30, 40, 60]) {
  test(`Suite Senja: reach both beds, descend the stairs and jump from the balcony into the pool at ${hz} Hz`, (t) => {
    const villa = VILLAS.find((v) => v.deluxe);
    for (const speed of [WALK_SPEED, RUN_SPEED]) visit(t, villa, hz, speed);
  });
}
