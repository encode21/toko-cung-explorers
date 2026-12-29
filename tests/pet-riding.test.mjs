import { test } from "node:test";
import assert from "node:assert/strict";
import {
  adultPet,
  flightSpeed,
  hasWings,
  leaveSaddle,
  liftPet,
  mountPet,
  stopRide,
  usePetRide,
} from "../src/game/pets/ride.ts";
import { appearance, kinds } from "../src/game/pets/model.ts";
import { PET_PASSAGE, PET_DOOR, PET_SPAWN, isPetHouse } from "../src/game/pets/layout.ts";
import { BUILDING_LOTS, validateLots } from "../src/game/world/outdoor-layout.ts";
import { showroomWalkStep } from "../src/game/showroom/layout.ts";

test("only adopted, hatched adults are mounts, including Oyen", () => {
  for (const [adopted, egg, bond, ok] of [
    [false, false, 435, false],
    [true, true, 435, false],
    [true, false, 434, false],
    [true, false, 435, true],
  ])
    assert.equal(adultPet({ adopted, egg, bond }), ok);
  for (const kind of kinds) {
    for (const stage of [0, 1, 2, 3, 4]) {
      const look = appearance(kind, stage, 3);
      mountPet(look);
      assert.equal(usePetRide.getState().look, stage === 3 ? look : null);
      liftPet(0.89);
      assert.equal(
        usePetRide.getState().target !== null,
        stage === 3 && ["naga", "pegasus", "feniks", "naga_merah", "naga_mecha"].includes(kind),
      );
      stopRide();
    }
  }
});
test("flying pets rise, hold altitude and land before F releases the rider", () => {
  assert.deepEqual(kinds.filter(hasWings), [
    "naga",
    "pegasus",
    "feniks",
    "naga_merah",
    "naga_mecha",
  ]);
  for (const dt of [1 / 20, 1 / 60, 1 / 144]) {
    mountPet(appearance("naga", 3));
    let y = 0.895,
      v = 0;
    liftPet(y);
    for (let t = 0; t < 4; t += dt) {
      v = flightSpeed(y, v, y <= 0.9, dt);
      assert.ok(v <= 4.8);
      y += v * dt;
    }
    assert.ok(Math.abs(y - 5.895) < 0.01);
    for (let i = 0; i < 6; i++) liftPet(y);
    assert.equal(usePetRide.getState().target, 22);
    leaveSaddle();
    assert.ok(flightSpeed(y, v, false, dt) < 0);
    assert.ok(usePetRide.getState().look);
    assert.equal(flightSpeed(0.9, -1, true, dt), null);
    assert.equal(usePetRide.getState().target, null);
    assert.ok(usePetRide.getState().look);
    leaveSaddle();
    assert.equal(usePetRide.getState().look, null);
  }
});
test("yellow rings leave walkable room on both sides of the shop", () => {
  const lot = BUILDING_LOTS.find((l) => l.id === "kampung-shop-2");
  assert.deepEqual(validateLots(), []);
  assert.equal(PET_DOOR[2], lot.z + (1.45 * lot.width) / 7);
  assert.equal(PET_PASSAGE.cityReturn, PET_DOOR);
  assert.ok(PET_PASSAGE.entry.walkTo[0] + 0.38 < lot.x - lot.depth / 2);
  assert.ok(PET_PASSAGE.exit.marker[2] - PET_SPAWN[2] > 1.8);
  assert.ok(isPetHouse(PET_SPAWN[0], PET_SPAWN[2]));
  for (const { marker, walkTo } of [PET_PASSAGE.entry, PET_PASSAGE.exit]) {
    const distance = Math.hypot(marker[0] - walkTo[0], marker[2] - walkTo[2]);
    assert.equal(showroomWalkStep(distance, false), "walk");
    assert.equal(showroomWalkStep(0, false), "arrive");
    assert.equal(showroomWalkStep(distance, true), "fail");
  }
});
