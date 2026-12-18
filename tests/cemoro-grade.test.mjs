import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { elevation, pavedFrom, routes, setHeightData } from "../src/game/bromo/model.ts";

setHeightData(readFileSync(new URL("../public/assets/bromo/height.bin", import.meta.url)).buffer);
const road = routes.cemoro;

test("Cemoro keeps its climb but both lanes and shoulders support a level axle", () => {
  // The centre line alone misses steep triangle edges between samples.
  let climb = 0;
  for (let i = pavedFrom.cemoro; i < road.length - 1; i++) {
    const [x, z] = road[i],
      [a, b] = road[i + 1];
    const length = Math.hypot(a - x, b - z);
    const dx = (a - x) / length,
      dz = (b - z) / length;
    const height = (u, v) => elevation(x + dx * u + dz * v, z + dz * u - dx * v);
    for (let step = 0; step < 10; step++) {
      const u = (length * step) / 10;
      climb = Math.max(climb, height(u, 0) - elevation(...road[pavedFrom.cemoro]));
      for (let v = -5; v <= 5; v += 0.5) {
        // Use the same two-metre sample as PlayerVehicles' banking calculation.
        const roll = Math.atan2(Math.abs(height(u, v + 1) - height(u, v - 1)), 2);
        const grade = Math.abs(height(u + 2, v) - height(u - 2, v)) / 4;
        assert.ok(roll < (4 * Math.PI) / 180, `crossfall at segment ${i}, offset ${v}`);
        assert.ok(grade < 0.21, `grade at segment ${i}, offset ${v}`);
      }
    }
  }
  assert.ok(climb > 80);
});

test("Cemoro village sits on the hillside with a level turning area at the road end", () => {
  for (let i = 1; i < road.length; i++) {
    const [x, z] = road[i];
    if (z > -7650) continue;
    const [a, b] = road[i - 1];
    const yaw = Math.atan2(x - a, z - b);
    for (const offset of [-25, 25]) {
      const y = elevation(x + offset * Math.cos(yaw), z - offset * Math.sin(yaw));
      assert.ok(Math.abs(y - elevation(x, z)) < 3, `artificial embankment at ${i}`);
    }
  }
  const [x, z] = road.at(-1);
  for (let i = 0; i < 36; i++) {
    const angle = (Math.PI * i) / 18;
    const y = elevation(x + 9 * Math.cos(angle), z + 9 * Math.sin(angle));
    assert.ok(Math.abs(y - elevation(x, z)) < 0.1);
  }
});
