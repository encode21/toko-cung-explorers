import assert from "node:assert/strict";
import test from "node:test";
import R from "@dimforge/rapier3d-compat";
import {
  pakisShift,
  translate,
  localPakisPose,
  intoBromo,
  intoMalang,
  shiftPhysics,
  pakisApproach,
  toTourX,
} from "../src/game/touring/pakis.ts";
await R.init();
test("go, stop, reverse twice near threshold, return, stop and go again", () => {
  const p = { x: 7949, z: 7281.7 };
  const directions = [];
  for (const next of [
    7949.9, 7950, 7950, 7950, 7948, 7950, 7955, 7911, 7850.1, 7850, 7850, 7851, 7860, 7850, 7849,
    7925, 7950.2,
  ]) {
    p.x = next + (p.x < 0 ? intoBromo.x : 0);
    const s = pakisShift(p, true);
    if (s) {
      translate(p, s);
      directions.push(s);
    }
    assert.ok(Math.abs(toTourX(p.x) - next) < 1e-9);
    assert.equal(pakisShift(p, true), undefined);
  }
  assert.deepEqual(directions, [intoBromo, intoMalang, intoBromo]);
  for (const p of [
    { x: 7950, z: 7284 + 340 },
    { x: -9095, z: 2180 - 340 },
    { x: -8500, z: 2300 },
    { x: -158, z: 850 },
    { x: -8500, z: 2180 },
    { x: -9600, z: 2180 },
  ])
    assert.equal(pakisShift(p, true), undefined);
  // Riding beside the road crosses over as well.
  assert.equal(pakisShift({ x: 7950, z: 7284 + 300 }, true), intoBromo);
  assert.equal(pakisShift({ x: -9095, z: 2180 - 300 }, true), intoMalang);
});
test("no terrain at max speed: decelerate, wait, accelerate with terrain ready", () => {
  for (const fps of [20, 30, 60, 120]) {
    let p = { x: 7410, z: 7284 },
      speed = 340 / 3.6;
    for (let i = 0; i < fps * 14; i++) {
      const prev = speed;
      speed = pakisApproach(p, speed, false);
      assert.ok(speed <= prev && p.x < 7950);
      p.x += speed / fps;
      assert.equal(pakisShift(p, false), undefined);
    }
    assert.equal(speed, 0);
    for (let i = 0; i < fps * 4 && !pakisShift(p, true); i++) {
      speed = pakisApproach(p, speed + 5 / fps, true);
      p.x += speed / fps;
    }
    assert.equal(pakisShift(p, true), intoBromo);
  }
});
test("project old packets and preserve convoy spacing for either observer", () => {
  for (const dir of [1, -1]) {
    const me = { x: dir > 0 ? 7946 : -9091, z: dir > 0 ? 7281.5 : 2182.5 };
    const other = { ...me, x: me.x + 21 * dir };
    const shift = dir > 0 ? intoBromo : intoMalang;
    translate(other, shift);
    const original = { ...other };
    assert.equal(localPakisPose(other, me).x - me.x, 21 * dir);
    assert.equal(other.x - localPakisPose(me, other).x, 21 * dir);
    assert.deepEqual(other, original);
    translate(me, shift);
    assert.equal(localPakisPose(other, me).x - me.x, 21 * dir);
  }
});
test("Rapier fixed, dynamic and moving kinematic bodies preserve velocity and heading at shift", () => {
  const w = new R.World({ x: 0, y: 0, z: 0 });
  const list = [
    R.RigidBodyDesc.fixed(),
    R.RigidBodyDesc.dynamic(),
    R.RigidBodyDesc.kinematicPositionBased(),
  ].map((d, i) => {
    const r = w.createRigidBody(
      d
        .setTranslation(7950.25 + i * 23, 370, 7284)
        .setRotation({ x: 0, y: Math.SQRT1_2, z: 0, w: Math.SQRT1_2 }),
    );
    w.createCollider(R.ColliderDesc.cuboid(0.5, 0.5, 0.5), r);
    return r;
  });
  list[1].setLinvel({ x: 30, y: 0, z: 0 }, true);
  list[2].setNextKinematicTranslation({ x: 7996.75, y: 370, z: 7284 });
  const snapshots = list.map((r) => [
    r.translation(),
    r.linvel(),
    r.rotation(),
    r.nextTranslation(),
  ]);
  shiftPhysics(w, intoBromo);
  list.forEach((r, i) => {
    const [pos, v, q, next] = snapshots[i];
    translate(pos, intoBromo);
    translate(next, intoBromo);
    assert.deepEqual(r.translation(), pos);
    assert.deepEqual(r.linvel(), v);
    assert.deepEqual(r.rotation(), q);
    assert.deepEqual(r.collider(0).translation(), pos);
    if (r.isKinematic()) assert.deepEqual(r.nextTranslation(), next);
  });
  w.step();
  assert.ok(Math.abs(list[2].linvel().x - 30) < 0.001);
  shiftPhysics(w, intoMalang);
  assert.equal(list[2].translation().x, 7996.75);
  w.free();
});
