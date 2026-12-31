import assert from "node:assert/strict";
import test from "node:test";
import { bubbleSpot, createWatch, watchPlayer } from "../src/game/companion/model.ts";

/** Seconds until the first hint, or null when nothing is said. */
function run(distanceAt, { moving = false, seconds = 60, w = createWatch(), key = "koko" } = {}) {
  for (let t = 0; t < seconds; t += 0.25) {
    const hint = watchPlayer(w, key, distanceAt(t), moving, 0.25);
    if (hint) return { hint, t };
  }
  return null;
}

test("standing still gets a hint after a few seconds, walking to the goal never does", () => {
  const still = run(() => 40);
  assert.equal(still.hint, "far");
  assert.ok(still.t >= 5 && still.t <= 9, String(still.t));
  assert.equal(
    run((t) => 200 - t * 3, { moving: true }),
    null,
  );
});

test("walking the wrong way is noticed later than standing still", () => {
  const away = run((t) => 40 + t * 3, { moving: true });
  assert.equal(away.hint, "far");
  assert.ok(away.t > run(() => 40).t);
});

test("hints are spaced out, and walking on from there keeps him quiet", () => {
  const w = createWatch();
  run(() => 40, { w });
  assert.ok(run(() => 40, { w }).t > 25);
  assert.equal(
    run((t) => 40 - t * 0.6, { w, moving: true }),
    null,
  );
});

test("arriving is said once per goal, and a new goal starts over", () => {
  const w = createWatch();
  assert.equal(run(() => 1, { w }).hint, "near");
  assert.equal(
    run(() => 1, { w }),
    null,
  );
  assert.ok(run(() => 30, { w, key: "romlah" }).t < 9);
});

test("without a place to walk to he waits longer", () => {
  assert.ok(run(() => null).t > 10);
});

test("the bubble stays next to him, on screen and out of the HUD corners", () => {
  for (const [w, h] of [
    [740, 360],
    [844, 390],
    [1280, 720],
  ])
    for (let x = 0; x <= w; x += 20)
      for (let y = 120; y <= h; y += 20) {
        const s = bubbleSpot(x, y, y + 60, false, w, h);
        const at = `${w}x${h} head ${x},${y}: ${JSON.stringify(s)}`;
        const [left, right, top] = [s.x - 90, s.x + 90, s.y - 84];
        assert.ok(left >= 0 && right <= w && top >= 0 && s.y <= h, at);
        assert.ok(top >= 178 || (left >= 270 && right <= w - 285), at);
        // The tail starts on the bubble and ends at his head.
        const slack = x < 60 || x > w - 60 ? 70 : 1; // Half out of view he is cut off anyway.
        assert.ok(Math.abs(s.x + s.lean - x) < slack && Math.abs(s.lean) <= 72, at);
      }
  assert.equal(bubbleSpot(9000, 100, 200, true, 740, 360).tail, "none");
});
