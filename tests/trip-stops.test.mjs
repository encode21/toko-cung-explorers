import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { boxesFilled, tripDay, tripStopAt } from "../src/game/touring/trip-stops.ts";
import { restAreas } from "../src/game/touring/model.ts";

test("every rest stop and the Jemplang post fill the card, the road between does not", () => {
  for (const { id, center, spawn } of restAreas.slice(1)) {
    assert.equal(tripStopAt(center)?.id, id);
    assert.equal(tripStopAt(spawn)?.id, id);
    assert.equal(tripStopAt([center[0] + 200, center[1], center[2]]), undefined);
  }
  assert.equal(tripStopAt([-8500, 850.83, -1800])?.id, "bromo");
  assert.equal(tripStopAt(restAreas[0].center), undefined, "GBK is where the trip starts");
});

test("either branch fills one box, and the card starts over at midnight in Jakarta", () => {
  assert.equal(boxesFilled(["mas", "pass", "bay", "bromo"]), 2);
  assert.equal(boxesFilled(["malang", "bay", "lake", "tea", "mas"]), 5);
  assert.equal(tripDay(Date.UTC(2027, 0, 4, 16, 59)), "2027-01-04");
  assert.equal(tripDay(Date.UTC(2027, 0, 4, 17, 1)), "2027-01-05");
});

test("the card shows what the server pays", async (t) => {
  const php = new URL("../../toko-cung/app/Services/World/WorldRoadside.php", import.meta.url);
  if (!existsSync(php)) return t.skip("no backend checkout");
  const source = readFileSync(php, "utf8");
  const card = await import("../src/game/touring/trip-stops.ts");
  for (const [name, pay] of Object.entries({
    STOP: card.STOP_PAY,
    CONVOY: card.CONVOY_PAY,
    BROMO: card.BROMO_PAY,
    FULL: card.FULL_PAY,
  }))
    assert.match(source, new RegExp(`const ${name} = ${pay};`));
});
