import assert from "node:assert/strict";
import test from "node:test";
import { CITY_LAMP_POSITIONS } from "../src/game/world/city-street-fixtures.ts";
import { WORKSHOPS } from "../src/game/world/expansion-plan.ts";
import { TREE_SPOTS } from "../src/game/world/street-props.ts";
import { BUILDING_LOTS } from "../src/game/world/outdoor-layout.ts";
import { servicePose, workshopApproach } from "../src/game/vehicles/workshop.ts";

for (const {
  label,
  lotId,
  position: [x, , z],
} of WORKSHOPS) {
  const lot = BUILDING_LOTS.find((building) => building.id === lotId);
  function approach(distance, side = 0) {
    const forward = distance + lot.depth / 2;
    const sin = Math.sin(lot.rotation);
    const cos = Math.cos(lot.rotation);
    return {
      x: lot.x + forward * sin + side * cos,
      z: lot.z + forward * cos - side * sin,
      y: 0,
      yaw: lot.rotation + Math.PI,
      speed: 4,
    };
  }
  test(`${label} opens ahead of arrival and ignores passing traffic`, () => {
    const p = approach(3.5);
    assert.equal(workshopApproach(lot, approach(10)), "away");
    assert.equal(workshopApproach(lot, approach(8)), "near");
    assert.equal(workshopApproach(lot, approach(3.5, 2.1)), "near");
    assert.equal(workshopApproach(lot, approach(3.5, 4)), "away");
    assert.equal(workshopApproach(lot, { ...p, yaw: p.yaw + Math.PI / 2 }), "away");
    assert.equal(workshopApproach(lot, { ...p, yaw: lot.rotation }), "away");
    assert.equal(workshopApproach(lot, { ...p, gang: 1 }), "away");
    assert.equal(workshopApproach(lot, { ...p, y: 3 }), "away");
    assert.equal(workshopApproach(lot, p), "entry");
    assert.equal(workshopApproach(lot, { ...approach(4.3), speed: 17 }), "entry");
  });
  test(`${label} aligns the car, then reverses to its exact starting pose`, () => {
    const parked = { ...approach(3.5, 0.85), speed: 0 };
    parked.yaw -= 0.3;
    const s = { lot, parked, automatic: true, phase: "enter", start: 100, duration: 1650 };
    const exit = { ...s, phase: "exit" };
    const { x, y, z, yaw } = parked;
    assert.deepEqual(servicePose(exit, 1750), { x, y, z, yaw });
    const inside = servicePose({ ...s, phase: "quote" }, 100);
    assert.equal(inside.x, lot.x);
    assert.equal(inside.z, lot.z);
    assert.deepEqual(inside, servicePose(exit, 100));
    assert.deepEqual(servicePose(s, 925), servicePose(exit, 925));
    assert.equal(parked.speed, 0);
  });
  test(`${label} keeps the approach clear of trees, planters and replacement lamps`, () => {
    const inBay = (px, pz) => Math.hypot(px - x, pz - z) <= 3;
    assert.deepEqual(
      TREE_SPOTS.filter((tree) => inBay(tree.x, tree.z)),
      [],
    );
    assert.deepEqual(
      CITY_LAMP_POSITIONS.filter(([lx, , lz]) => inBay(lx, lz)),
      [],
    );
  });
}
