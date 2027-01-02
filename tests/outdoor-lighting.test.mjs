import test from "node:test";
import assert from "node:assert/strict";
import { Vector3 } from "three";
import {
  rainLevel,
  sceneLighting,
  shadowFocus,
  streetLevel,
  updateSceneLighting,
} from "../src/game/time/lighting.ts";

test("rain softens daylight, clears again and never whitens the midnight horizon", () => {
  updateSceneLighting(720);
  const noon = sceneLighting.intensity;
  assert.equal(streetLevel.value, 0);
  updateSceneLighting(720, 1);
  assert.ok(sceneLighting.intensity < noon / 2);
  assert.equal(sceneLighting.sunVisibility, 0);
  assert.equal(rainLevel.value, 1);
  updateSceneLighting(0);
  const dark = sceneLighting.horizon.clone();
  assert.equal(streetLevel.value, 1);
  updateSceneLighting(0, 1);
  assert.ok(sceneLighting.horizon.equals(dark));
  updateSceneLighting(720);
  assert.equal(rainLevel.value, 0);
  assert.equal(sceneLighting.intensity, noon);
});

test("shadow focus stays within a texel at altitude and far from Jakarta", () => {
  for (const minutes of [390, 720, 1020]) {
    updateSceneLighting(minutes);
    for (const res of [512, 1024]) {
      const pos = new Vector3(-5610, 1260, -9650);
      const focus = pos.clone();
      shadowFocus(focus, sceneLighting.direction, res);
      assert.ok(focus.distanceTo(pos) < 56 / res);
      const repeat = focus.clone();
      shadowFocus(repeat, sceneLighting.direction, res);
      assert.ok(focus.distanceTo(repeat) < 1e-7);
    }
  }
});

test("quiet hours cross midnight smoothly and a wet street dries faster in sunlight", async () => {
  const { lateNight, drying } = await import("../src/game/time/atmosphere.ts");
  assert.equal(lateNight(19 * 60), 0);
  assert.equal(lateNight(120), 1);
  assert.equal(lateNight(420), 0);
  assert(Math.abs(lateNight(1439.9) - lateNight(0)) < 0.002);
  assert.equal(drying(0, 0.9, 0.1, 1), 0.9);
  assert.equal(drying(1, 0, 50, 0), 0.5);
  assert.equal(drying(1, 0, 50, 1), 0);
  assert.equal(drying(0.2, 0, 180, 0), 0);
});

test("storm light is a single gentle pulse, disabled for reduced motion and light rain", async () => {
  const { lightning, STORM_INTERVAL } = await import("../src/game/time/atmosphere.ts");
  assert.equal(lightning(550, 1, true), 0);
  assert.equal(lightning(550, 0.5, false), 0);
  assert.equal(lightning(550, 1, false), 1);
  assert.equal(lightning(1300, 1, false), 0);
  assert.equal(lightning(550 + STORM_INTERVAL, 1, false), 1);
});

test("nearest light respects elevation, crosses cell edges and disappears on unmount", async () => {
  const { registerPools, nearestPool } = await import("../src/game/time/local-light.ts");
  const item = (x, y) => ({ p: [x, y, -12.1], s: [10, 1, 10], color: "#fb5" });
  const a = item(11.8, 0.1),
    b = item(14, 0.1),
    upper = item(12.1, 9);
  const remove = registerPools([a, b, upper]);
  assert.equal(nearestPool(12.1, 0.83, -11), a);
  assert.equal(nearestPool(12.1, 9.83, -11), upper);
  assert.equal(nearestPool(17, 0, -12), b);
  assert.equal(nearestPool(24, 0, -12), undefined);
  remove();
  assert.equal(nearestPool(12, 0.83, -12), undefined);
});

test("a loaded tablet saves shadow redraws only while the player is at rest", async () => {
  const { shadowPace } = await import("../src/game/time/lighting.ts");
  const due = shadowPace();
  const redraws = (speed, saving, axis = 2) => {
    let count = 0;
    for (let i = 0; i < 120; i++) {
      // The store position refreshes only every ninth frame.
      if (i % 9 === 0) at[axis] += speed * 0.15;
      if (due(at, 1 / 60, saving)) count++;
    }
    return count;
  };
  const at = [40, 0.83, 4];
  assert.equal(redraws(3.6, true), 120);
  assert.equal(redraws(14, true), 120);
  assert.equal(redraws(5, true, 1), 120, "climbing straight up is not rest");
  const still = redraws(0, true);
  assert.ok(still > 30 && still < 60, String(still));
  assert.equal(redraws(0, false), 120);
});
