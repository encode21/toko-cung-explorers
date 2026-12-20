import assert from "node:assert/strict";
import test from "node:test";
import { HORNS, hornModel } from "../src/game/audio/vehicle-horns.ts";
import { RIDE_MODELS } from "../src/game/vehicles/definitions.ts";

test("each playable model has a distinct horn for the driver and nearby listeners", () => {
  const profiles = new Set();
  for (const model of RIDE_MODELS) {
    assert.equal(hornModel(model, false), model);
    const [tones, resonance, duration] = HORNS[model];
    assert(tones.length && tones.every((hz) => hz > 0 && hz < resonance));
    assert(duration > 0.05 && duration < 0.45);
    profiles.add(tones.join(","));
  }
  assert.equal(profiles.size, RIDE_MODELS.length);
  assert.equal(hornModel(undefined, true), "motorcycle");
  assert.equal(hornModel("toString", false), "car");
});
