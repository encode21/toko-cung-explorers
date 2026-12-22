import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createFollower,
  follow,
  petLook,
  strayPosition,
  strayTarget,
} from "../src/game/pets/model.ts";

const layout = { origin: [6000, 0, 3000], house_spacing: 24, house_offset: 18 };

test("the stray waits where WorldPets checks the player's position", () => {
  const at = (number) => strayPosition({ layout, home: { gang: 1, number } }, [10.4, 3.4]);
  assert.deepEqual(at(1), [5992.4, 0, 3013.4]);
  assert.deepEqual(at(2), [6007.6, 0, 3013.4]);
  assert.deepEqual(at(3), [5992.4, 0, 3037.4]);
});

test("the stray warms up with trust and never leaves the feeding reach", () => {
  const spot = [0, 0, 0];
  assert.ok(strayTarget(0, spot, [1, 0, 0])[0] < 0, "shy: backs away");
  assert.ok(strayTarget(1, spot, [5, 0, 0])[0] > 1, "curious: comes closer");
  assert.ok(strayTarget(2, spot, [5, 0, 0])[0] > strayTarget(1, spot, [5, 0, 0])[0]);
  assert.deepEqual(strayTarget(2, spot, [20, 0, 0]), spot);
  for (const trust of [0, 1, 2])
    for (let d = 0; d < 9; d += 0.25)
      // Server reach is 4 m around the spot; the button shows within 2.6 m of the cat.
      if (Math.abs(strayTarget(trust, spot, [d, 0, 0])[0] - d) < 0.9)
        assert.ok(d <= 4, `trust ${trust} at ${d} m`);
});

test("the cat follows the owner's footsteps around a corner and stops beside them", () => {
  const f = createFollower([0, 0, 0], 0);
  const walk = (x, z, seconds) => {
    for (let i = 0; i < seconds * 60; i++) follow(f, [x(i / 60), 0, z(i / 60)], 0, 1 / 60);
  };
  walk(
    () => 0,
    (t) => t * 4,
    2.5,
  );
  walk(
    (t) => t * 4,
    () => 10,
    1,
  );
  assert.ok(Math.abs(f.position[0]) < 0.4 || f.position[2] > 9.6, "no cut through the corner");
  walk(
    () => 4,
    () => 10,
    3,
  );
  // Creeping up to the stopping distance must end, or the cat walks on the spot forever.
  const g = createFollower([0, 0, 0], 0);
  for (let i = 0; i < 300; i++) follow(g, [0.1, 0, 3.3], 0, 1 / 47);
  assert.ok(g.speed === 0 && g.idle > 1);
  const gap = Math.hypot(4 - f.position[0], 10 - f.position[2]);
  assert.ok(gap > 0.8 && gap < 1.6, `rests at ${gap}`);
  assert.ok(f.speed === 0 && f.idle > 1);
  follow(f, [500, 0, 500], 0, 1 / 60);
  assert.ok(Math.hypot(500 - f.position[0], 500 - f.position[2]) < 1, "teleports along");
});

test("rewards change the look other players see", () => {
  const pet = (n) => ({
    levels: ["trick", "collar", "scarf"].map((reward, i) => ({ reward, reached: i < n })),
  });
  assert.deepEqual(
    [0, 1, 2, 3].map((n) => petLook(pet(n))),
    [1, 1, 2, 3],
  );
});
