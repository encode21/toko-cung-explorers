import test from "node:test";
import assert from "node:assert/strict";
import { MONAS, playOutside, EXPANSION_DESTINATIONS } from "../src/game/world/expansion-plan.ts";
import { CATHEDRAL, CIVIC_TERRACES } from "../src/game/world/civic-layout.ts";
import {
  JAKARTA_BLOCKS,
  JAKARTA_ROAD_RECTS,
  JAKARTA_SIDEWALKS,
  VISITOR_PARKING,
  MERDEKA,
} from "../src/game/world/jakarta.ts";
import { MOSQUE, MOSQUE_TERRACE, MOSQUE_COLLIDERS } from "../src/game/world/mosque-layout.ts";
import { TREE_SPOTS } from "../src/game/world/street-props.ts";
import {
  BUILDING_LOTS,
  buildingBounds,
  contains,
  intersects,
  rect,
} from "../src/game/world/outdoor-layout.ts";

test("the cathedral and mosque face each other northeast of Monas outside the Merdeka ring road", () => {
  const { x, z } = MOSQUE;
  assert(MONAS.x < MERDEKA.maxX && MERDEKA.maxX < MOSQUE_TERRACE.bounds.minX && x < CATHEDRAL.x);
  assert(CATHEDRAL.z < z && z < MONAS.z);
  assert.equal(MOSQUE.rotation, Math.PI / 2);
  assert.equal(CATHEDRAL.rotation, -Math.PI / 2);
  assert(contains(MOSQUE_TERRACE.bounds, { x: MOSQUE.bounds.minX, z: MOSQUE.bounds.minZ }));
  assert(contains(MOSQUE_TERRACE.bounds, { x: MOSQUE.bounds.maxX, z: MOSQUE.bounds.maxZ }));
  assert(MOSQUE.plinthTop - MOSQUE_TERRACE.top <= 0.05);
  for (const zone of [...JAKARTA_ROAD_RECTS, ...JAKARTA_SIDEWALKS])
    assert.equal(intersects(MOSQUE.bounds, zone), false, zone.id);
  for (const lot of BUILDING_LOTS.filter((l) => l.id !== "partner-4"))
    assert.equal(intersects(MOSQUE.bounds, buildingBounds(lot)), false, lot.id);
});
test("courtyard approach is clear at player height while the hall is solid", () => {
  assert.equal(
    TREE_SPOTS.some((tree) => contains(MOSQUE_TERRACE.bounds, tree)),
    false,
  );
  const colliders = MOSQUE_COLLIDERS;
  const blocked = (x, z) =>
    colliders.some(
      ({ p, s }) =>
        1 >= p[1] - s[1] / 2 &&
        1 <= p[1] + s[1] / 2 &&
        Math.abs(x - p[0]) < s[0] / 2 + 0.33 &&
        Math.abs(z - p[2]) < s[2] / 2 + 0.33,
    );
  for (let z = 4.7; z <= 16; z += 0.25)
    for (const x of [-0.6, 0, 0.6]) assert.equal(blocked(x, z), false);
  assert.equal(blocked(0, 0), true);
  const plinth = colliders[0];
  assert(Math.abs(MOSQUE_TERRACE.top + plinth.p[1] + plinth.s[1] / 2 - MOSQUE.plinthTop) < 1e-6);
});

test("each civic terrace meets a sidewalk and has an accessible waypoint clear of generated blocks", () => {
  const obstacles = [
    ...JAKARTA_ROAD_RECTS,
    ...VISITOR_PARKING.map((p) => p.bounds),
    ...JAKARTA_BLOCKS.map((b) => rect(b.x, b.z, b.w, b.d)),
  ];
  for (const [i, id] of ["venue-mosque", "venue-cathedral", "venue-city-hall"].entries()) {
    const { bounds } = CIVIC_TERRACES[i];
    const {
      position: [x, , z],
    } = EXPANSION_DESTINATIONS.find((d) => d.id === id);
    assert(contains(bounds, { x, z }), id);
    assert(!BUILDING_LOTS.some((l) => contains(buildingBounds(l, false), { x, z })), id);
    assert(
      JAKARTA_SIDEWALKS.some((s) => intersects(s, bounds, 0.01)),
      id,
    );
    assert(!obstacles.some((b) => intersects(b, bounds, -0.01)), id);
    assert(!CIVIC_TERRACES.slice(i + 1).some((t) => intersects(t.bounds, bounds)), id);
    assert(
      playOutside(bounds.minX, bounds.minZ) < 0 && playOutside(bounds.maxX, bounds.maxZ) < 0,
      id,
    );
  }
});
