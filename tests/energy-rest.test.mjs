import test from "node:test";
import assert from "node:assert/strict";
import { askRest } from "../src/game/energy/model.ts";

const energy = (value, rest = false) => ({ value, max: 100, tired: value < 30, rest });

test("the player is asked to rest once per tired stage", () => {
  assert.equal(askRest(energy(38), energy(34)), false);
  assert.equal(askRest(energy(32), energy(28)), true);
  assert.equal(askRest(energy(28), energy(24)), false, "Dismissed: not again in this stage");
  assert.equal(askRest(energy(28, true), energy(24)), true, "Still open while playing on");
  assert.equal(askRest(energy(12), energy(8)), true, "Again when almost empty");
  assert.equal(askRest(energy(8, true), energy(60)), false, "Sleeping ends the invitation");
});
