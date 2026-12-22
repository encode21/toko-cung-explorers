import assert from "node:assert/strict";
import test from "node:test";
import { unstampedDestinations } from "../src/game/adventure/place-stamps.ts";

test("only stamps the server offers and the player lacks are marked on the map", () => {
  assert.equal(unstampedDestinations(null, ["gbk"]).size, 0, "unknown passport marks nothing");
  const marks = unstampedDestinations(["monas"], ["monas", "gbk", "beach"]);
  assert.deepEqual([...marks].sort(), ["venue-beach", "venue-gbk"]);
  assert.ok(!unstampedDestinations([], ["monas"]).has("venue-ragunan"), "older server");
});
