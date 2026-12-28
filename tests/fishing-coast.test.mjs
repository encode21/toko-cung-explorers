import test from "node:test";
import assert from "node:assert/strict";
import { atFishingSpot } from "../src/game/fishing/model.ts";
import { coastalSpot } from "../src/game/fishing/coast.ts";
import { fishingSite } from "../src/game/fishing/float.ts";
import { FISHING_DECKS } from "../src/game/fishing/pier-layout.ts";
import { beachFloorY, CITY_WATERLINE, coastDistance, waterAt } from "../src/game/swimming/model.ts";
import { nearMooredSpeedboat } from "../src/game/seribu/speedboat-docks.ts";
import {
  SX,
  POOL_Y,
  SERIBU_BOATS,
  SERIBU_DECKS,
  seribuFloorY,
  shoreDistance,
} from "../src/game/seribu/model.ts";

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
      assert(!nearMooredSpeedboat(fx, fz), `on the speedboat from ${x},${z}`);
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

test("Seribu permits fishing from its outer beaches and piers, never from the resort pool or villas", () => {
  for (const p of [
    [SX - 34, 1.03, -52],
    [SX + 24, 1.03, -93],
    [SX - 80, 1.03, 24],
    [SX - 25, -0.37, 58],
    [SX - 26, -0.37, -114],
  ]) {
    assert.equal(coastalSpot(p), "Kepulauan Seribu", String(p));
  }
  for (const p of [
    [SX - 34, -1.2, -52],
    [SX + 11, 1.03, -75],
    [SX - 102, 1.03, 24],
    [SX - 36, -0.37, 33],
    [SX - 36, 1.03, 34],
    [SX + 24, -0.37, -36],
    [SX - 25, 4, 58],
    [SX - 25, -1.2, 68],
  ]) {
    assert(!atFishingSpot(p), String(p));
  }
});

test("fishing around the eastern pond starts on dry land and casts inward at the pond water level", () => {
  for (const [dx, dz] of [
    [0, -14],
    [0, 16],
    [-8, 0],
    [10, 0],
  ]) {
    assert.equal(coastalSpot([SX + 24 + dx, 1.03, -22 + dz]), "Kolam Pancing");
  }
  for (const p of [
    [SX + 24, -0.1, -22],
    [SX + 24, 1.03, -35.9],
    [SX + 34.1, 1.03, -22],
    [SX + 24, 1.03, -5.9],
  ])
    assert(!atFishingSpot(p), String(p));
  for (let degrees = 0; degrees < 360; degrees++) {
    const angle = (degrees * Math.PI) / 180;
    const x = SX + 24 + 9 * Math.sin(angle),
      z = -22 + 15 * Math.cos(angle);
    assert.equal(coastalSpot([x, 1.03, z]), "Kolam Pancing");
    assert.equal(waterAt(x, z), null);
    const { yaw, distance } = fishingSite(x, z);
    const target = waterAt(x + Math.sin(yaw) * distance, z + Math.cos(yaw) * distance);
    assert.equal(target?.surface, POOL_Y);
    assert(target.depth > 1);
  }
});

test("casts from the Seribu coast reach open sea clear of speedboats and villa platforms", () => {
  let count = 0;
  for (let z = -155; z <= 155; z++)
    for (let x = SX - 155; x <= SX + 155; x++) {
      if (coastalSpot([x, 1.03, z]) === "Kolam Pancing") continue;
      if (!atFishingSpot([x, seribuFloorY(x, z) + 0.83, z]) && !atFishingSpot([x, 1.03, z]))
        continue;
      const { yaw, distance } = fishingSite(x, z);
      const fx = x + Math.sin(yaw) * distance,
        fz = z + Math.cos(yaw) * distance;
      assert(shoreDistance(fx, fz) > 1.5, `on land from ${x},${z}`);
      assert(!nearMooredSpeedboat(fx, fz), `on the speedboat from ${x},${z}`);
      assert(
        !SERIBU_BOATS.some((b) => Math.abs(fx - b.x) < 2.2 && Math.abs(fz - b.z) < 5.3),
        `on a boat from ${x},${z}`,
      );
      assert(
        !SERIBU_DECKS.some(
          (d) => Math.abs(fx - d.x) < d.width / 2 + 1 && Math.abs(fz - d.z) < d.depth / 2 + 1,
        ),
        `on a deck from ${x},${z}`,
      );
      count++;
    }
  assert(count > 2000);
});

test("casts beside the speedboat boarding points keep the line clear of moored hulls", () => {
  for (const [x, z] of [
    [-551.5, -42],
    [SX - 35, -52],
    [SX - 45, -60],
  ]) {
    const { yaw, distance } = fishingSite(x, z);
    for (let i = 1; i < distance; i++) {
      const fx = x + Math.sin(yaw) * i,
        fz = z + Math.cos(yaw) * i;
      assert(!nearMooredSpeedboat(fx, fz));
      assert(!SERIBU_BOATS.some((b) => Math.abs(fx - b.x) < 2.2 && Math.abs(fz - b.z) < 5.3));
    }
  }
});
