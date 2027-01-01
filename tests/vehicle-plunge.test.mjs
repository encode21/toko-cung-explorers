import test from "node:test";
import assert from "node:assert/strict";
import {
  crossPoolRim,
  leaveWater,
  overCityWater,
  startPlunge,
  stepPlunge,
  trackRoad,
} from "../src/game/vehicles/plunge.ts";
import { JAKARTA_GROUND_ROADS } from "../src/game/world/jakarta.ts";
import { inBromo, routes } from "../src/game/bromo/model.ts";
import { HI, hiDistance } from "../src/game/world/bundaran-hi.ts";
import { CITY_LAKE } from "../src/game/world/expansion-plan.ts";

const pose = (x, z, yaw, speed) => ({ x, y: 0, z, yaw, speed, gang: null });
const onRoad = (p) =>
  JAKARTA_GROUND_ROADS.some(
    ({ bounds: b }) => p.x > b.minX && p.x < b.maxX && p.z > b.minZ && p.z < b.maxZ,
  );

test("water surrounds the city and never covers its roads or Bromo", () => {
  for (const { bounds: b } of JAKARTA_GROUND_ROADS)
    assert(!overCityWater((b.minX + b.maxX) / 2, (b.minZ + b.maxZ) / 2));
  for (const [x, z] of Object.values(routes).flat()) assert(inBromo(x, z) && !overCityWater(x, z));
  for (const [x, z] of [
    [726, 20],
    [-30, -1562],
    [-230, 850],
    [-552, -90],
    [CITY_LAKE.x, CITY_LAKE.z],
  ])
    assert(overCityWater(x, z), `${x},${z}`);
  assert(!overCityWater(-30, 894), "the touring land starts here");
});

for (const speed of [3, 30, 94, -4]) {
  test(`leaving the east road at ${speed} m/s falls, sinks and returns to it facing home`, () => {
    const trail = [];
    for (let x = 600; x < 724; x += 2) trackRoad(trail, pose(x, 18, Math.PI / 2, 20));
    const p = pose(724.5, 18, speed < 0 ? -Math.PI / 2 : Math.PI / 2, speed);
    const s = startPlunge(p);
    let splashes = 0,
      time = 0,
      step;
    do {
      step = stepPlunge(s, p, 1 / 60);
      splashes += step.splash;
      time += 1 / 60;
      assert(overCityWater(p.x, p.z) && p.y >= -4, "inside the sea and the network height limit");
    } while (!step.done);
    assert.equal(splashes, 1);
    assert(time > 1.8 && time < 2.6, `${time}`);
    assert(p.y < s.surface - 1.5, "the roof is under water");
    const free = leaveWater(trail, p, () => true);
    assert(onRoad(free) && free.y === 0 && free.speed === 0 && free.x > 690);
    assert(Math.sin(free.yaw) < 0, "faces away from the sea");
    const taken = leaveWater(trail, p, (at) => at.x < free.x - 5);
    assert(onRoad(taken) && taken.x < free.x - 5, "skips an occupied place");
  });
}

test("a vehicle that never touched a road returns to the nearest one", () => {
  const p = leaveWater([], pose(-565, -60, 0, 0), () => true);
  assert(onRoad(p) && Math.hypot(p.x + 565, p.z + 60) < 120);
});

test("Bundaran HI stays dry on the lanes and returns the vehicle after a single splash", () => {
  for (const speed of [2, 94, -6]) {
    const p = pose(HI.x, HI.z + 30, speed < 0 ? 0 : Math.PI, speed);
    const trail = [];
    trackRoad(trail, p);
    for (const r of [17, 11.5, 9.1]) {
      p.z = HI.z + r;
      crossPoolRim(p);
      assert.equal(overCityWater(p.x, p.z), false);
      trackRoad(trail, p);
    }
    assert(p.y > 0.35);
    p.z -= Math.abs(speed) * 0.05 + 0.21;
    crossPoolRim(p);
    assert(overCityWater(p.x, p.z));
    const state = startPlunge(p);
    assert.equal(state.surface, HI.surface);
    let splashes = 0,
      done = false;
    for (let i = 0; i < 42 && !done; i++) {
      const step = stepPlunge(state, p, 0.05);
      splashes += Number(step.splash);
      done = step.done;
      assert(hiDistance(p.x, p.z) >= 5.65 && overCityWater(p.x, p.z));
    }
    assert(done && p.y < 0);
    assert.equal(splashes, 1);
    for (const history of [trail, []]) {
      const dry = leaveWater(history, p, () => true);
      assert(onRoad(dry) && hiDistance(dry.x, dry.z) > HI.island && !overCityWater(dry.x, dry.z));
    }
  }
});
