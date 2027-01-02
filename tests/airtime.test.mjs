import assert from "node:assert/strict";
import test from "node:test";
import {
  grounding,
  leaveGround,
  rollovers,
  rolloverMs,
  rolloverPose,
  rollsOver,
} from "../src/game/vehicles/airtime.ts";
import { hop } from "../src/game/bromo/track.ts";

/** Drive along x over a height profile and report the longest flight and hardest landing. */
function drive(height, kmh, fps, length = 120) {
  const air = { vy: 0, air: 0 };
  const ground = (x) => height(x);
  let p = { x: 0, y: height(0), z: 0, yaw: Math.PI / 2, speed: kmh / 3.6 };
  const dt = 1 / fps;
  let highest = 0,
    thud = 0;
  while (p.x < length) {
    const next = { ...p, x: p.x + p.speed * dt };
    const launch = leaveGround(air, p, next, dt, ground);
    const step = hop(air, p.y, height(next.x), launch, dt);
    p = { ...next, y: step.y };
    thud = Math.max(thud, step.thud);
    highest = Math.max(highest, p.y - height(p.x));
    assert.ok(p.y >= height(p.x) - 1e-6, "never under the ground");
  }
  return { highest, thud, grounded: air.air === 0 };
}

test("a car flies off a crest, lands again, and the frame rate does not change the jump", () => {
  // Up 12% for 20 m, then down 12%.
  const crest = (x) => (x < 20 ? 0 : x < 40 ? (x - 20) * 0.12 : Math.max(0, 2.4 - (x - 40) * 0.12));
  const jumps = [30, 60, 120].map((fps) => drive(crest, 90, fps));
  for (const { highest, grounded, thud } of jumps) {
    assert.ok(highest > 0.5 && highest < 2.5, String(highest));
    assert.ok(thud > 2 && grounded);
  }
  assert.ok(Math.abs(jumps[0].highest - jumps[2].highest) < 0.25);
  assert.equal(drive(crest, 15, 60).highest, 0, "slowly it just rolls over the top");
});

test("ordinary roads keep the tyres down", () => {
  const road = (x) => 1.5 * Math.sin(x / 45) + 0.01 * Math.sin(x * 2);
  for (const kmh of [60, 120]) assert.ok(drive(road, kmh, 60, 400).highest < 1e-3);
});

test("only a hard fall rolls a car over, and it ends on its wheels above the ground", () => {
  assert.equal(rollsOver(6, 0, 20, false), 0);
  assert.equal(rollsOver(10, 0, 20, false), 1);
  assert.equal(rollsOver(14, 0, 20, false), 2);
  assert.equal(rollsOver(6, 0.5, 20, false), 1, "crooked");
  assert.equal(rollsOver(10, 0, 20, true), 0, "an off-road car takes more");
  assert.equal(rollsOver(14, 0, 2, false), 0, "not when it barely moves");
  const r = { id: "car", driver: "me", at: 1000, side: -1, turns: 2 };
  rollovers.set("car", r);
  const [half, tall] = [0.95, 0.65];
  for (let t = 0; t <= 1; t += 0.01) {
    const { roll, lift } = rolloverPose(r, 1000 + t * rolloverMs(r), [half, tall]);
    for (const x of [-half, half])
      for (const y of [0, 2 * tall])
        assert.ok(x * Math.sin(roll) + y * Math.cos(roll) + lift > -1e-6, "no corner in the soil");
  }
  const end = rolloverPose(r, 1000 + rolloverMs(r), [half, tall]);
  assert.ok(Math.abs(Math.cos(end.roll) - 1) < 1e-3 && end.lift < 0.05);
  assert.equal(rolloverPose(r, 1000 + 2 * rolloverMs(r), [half, tall]), undefined);
  assert.equal(rollovers.has("car"), false);
});

test("a kerb in front of the tyres touches a low bumper, a ramp under all tyres does not", () => {
  const kerb = (from, to) => (d) => (d > from && d < to ? 0.2 : 0);
  assert.ok(grounding(kerb(1.9, 2.4), 2.3) > 0.15, "bumper");
  assert.ok(grounding(kerb(-0.2, 0.2), 2.3) > 0.15, "floor");
  assert.ok(Math.abs(grounding(() => 0.3, 2.3)) < 1e-9);
});

test("landing on a kerb is no harder at a high frame rate", () => {
  const thuds = [30, 60, 120].map((fps) => {
    const air = { vy: -3, air: 0.3, ground: 0 };
    return hop(air, 0.16, 0.15, false, 1 / fps).thud;
  });
  for (const thud of thuds) assert.ok(thud > 2.5 && thud < 5.5, String(thuds));
});
