import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import {
  BAR,
  DECK_Y,
  LOBBY,
  PATHS,
  POOL_Y,
  SERIBU_COUNTER,
  SERIBU_DECK_PANELS,
  SERIBU_DOCK,
  SERIBU_SEA,
  SUITE,
  SX,
  VILLAS,
  inSeribu,
  seribuFloorY,
} from "../src/game/seribu/model.ts";
import { SERIBU_SEATS } from "../src/game/seribu/seats.ts";
import { trees } from "../src/game/seribu/foliage.ts";
import { shouldSwim, waterAt } from "../src/game/swimming/model.ts";
import { availableBenchSeat, benchSeatClaims } from "../src/game/world/bench-occupancy.ts";
import { travelPhoto } from "../src/ui/hud/travel-photo.ts";

function onDeck(x, z) {
  return SERIBU_DECK_PANELS.some(
    (d) => Math.abs(x - d.x) <= d.width / 2 && Math.abs(z - d.z) <= d.depth / 2,
  );
}

test("island paths and boardwalks connect the landing, resort, tackle shop and all villas", () => {
  const [x, , z] = SERIBU_DOCK.spawn;
  assert.ok(inSeribu(x, z) && onDeck(x, z));
  assert.equal(VILLAS.filter((v) => v.deluxe).length, 1);
  assert.equal(VILLAS.length, 5);
  const routes = [
    [
      [x - SX, z],
      [-34, -38],
      [7, -38],
    ],
    [
      [24, -54],
      [24, -93],
    ],
    ...VILLAS.map((v) => {
      const z = v.deluxe ? v.z - SUITE.entryX : v.z;
      return [
        [v.deluxe ? -66 : 24, z],
        [v.deluxe ? v.x + SUITE.span / 2 : v.x, z],
      ];
    }),
    ...PATHS,
  ];
  for (const path of routes) {
    for (let i = 1; i < path.length; i++) {
      const [u, v] = path[i - 1],
        [a, b] = path[i];
      for (let k = 0; k <= 100; k++) {
        const x = SX + u + ((a - u) * k) / 100,
          z = v + ((b - v) * k) / 100;
        assert.ok(onDeck(x, z) || seribuFloorY(x, z) >= 0, "gap at " + [x, z]);
        assert.ok(
          trees.every(([tx, tz]) => Math.hypot(x - SX - tx, z - tz) > 0.6),
          "trunk at " + [x, z],
        );
      }
    }
  }
  for (const [x, z] of [
    [SERIBU_COUNTER[0], SERIBU_COUNTER[2]],
    [SX + BAR.x, BAR.z],
    [SX + LOBBY.x, LOBBY.z],
  ]) {
    assert.equal(seribuFloorY(x, z), DECK_Y);
    assert.equal(waterAt(x, z), null);
  }
});

test("pool and sea are swimmable at their own levels and the landing stays dry", () => {
  for (const [x, z, y] of [
    [-36, 23, POOL_Y],
    [24, -22, POOL_Y],
    [55, -70, SERIBU_SEA],
  ]) {
    const water = waterAt(SX + x, z);
    assert.equal(water.surface, y);
    assert.ok(shouldSwim(water, water.floor, false));
  }
  const [x, y, z] = SERIBU_DOCK.boarding;
  assert.ok(!shouldSwim(waterAt(x, z), y, false));
});

test("bar and lobby have individual seats, shared sofa occupancy and dry dismounts", () => {
  const common = SERIBU_SEATS.filter((s) => /^seribu-(bar|lobi)-/.test(s.id));
  assert.equal(new Set(common.map((s) => s.id)).size, 13);
  for (const seat of common) {
    const [x, y, z] = seat.standPosition;
    assert.equal(seribuFloorY(x, z), y);
    const claims = benchSeatClaims([{ id: "peer", seatId: seat.id }]);
    const other = availableBenchSeat(seat, claims);
    if (seat.id.startsWith("seribu-bar")) assert.equal(other, undefined);
    else {
      assert.equal(other.benchId, seat.benchId);
      assert.notEqual(other.id, seat.id);
    }
  }
});

test("island travel art exists in the production public directory", () => {
  const { file } = travelPhoto("seribu");
  assert.equal(file, "/assets/travel/seribu.webp");
  assert.ok(existsSync(new URL("../public" + file, import.meta.url)));
});
