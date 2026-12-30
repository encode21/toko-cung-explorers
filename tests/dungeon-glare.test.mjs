import assert from "node:assert/strict";
import test from "node:test";
import { glareGain } from "../src/game/arena/glare.ts";

test("stacked casts dim by graphics tier and recover slowly", () => {
  assert.equal(glareGain(1, 40, 0.016, "HIGH"), 1);
  assert.equal(glareGain(1, 0, 0.016, "LOW"), 1);
  const low = glareGain(1, 5, 0.016, "LOW");
  assert.ok(low * 5 <= 0.5 + 1e-9);
  assert.ok(low < glareGain(1, 5, 0.016, "MEDIUM"));
  const next = glareGain(low, 0, 0.1, "LOW");
  assert.ok(next > low && next <= low + 0.051);
});
