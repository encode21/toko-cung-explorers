import test from "node:test";
import assert from "node:assert/strict";
import { FISHING_DECKS, FISHING_RAILS } from "../src/game/fishing/pier-layout.ts";
import {
  FISHING_DROPOFF_RADIUS,
  FISHING_ENTRANCE,
  FISHING_SPOT,
  fishingApproach,
} from "../src/game/fishing/model.ts";
import { roadRoute } from "../src/game/navigation/roads.ts";
import { cityBusLegs } from "../src/game/world/bus-routes.ts";
import {
  waterAt,
  coastalTerrain,
  beachApproach,
  BEACH_DESTINATION,
} from "../src/game/swimming/model.ts";

test("drivers reach the gangway via Pesisir Barat and can walk on from either lane", () => {
  const [x, , z] = FISHING_ENTRANCE;
  for (const from of [
    { x: 26, z: -11 },
    { x: 0, z: 18 },
    { x: -530, z: 4, yaw: Math.PI },
  ]) {
    const end = roadRoute(from, { x, z }, FISHING_DROPOFF_RADIUS).at(-1);
    assert.equal(end.name, "Jl. Pesisir Barat");
    assert.equal(end.z, FISHING_DECKS[0].z);
  }
  for (const lane of [-531.6, -528.4]) {
    assert.deepEqual(roadRoute({ x: lane, z: z - 1 }, { x, z }, FISHING_DROPOFF_RADIUS), []);
    assert.deepEqual(fishingApproach([lane, 0.83, z - 1]), FISHING_ENTRANCE);
    assert.deepEqual(fishingApproach([lane, 0.83, z]), [-551, 0.2, -47]);
  }
  const north = roadRoute({ x: -528.4, z: -55, yaw: 0 }, { x, z }, FISHING_DROPOFF_RADIUS);
  assert.equal(north.length, 2, "no detour around the block when arriving from Mahakam");
  assert.equal(north.at(-1).z, z);
});

test("connected dry decks lead from the west coast to the fishing point above open sea", () => {
  assert(FISHING_DECKS[0].x + FISHING_DECKS[0].width / 2 > -540);
  const reached = new Set([0]);
  for (let pass = 0; pass < FISHING_DECKS.length; pass++)
    FISHING_DECKS.forEach((a, i) =>
      FISHING_DECKS.forEach((b, j) => {
        if (
          reached.has(i) &&
          Math.abs(a.x - b.x) <= (a.width + b.width) / 2 + 0.001 &&
          Math.abs(a.z - b.z) <= (a.depth + b.depth) / 2 + 0.001
        )
          reached.add(j);
      }),
    );
  assert.equal(reached.size, FISHING_DECKS.length);
  const [x, y, z] = FISHING_SPOT;
  assert(
    FISHING_DECKS.some((d) => Math.abs(x - d.x) < d.width / 2 && Math.abs(z - d.z) < d.depth / 2),
  );
  assert(waterAt(x, z).surface < y);
  assert(waterAt(x + 0.45, z - 4.8).depth > 2, "bobber lands in the sea beyond the deck");
  assert.equal(waterAt(42, -45), null, "old pond is dry");
  const { vertices, indices } = coastalTerrain();
  assert(
    indices.some((_, i) => {
      if (i % 3) return false;
      const triangle = [0, 1, 2].map((n) => indices[i + n] * 3);
      const cx = triangle.reduce((sum, p) => sum + vertices[p], 0) / 3;
      const cz = triangle.reduce((sum, p) => sum + vertices[p + 2], 0) / 3;
      return Math.abs(cx + 540) < 2 && Math.abs(cz + 47) < 2;
    }),
    "gangway starts on the coastal terrain",
  );
});

test("the beach and fishing arrows lead along dry land and the gangway in both directions", () => {
  const beach = BEACH_DESTINATION.position;
  for (const [from, to, guide] of [
    [beach, FISHING_SPOT, fishingApproach],
    [[-503, 0.83, -56], FISHING_SPOT, fishingApproach],
    [FISHING_SPOT, beach, beachApproach],
  ]) {
    let [x, , z] = from;
    for (let i = 0; i < 500 && Math.hypot(x - to[0], z - to[2]) > 0.3; i++) {
      const [tx, , tz] = guide([x, 0.83, z]);
      const distance = Math.hypot(tx - x, tz - z);
      assert(distance > 0, "guidance must advance");
      x += (0.25 * (tx - x)) / distance;
      z += (0.25 * (tz - z)) / distance;
      const deck = FISHING_DECKS.some(
        (d) => Math.abs(x - d.x) <= d.width / 2 && Math.abs(z - d.z) <= d.depth / 2,
      );
      assert(deck || !waterAt(x, z), `route enters water at ${x},${z}`);
    }
    assert(Math.hypot(x - to[0], z - to[2]) <= 0.3);
  }
});

test("pier railings and piles leave the full-size bus turnaround clear", () => {
  const path = cityBusLegs("gerbang", "pasar")[0].path;
  for (let i = 1; i < path.length; i++) {
    const from = path[i - 1],
      to = path[i];
    const yaw = Math.atan2(to.x - from.x, to.z - from.z);
    for (const [x0, z0, x1, z1] of FISHING_RAILS) {
      const steps = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.4);
      for (let j = 0; j <= steps; j++) {
        const dx = x0 + ((x1 - x0) * j) / steps - from.x;
        const dz = z0 + ((z1 - z0) * j) / steps - from.z;
        const side = dx * Math.cos(yaw) - dz * Math.sin(yaw);
        const along = dx * Math.sin(yaw) + dz * Math.cos(yaw);
        assert(Math.abs(side) > 1.55 || Math.abs(along) > 5.8, "bus sweep intersects pier railing");
      }
    }
  }
});
