import { test } from "node:test";
import assert from "node:assert/strict";
import {
  canRidePet,
  isGorillaCarry,
  petTravelMode,
  petTravelLabel,
  mountLook,
  remoteMount,
  wingedMount,
  usesJumpPose,
  flightSpeed,
  limitFlightVelocity,
  petFlight,
  hasWings,
  leaveSaddle,
  liftPet,
  mountPet,
  stopRide,
  usePetRide,
} from "../src/game/pets/ride.ts";
import { appearance, kinds } from "../src/game/pets/model.ts";
import { JUMP_SPEED } from "../src/game/player/movement.ts";
import { PET_PASSAGE, PET_DOOR, PET_SPAWN, isPetHouse } from "../src/game/pets/layout.ts";
import { BUILDING_LOTS, validateLots } from "../src/game/world/outdoor-layout.ts";
import { showroomWalkStep } from "../src/game/showroom/layout.ts";

test("only adopted, hatched adults of rideable species can be mounted locally and remotely", () => {
  const groundMounts = ["raptor", "kirana"];
  for (const [adopted, egg, bond, ok] of [
    [false, false, 203, false],
    [true, true, 203, false],
    [true, false, 202, false],
    [true, false, 203, true],
  ]) {
    for (const kind of groundMounts) {
      const pet = { kind, adopted, egg, bond };
      assert.equal(canRidePet(pet), ok, kind);
      assert.equal(petTravelMode(pet), ok ? "land" : null, kind);
      assert.equal(petTravelLabel(pet), ok ? "Tunggangi" : null, kind);
    }
    const gorilla = { kind: "gorila", adopted, egg, bond };
    assert.equal(canRidePet(gorilla), false);
    assert.equal(petTravelMode(gorilla), ok ? "carry" : null);
    assert.equal(petTravelLabel(gorilla), ok ? "Digendong" : null);
  }
  for (const invalid of [null, 0, -1, 1, 2, 3, 0.5, 40000]) {
    assert.equal(mountLook(invalid), null);
    assert.equal(wingedMount(invalid), false);
    assert.equal(usesJumpPose(invalid), false);
    assert.equal(isGorillaCarry(invalid), false);
  }
  for (const kind of kinds) {
    const flies = ["naga", "pegasus", "feniks", "naga_merah", "naga_mecha", "celestial"].includes(
      kind,
    );
    const canRide = flies || groundMounts.includes(kind);
    assert.equal(canRidePet({ kind, adopted: true, egg: false, bond: 203 }), canRide, kind);
    for (const stage of [0, 1, 2, 3, 4]) {
      const look = appearance(kind, stage, 3);
      const carry = stage === 3 && kind === "gorila";
      const expected = (stage === 3 && canRide) || carry ? look : null;
      assert.equal(isGorillaCarry(look), carry, kind);
      assert.equal(usesJumpPose(look), carry || (kind === "kirana" && stage === 3), kind);
      assert.equal(mountLook(look), expected, kind);
      assert.equal(wingedMount(look), stage === 3 && flies, kind);
      mountPet(look);
      assert.equal(usePetRide.getState().look, expected, kind);
      liftPet(0.89);
      assert.equal(usePetRide.getState().target !== null, stage === 3 && flies);
      stopRide();
    }
  }
});

test("Bromo riders show their own mount to other players, including ground pets", () => {
  for (const kind of ["kirana", "gorila", "raptor", "pegasus", "celestial"]) {
    const look = appearance(kind, 3);
    assert.equal(remoteMount(look, true), look);
    assert.equal(remoteMount(look, false), look);
  }
  assert.equal(remoteMount(undefined, true), "horse");
  assert.equal(remoteMount(undefined, false), null);
});

test("switching to Kirana clears flight and restores ordinary jumps", (t) => {
  t.after(stopRide);
  mountPet(appearance("pegasus", 3));
  liftPet(4);
  const dt = 1 / 60;
  const pilot = { pitch: -0.6, forward: 1, speed: 13.3, floorY: 0.83, boost: true };
  assert.ok(flightSpeed(4, 0, false, dt, pilot) > 0);
  assert.ok(petFlight.wind > 0 && petFlight.rush > 0);
  leaveSaddle();
  assert.equal(usePetRide.getState().landing, true);

  const look = appearance("kirana", 3);
  mountPet(look);
  assert.deepEqual(usePetRide.getState(), { look, target: null, landing: false });
  assert.equal(wingedMount(look), false);
  assert.equal(usesJumpPose(look), true);
  assert.equal(petFlight.vertical, 0);
  assert.equal(petFlight.rush, 0);
  assert.equal(petFlight.wind, 0);
  for (const [y, vy] of [
    [0.83, JUMP_SPEED],
    [1.85, 0],
    [1.3, -4],
  ]) {
    liftPet(y, pilot.pitch);
    assert.equal(flightSpeed(y, vy, false, dt, pilot), null);
    assert.equal(usePetRide.getState().target, null);
  }
  leaveSaddle();
  assert.equal(usePetRide.getState().look, null);
});

test("flying pets rise, hold altitude and land before F releases the rider", () => {
  assert.deepEqual(kinds.filter(hasWings), [
    "naga",
    "pegasus",
    "feniks",
    "naga_merah",
    "naga_mecha",
    "celestial",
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
    assert.ok(Math.abs(y - 2.145) < 0.01);
    liftPet(y);
    liftPet(y);
    assert.ok(Math.abs(usePetRide.getState().target - 4.645) < 0.01);
    for (let i = 0; i < 20; i++) liftPet(y);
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

test("a fresh tilt steers only while flying forward and stabilizes at the new height", () => {
  for (const hz of [20, 60, 144]) {
    mountPet(appearance("pegasus", 3));
    let y = 0.83,
      v = 0;
    const input = { pitch: -0.72, forward: 1, speed: 10, floorY: y, boost: false };
    function fly(seconds, overrides = {}) {
      Object.assign(input, overrides);
      for (let i = 0; i < seconds * hz; i++) {
        v = flightSpeed(y, v, false, 1 / hz, input);
        y += v / hz;
        assert.ok(y >= input.floorY && y <= 22.00001);
      }
    }
    liftPet(y, -1.42);
    fly(2, { pitch: -0.78 });
    assert.ok(Math.abs(y - 2.08) < 0.01, "launch inherited the camera pitch");
    fly(1, { pitch: 0.91, forward: 0 });
    assert.ok(Math.abs(y - 2.08) < 0.01, "looking around changed altitude");
    fly(2, { pitch: -0.6, forward: 1 });
    assert.ok(y > 11 && v > 5);
    fly(1, { pitch: 1 });
    assert.ok(y < 8 && v < -7);
    const release = y;
    fly(2, { pitch: 0.18 });
    assert.ok(Math.abs(v) < 0.01 && Math.abs(y - release) < 1);
    fly(5, { pitch: -0.7 });
    assert.ok(Math.abs(y - 22) < 0.01);
    fly(5, { pitch: 1, floorY: 3.5 });
    assert.ok(Math.abs(y - 4.35) < 0.01, "dive failed to clear roof or water");
    leaveSaddle();
    fly(0.1);
    assert.ok(v < 0);
    const abort = y;
    liftPet(y, input.pitch);
    fly(2);
    assert.ok(Math.abs(y - abort - 1.25) < 0.01, "cancelled landing jumped back to old target");
    stopRide();
  }
});

test("a fast glide builds wind only at speed, preserves the movement budget, and resets", () => {
  mountPet(appearance("naga_mecha", 3));
  liftPet(8);
  const input = { pitch: 0.18, forward: 1, speed: 0, floorY: 0.83, boost: true };
  let y = 8,
    v = 0;
  function tick() {
    v = flightSpeed(y, v, false, 1 / 60, input);
    const walk = { x: 10, z: 9 };
    limitFlightVelocity(walk, v);
    assert.ok(Math.hypot(walk.x, v, walk.z) <= 13.50001);
    y += v / 60;
  }
  for (let i = 0; i < 60; i++) tick();
  assert.ok(petFlight.rush > 0.98 && petFlight.wind === 0);
  input.speed = 13.3;
  for (let i = 0; i < 60; i++) tick();
  assert.ok(petFlight.wind > 0.99);
  Object.assign(input, { boost: false, speed: 10 });
  for (let i = 0; i < 90; i++) tick();
  assert.ok(petFlight.wind < 0.01 && petFlight.rush < 0.02);
  input.pitch = 1;
  for (let i = 0; i < 45; i++) tick();
  assert.ok(petFlight.rush > 0.9, "diving should accelerate without Shift");
  stopRide();
  assert.equal(petFlight.rush + petFlight.wind + petFlight.vertical, 0);
});
