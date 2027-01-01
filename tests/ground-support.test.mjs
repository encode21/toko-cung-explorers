import assert from "node:assert/strict";
import test from "node:test";
import RAPIER from "@dimforge/rapier3d-compat";
import { createGroundProbe } from "../src/game/player/ground-support.ts";
import { JUMP_SPEED, WALK_SPEED, RUN_SPEED, WORLD_GRAVITY } from "../src/game/player/movement.ts";
import { SUITE_BASIN, DECK_Y } from "../src/game/seribu/model.ts";
import { JPO } from "../src/game/world/halte-jpo.ts";
import { stairRise } from "../src/game/world/shop-footbridge.ts";
import { CLUB_UPPER_Y, CLUB_MAIN_Y } from "../src/game/club/venue-layout.ts";
import { SLOPE, LEVEL, BELT_SPEED } from "../src/game/mall/layout.ts";

await RAPIER.init();

function course(t, hz, length, rise, yaw = 0, tagged = false) {
  const world = new RAPIER.World({ x: 0, y: WORLD_GRAVITY, z: 0 });
  t.after(() => world.free());
  world.timestep = 1 / hz;
  const dx = Math.cos(yaw),
    dz = Math.sin(yaw);
  const point = (d, y) => ({ x: d * dx, y, z: d * dz });
  const fixed = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
  const box = RAPIER.ColliderDesc.cuboid;
  const tilt = Math.atan(rise / length);
  const turn = { x: 0, y: -Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) };
  for (const [d, y] of [
    [-3, 0],
    [length + 3, rise],
  ]) {
    world.createCollider(
      box(3, 0.1, 2)
        .setTranslation(d * dx, y - 0.1, d * dz)
        .setRotation(turn),
      fixed,
    );
  }
  const c = Math.cos(tilt / 2),
    s = Math.sin(tilt / 2);
  const d = length / 2 + 0.06 * Math.sin(tilt);
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
  if (tagged) body.userData = { seribuStairs: true };
  const ramp = tagged
    ? RAPIER.ColliderDesc.convexHull(
        new Float32Array([-2, 2].flatMap((z) => [0, 0, z, length, 0, z, length, rise, z])),
      ).setRotation(turn)
    : box(Math.hypot(length, rise) / 2 + 0.01, 0.06, 2)
        .setTranslation(d * dx, rise / 2 - 0.06 * Math.cos(tilt), d * dz)
        .setRotation({ x: turn.y * s, y: turn.y * c, z: turn.w * s, w: turn.w * c });
  world.createCollider(ramp, body);
  const actor = world.createRigidBody(
    RAPIER.RigidBodyDesc.dynamic()
      .lockRotations()
      .setCanSleep(false)
      .setCcdEnabled(true)
      .setTranslation(-dx, 0.83, -dz),
  );
  world.createCollider(RAPIER.ColliderDesc.capsule(0.45, 0.38), actor);
  const probe = createGroundProbe(RAPIER, world, 0x00020001);
  world.step();
  let onSlope = false,
    airborne = false;
  function tick(speed, takeOff = false) {
    const p = actor.translation(),
      v = actor.linvel();
    const ground = probe.sample(p, v, false, airborne, onSlope);
    airborne = takeOff || !ground.grounded;
    onSlope = !airborne && ground.slope;
    const x = speed * dx,
      z = speed * dz;
    const y = takeOff
      ? JUMP_SPEED
      : !airborne && ground.assisted
        ? probe.vertical(p, ground.floor.normal, x, z, world.timestep, v.y)
        : v.y < -0.6 && ground.floor
          ? probe.landingVertical(p, ground.floor, x, z, v.y)
          : v.y;
    actor.setLinvel({ x, y, z }, true);
    world.step();
    return { ground, p, d: p.x * dx + p.z * dz };
  }
  return { world, probe, actor, tick, point };
}

for (const [name, length, rise, yaw, tagged] of [
  ["JPO", JPO.run, stairRise, 0, false],
  ["club upper flight", 4.06, CLUB_UPPER_Y - CLUB_MAIN_Y - 1.5, Math.PI / 2, false],
  ["rotated suite", 6.7, 4.2, 0.71, true],
  ["escalator", LEVEL / SLOPE, LEVEL, -Math.PI / 2, false],
]) {
  for (const hz of [30, 60]) {
    test(name + " follows the support both ways without false jumps at " + hz + "Hz", (t) => {
      for (const speed of [
        WALK_SPEED,
        RUN_SPEED,
        ...(name === "escalator" ? [BELT_SPEED, BELT_SPEED + RUN_SPEED] : []),
      ]) {
        const { tick } = course(t, hz, length, rise, yaw, tagged);
        for (const dir of [1, -1]) {
          let reached = false;
          for (let i = 0; i < 12 * hz; i++) {
            const { ground, p, d } = tick(dir * speed);
            assert.ok(
              ground.grounded,
              "lost contact at " + d + " speed " + dir * speed + " y=" + p.y,
            );
            assert.ok(p.y < rise + 0.92, "launched over landing");
            if (d > 0.3 && d < length - 0.3)
              assert.ok(Math.abs(p.y - 0.83 - (rise * d) / length) < 0.16, "drift above ramp");
            if (dir === 1 ? d >= length + 1 : d <= -1) {
              reached = true;
              break;
            }
          }
          assert.ok(reached);
        }
      }
    });
  }
}

test("standing still on an incline is stable and jumping cannot rearm on takeoff", (t) => {
  for (const hz of [30, 60]) {
    const { tick, actor } = course(t, hz, 9, 5);
    for (let i = 0; i < 3 * hz && actor.translation().x < 3; i++) tick(WALK_SPEED);
    assert.ok(actor.translation().x >= 3);
    const rest = actor.translation();
    for (let i = 0; i < hz; i++) assert.ok(tick(0).ground.grounded);
    assert.ok(Math.abs(actor.translation().x - rest.x) < 0.045);
    assert.ok(Math.abs(actor.translation().y - rest.y) < 0.045);
    const { ground } = tick(RUN_SPEED, true);
    assert.ok(ground.riseLimit < JUMP_SPEED);
    for (let i = 0; i < Math.floor(0.13 * hz); i++)
      assert.equal(tick(RUN_SPEED).ground.grounded, false);
  }
});

test("extra support excludes walls, ordinary gaps, sensors and mounts in flight", (t) => {
  const { world, probe, point } = course(t, 60, 4, 7);
  world.createCollider(
    RAPIER.ColliderDesc.cuboid(0.25, 0.1, 0.25).setTranslation(-2, 0.2, 0).setSensor(true),
  );
  world.createCollider(
    RAPIER.ColliderDesc.cuboid(0.8, 0.08, 0.06)
      .setTranslation(-3.5, 0.3, 0)
      .setRotation({ x: 0, y: 0, z: Math.sin(0.23), w: Math.cos(0.23) }),
  );
  world.step();
  const still = point(0, 0);
  assert.equal(probe.sample(point(-2, 0.98), still, false, false, false).grounded, false);
  assert.equal(probe.sample(point(2, 4.37), still, false, false, false).assisted, false);
  const rail = probe.sample(point(-3.5, 1.24), still, false, false, false);
  assert.ok(rail.slope && !rail.assisted);
  const ramp = course(t, 60, 9, 5);
  const flying = ramp.probe.sample(point(4.5, 3.49), still, true, false, false);
  assert.equal(flying.grounded, false);
  assert.equal(flying.assisted, false);
});

test("only the marked Seribu basin accepts the steeper pool exits", (t) => {
  const { world, probe } = course(t, 60, 9, 5);
  const { vertices, indices, minX, maxX, minZ, bottom } = SUITE_BASIN;
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
  world.createCollider(RAPIER.ColliderDesc.trimesh(vertices, indices), body);
  world.step();
  const p = { x: (minX + maxX) / 2, y: (DECK_Y + bottom) / 2 + 0.94, z: minZ + 1.55 / 2 };
  const v = { x: 0, y: 0, z: -1 };
  assert.equal(probe.sample(p, v, false, false, false).assisted, false);
  body.userData = { seribuStairs: true };
  const ground = probe.sample(p, v, false, false, false);
  assert.ok(ground.assisted && ground.grounded);
  assert.ok(probe.vertical(p, ground.floor.normal, 0, -1, world.timestep, 0) > 0.8);
});

test("running landings meet the floor on the last tick without sinking or bouncing", (t) => {
  for (const hz of [30, 40, 60, 120]) {
    const { tick } = course(t, hz, 14, 0);
    for (let i = 0; i < hz; i++) tick(0);
    tick(RUN_SPEED, true);
    let landed = false;
    let peak = 0;
    for (let i = 1; i <= hz; i++) {
      const { p, ground } = tick(RUN_SPEED);
      const height = p.y - 0.83;
      peak = Math.max(peak, height);
      assert.ok(height >= -0.004, hz + "Hz sank to " + height);
      if (landed) assert.ok(ground.grounded && height <= 0.004, hz + "Hz bounced to " + height);
      else if (ground.grounded) {
        assert.ok(i / hz > 0.6 && i / hz < 0.67);
        landed = true;
      }
    }
    assert.ok(landed && peak > 0.97 && peak < 1.04);
  }
});

test("the last fall step stays ballistic across a ledge and over an incline", (t) => {
  const { probe, point } = course(t, 60, 9, 5);
  const v = { x: -RUN_SPEED, y: -6, z: 0 };
  for (const p of [point(-5.95, 0.85), point(4.5, 3.35)]) {
    const { floor } = probe.sample(p, v, false, true, false);
    assert.ok(floor);
    assert.equal(probe.landingVertical(p, floor, v.x, v.z, v.y), v.y);
  }
});
