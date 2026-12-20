import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import test from "node:test";
import { parkingFor, parkingRoute } from "../src/game/navigation/roads.ts";
import { CITY_LAMP_POSITIONS } from "../src/game/world/city-street-fixtures.ts";
import { MONAS, WORKSHOPS } from "../src/game/world/expansion-plan.ts";
import { PIT_BAY, PIT_WORKSHOP } from "../src/game/mandalika/model.ts";
import { TREE_SPOTS } from "../src/game/world/street-props.ts";
import { JAKARTA_BLOCKS, JAKARTA_SIDEWALKS } from "../src/game/world/jakarta.ts";
import {
  BUILDING_LOTS,
  DRIVEWAYS,
  buildingBounds,
  contains,
  intersects,
  rect,
} from "../src/game/world/outdoor-layout.ts";
import { servicePose, workshopApproach, workshopStop } from "../src/game/vehicles/workshop.ts";

test("only the second branch moves, with a clear approach from Medan Merdeka Selatan", () => {
  assert.equal(WORKSHOPS.length, 2);
  assert.deepEqual(WORKSHOPS[0].position, [-24, 0, -20]);
  assert.equal(BUILDING_LOTS.find((l) => l.id === "partner-7").kind, "ruko");
  assert.equal(BUILDING_LOTS.filter((l) => l.kind === "workshop").length, 2);
  assert.ok(!DRIVEWAYS.some((d) => contains(d, { x: -44, z: 28 })));

  const {
    id,
    lotId,
    position: [x, , z],
  } = WORKSHOPS[1];
  const bay = { x, z };
  assert.ok(Math.hypot(x - MONAS.x, z - MONAS.z) < 180);
  const lot = BUILDING_LOTS.find((l) => l.id === lotId);
  const drive = DRIVEWAYS.find((d) => d.id === id);
  assert.ok(contains(drive, bay));
  assert.equal(workshopApproach(lot, { x, y: 0, z, yaw: 0, speed: 2 }), "entry");
  assert.ok(!JAKARTA_SIDEWALKS.some((s) => intersects(s, drive)));
  const bounds = buildingBounds(lot);
  assert.ok(!JAKARTA_BLOCKS.some((b) => intersects(bounds, rect(b.x, b.z, b.w, b.d))));
  const parking = parkingFor(id, bay);
  assert.ok(Math.hypot(parking.x - x, parking.z - z) < 20);
  assert.ok(!intersects(parking.access, drive));
  const end = parkingRoute({ x: 0, z: 15.2, yaw: Math.PI / 2 }, bay, id).at(-1);
  assert.equal(end.name, "Jl. Medan Merdeka Selatan");
  assert.ok(Math.abs(end.x - x) < 1 && Math.abs(end.z - z) < 5);
});

test(
  "the server validates the same city and Mandalika service bays as the game",
  {
    skip: !process.env.WORLD_QA_BACKEND,
  },
  () => {
    const bays = execFileSync(
      "php",
      [
        "-r",
        String.raw`require 'app/Services/World/WorldWorkshop.php'; echo json_encode((new ReflectionClass(App\Services\World\WorldWorkshop::class))->getConstant("BAYS"));`,
      ],
      { cwd: process.env.WORLD_QA_BACKEND, encoding: "utf8" },
    );
    assert.deepEqual(
      JSON.parse(bays),
      [...WORKSHOPS, PIT_BAY].map(({ position: [x, , z] }) => [x, z]),
    );
  },
);

for (const {
  label,
  lotId,
  position: [x, , z],
} of [...WORKSHOPS, PIT_BAY]) {
  const lot = [...BUILDING_LOTS, PIT_WORKSHOP].find((building) => building.id === lotId);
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
    const stop = { ...p, speed: 0 };
    assert(workshopStop(stop));
    assert(!workshopStop(p));
    assert(!workshopStop({ ...stop, gang: 1 }));
    assert(!workshopStop({ ...stop, y: 2 }));
    assert(!workshopStop({ ...stop, x: x + 5 }));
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
