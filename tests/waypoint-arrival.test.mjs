import test from "node:test";
import assert from "node:assert/strict";
import { hasArrived } from "../src/game/navigation/arrival.ts";

test("guidance to a chosen place ends on arrival, tasks end with their own step", () => {
  const pier = [-564, 0.2, -66];
  assert(hasArrived("venue-fishing", pier, [-563, 1.03, -64.5]));
  assert(!hasArrived("venue-fishing", pier, [-560, 1.03, -66]));
  assert(!hasArrived("lrt-blok-m", [0, 0, 0], [0, 9, 0]), "Passing above on the LRT");
  assert(!hasArrived(null, pier, pier));
  for (const id of [
    "prolog-koko",
    "home-rest",
    "ojek-dropoff",
    "delivery-target",
    "warung-debt-3",
    "convoy-1",
  ])
    assert(!hasArrived(id, pier, pier), id);
});
