import assert from "node:assert/strict";
import test from "node:test";
import { busSight } from "../src/game/world/bus-tour.ts";

test("the bus names a nearby sight once and ignores far or interior places", () => {
  const market = busSight(104, 12, new Set());
  assert.equal(market?.id, "venue-market");
  assert.ok(market.detail.length > 0);
  assert.notEqual(busSight(104, 12, new Set(["venue-market"]))?.id, "venue-market");
  assert.equal(busSight(5000, 5000, new Set()), null);
  assert.equal(busSight(-3000, 0, new Set()), null, "venue interiors are not street sights");
});
