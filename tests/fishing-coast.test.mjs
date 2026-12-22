import test from "node:test";
import assert from "node:assert/strict";
import { atFishingSpot } from "../src/game/fishing/model.ts";
import { fishingSite } from "../src/game/fishing/float.ts";
import { FISHING_DECKS } from "../src/game/fishing/pier-layout.ts";
import { beachFloorY, CITY_WATERLINE, coastDistance } from "../src/game/swimming/model.ts";

test("both arms, walkway, plaza edges, beach jetty, and the rounded coast are fishable", () => {
  for (const p of [
    [-552, 1.03, -66],
    [-564, 1.03, -66],
    [-546, 1.03, -46],
    [-564, 1.03, -41],
    [-556, 1.03, -30],
    [-571, 0.44, -6],
    [-570, -0.24, 10],
    [-543, -0.27, -76],
    [-553, -0.27, 13],
  ]) {
    assert(atFishingSpot(p), String(p));
  }
  for (const p of [
    [-559, 1.03, -47],
    [-564, -1, -66],
    [-558, 0.79, -8],
    [-540, 0.79, -21],
    [-580, -1, -8],
    [-543, 4, 25],
    [-542, 0, -110],
  ]) {
    assert(!atFishingSpot(p), String(p));
  }
});

test("casts from each metre of fishable shoreline and dock land beyond the surf and decks", () => {
  let count = 0;
  for (let z = -104; z <= 68; z++)
    for (let x = -575; x <= -539; x++) {
      if (!atFishingSpot([x, beachFloorY(x, z) + 0.83, z]) && !atFishingSpot([x, 1.03, z]))
        continue;
      const { yaw, distance } = fishingSite(x, z);
      const fx = x + Math.sin(yaw) * distance,
        fz = z + Math.cos(yaw) * distance;
      assert(coastDistance(fx, fz) > CITY_WATERLINE + 1, `on land from ${x},${z}`);
      assert(
        !FISHING_DECKS.some(
          (d) => Math.abs(fx - d.x) < d.width / 2 + 1 && Math.abs(fz - d.z) < d.depth / 2 + 1,
        ),
        `on a deck from ${x},${z}`,
      );
      count++;
    }
  assert(count > 1000);
});
