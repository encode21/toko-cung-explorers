import { test } from "node:test";
import { FALL_MS } from "../src/game/vehicles/fall-motion.ts";
import assert from "node:assert/strict";
import {
  bikeFalls,
  bikeFall,
  bikeLandings,
  fallenBikeRoll,
  validBikeFall,
} from "../src/game/vehicles/bike-fall.ts";
import { rideAnimation, rideSeatPose } from "../src/game/vehicles/model.ts";

const pose = { x: 1, y: 5, z: -4, yaw: Math.PI / 2, speed: 0 };
const bike = {
  id: "bike",
  model: "scooter",
  pose,
  revision: 2,
  occupants: ["driver", "passenger"].map((connectionId, seat) => ({
    seat,
    connectionId,
    status: "active",
  })),
};
const crash = {
  id: bike.id,
  driver: "driver",
  revision: 2,
  speed: 15,
  at: 10000,
  exits: bikeLandings(pose, true, () => 5.83, 15),
};

test("riders separate in the air, slide, get up and finish at their server exits", (t) => {
  bikeFalls.set(bike.id, crash);
  t.after(() => bikeFalls.clear());
  const exiting = {
    ...bike,
    revision: 3,
    occupants: bike.occupants.map((s) => ({
      ...s,
      transition: { phase: "exiting", to: crash.exits[s.seat], startedAt: 10100, durationMs: 2000 },
    })),
  };
  assert.ok(crash.exits[0][2] < pose.z && crash.exits[1][2] > pose.z);
  for (const s of bike.occupants) {
    const id = s.connectionId;
    const pos = (age) => rideSeatPose(exiting, pose, id, crash.at + age);
    const anim = (age) => rideAnimation(exiting, id, crash.at + age);
    const start = pos(0);
    assert.equal(anim(250), "Hit");
    assert.ok(pos(150).y > start.y && pos(150).y < start.y + 0.35);
    assert.ok(pos(420).y < start.y);
    assert.equal(anim(810), "Fall");
    assert.ok(Math.abs(pos(810).rz) > 1);
    const early = pos(720).x - pos(420).x;
    const late = pos(1020).x - pos(720).x;
    assert.ok(early > late && late > 0);
    // Only the last of the slide is left.
    assert.ok(Math.abs(pos(1340).x - pos(1100).x) < 0.02);
    assert.equal(anim(1340), "Fall");
    assert.equal(anim(FALL_MS + 1), "Idle");
    const end = pos(FALL_MS + 1);
    [end.x, end.y, end.z].forEach((value, i) =>
      assert.ok(Math.abs(value - crash.exits[s.seat][i]) < 1e-8),
    );
    assert.equal(Math.abs(end.rz), 0);
  }
  assert.ok(fallenBikeRoll(960) > 1.3);
  assert.equal(fallenBikeRoll(2000), fallenBikeRoll(960));
  assert.equal(fallenBikeRoll(0, -0.4), -0.4);
  assert.equal(fallenBikeRoll(2000, -0.4), -fallenBikeRoll(960));
  assert.equal(bikeFall({ ...bike, revision: 4 }, 11900), undefined);
  assert.equal(rideAnimation(bike, "driver", 12000), "RideBike");
});

test("stronger hits leave a longer slide within the server's exit radius", () => {
  const distance = (speed) => {
    const [x, , z] = bikeLandings(pose, true, () => pose.y + 0.83, speed)[0];
    return Math.hypot(x - pose.x, z - pose.z);
  };
  assert.ok(distance(7) < distance(15));
  assert.ok(distance(15) < distance(30));
  assert.ok(distance(70) <= 4);
});

test("a stale or forged broadcast cannot throw a new rider or affect cars", () => {
  const valid = (data, v = bike) => validBikeFall(data, v, pose, 10100);
  assert.ok(valid(crash));
  assert.ok(!valid(crash, { ...bike, model: "sedan" }));
  const slide = { slide: 1800, origin: [pose.x, pose.y, pose.z] };
  assert.ok(valid({ ...crash, ...slide }));
  assert.ok(!valid({ ...crash, ...slide, slide: 60000 }));
  assert.ok(!valid({ ...crash, ...slide, origin: [NaN, 0, 0] }));
  for (const edit of [
    { id: "other" },
    { at: 400 },
    { revision: 1 },
    { driver: "passenger" },
    { speed: 4 },
    { exits: { 0: [1, 5, 1] } },
    { exits: { ...crash.exits, 1: [NaN, 5, 0] } },
    { exits: { ...crash.exits, 0: [99, 5, 1] } },
  ])
    assert.ok(!valid({ ...crash, ...edit }));
  bikeFalls.set(bike.id, crash);
  assert.equal(bikeFall(bike, 14000), undefined);
  assert.equal(bikeFalls.size, 0);
});

test("no safe place to come off the bike keeps the riders seated", () => {
  assert.equal(
    bikeLandings(pose, true, () => null),
    null,
  );
});
