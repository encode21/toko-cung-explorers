import { test } from "node:test";
import assert from "node:assert/strict";
import { createFollower, follow, followStop, kinds } from "../src/game/pets/model.ts";

const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

test("greeting faces the owner, accelerates and brakes using the distance actually travelled", () => {
  const owner = [0, 0, 0];
  for (const fps of [20, 30, 60, 120]) {
    const pet = createFollower(owner, 0, 4);
    let peak = 0;
    for (let i = 0; i < fps * 3; i++) {
      const previous = pet.speed,
        position = [...pet.position];
      follow(pet, owner, 0, 1 / fps);
      assert.ok(Math.abs(distance(position, pet.position) * fps - pet.speed) < 1e-8);
      assert.ok(Math.abs(pet.speed - previous) * fps < 21);
      assert.ok(Math.cos(pet.yaw) < -0.999);
      peak = Math.max(peak, pet.speed);
    }
    assert.ok(peak > 4 && peak < 6);
    assert.equal(pet.speed, 0);
    assert.ok(pet.idle > 1);
  }
});

test("sprint turns stay on the trail with one bounded turn even across several samples", () => {
  const pet = createFollower([0, 0, 0], 0);
  let crossed = false;
  // Sample footsteps at 30 cm intervals, then consume the backlog at 20 FPS.
  for (let i = 1; i <= 48; i++)
    follow(pet, [Math.max(0, i - 24) * 0.3, 0, Math.min(i, 24) * 0.3], 0, 1 / 60);
  for (let i = 0; i < 100; i++) {
    const previous = pet.yaw,
      n = pet.trail.length;
    follow(pet, [7.2, 0, 7.2], 0, 1 / 20);
    if (n - pet.trail.length > 1) crossed = true;
    assert.ok(Math.abs(pet.yaw - previous) <= 0.46);
    assert.ok(pet.position[0] <= 0.01 || pet.position[2] >= 7.19);
    assert.ok(pet.speed <= 9.001);
  }
  assert.ok(crossed);
  assert.ok(Math.abs(pet.yaw - Math.PI / 2) < 0.01);
});

test("position remains consistent from 20 to 120 FPS through running and braking", () => {
  function samples(fps) {
    const pet = createFollower([0, 0, 0], 0);
    const out = [];
    for (let i = 1; i <= fps * 4; i++) {
      follow(pet, [0, 0, Math.min(i / fps, 2) * 6], 0, 1 / fps);
      if (i % (fps / 2) === 0) out.push([...pet.position]);
    }
    return out;
  }
  const reference = samples(120);
  for (const fps of [20, 30, 60]) {
    samples(fps).forEach((p, i) => assert.ok(distance(p, reference[i]) < 0.1));
  }
});

test("resting pets ignore tiny player movements, stay in reach and reset on teleport", () => {
  for (const kind of kinds) {
    const pet = createFollower([0, 0, 0], 0);
    const stop = followStop(kind, 3);
    for (let i = 0; i < 200; i++) follow(pet, [0, 0, 7], 0, 1 / 47, stop);
    const resting = [...pet.position];
    const gap = distance(resting, [0, 0, 7]);
    assert.ok(gap >= stop && gap < 2.6);
    for (let i = 0; i < 47; i++) follow(pet, [0, 0, 7 + 0.02 * Math.sin(i)], 0, 1 / 47, stop);
    assert.deepEqual(pet.position, resting);
    assert.equal(pet.speed, 0);
    follow(pet, [0, 0, 10], 0, 1 / 47, stop);
    assert.ok(pet.speed > 0);
    follow(pet, [300, 2, 500], 0.25, 1 / 47, stop);
    assert.deepEqual(pet, createFollower([300, 2, 500], 0.25, 0, stop));
    if (kind === "gorila") {
      const clearance = distance(pet.position, [300, 2, 500]);
      assert.ok(
        clearance > 2 && clearance < 2.6,
        "clear the shoulders while keeping care in reach",
      );
    }
  }
});

test("dismount during a jump settles the gorilla with the owner without following the next jump", () => {
  const stop = followStop("gorila", 3);
  const pet = createFollower([0, 1.03, 0], 0, 0, stop);
  let ground = pet.position[1];
  for (const y of [0.84, 0.49, 0.11, 0, 0.41, 0.88, 0.67, 0]) {
    follow(pet, [0, y, 0], 0, 1 / 30, stop);
    ground = Math.min(ground, y);
    assert.equal(pet.position[1], ground);
    assert.equal(pet.speed, 0);
    assert.equal(pet.trail.length, 1);
  }
});
