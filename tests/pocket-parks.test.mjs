import assert from "node:assert/strict";
import test from "node:test";
import {
  JAKARTA_BLOCKS,
  JAKARTA_ROAD_RECTS,
  JAKARTA_SIDEWALKS,
} from "../src/game/world/jakarta.ts";
import { MERDEKA_LAMPS, onMerdekaWalk } from "../src/game/world/merdeka.ts";
import { GBK_ARENAS, GBK_GATES } from "../src/game/world/gbk-layout.ts";
import { BUILDING_LOTS, RESERVED, buildingBounds } from "../src/game/world/outdoor-layout.ts";
import { BARN } from "../src/game/barn/model.ts";
import { PARK_AREAS, PARK_BENCHES, POCKET_PARKS } from "../src/game/world/pocket-parks.ts";
import { BENCH_SEATS } from "../src/game/world/street-props.ts";
import { nearSemanggiRamp } from "../src/game/world/semanggi.ts";

test("behind the left cinema lot there is no isolated paving, seating or planter", () => {
  const inPlaza = (x, z) => Math.abs(x - 344.14) < 3.8 && Math.abs(z + 13.54) < 3.8;
  for (const { p } of [...POCKET_PARKS.paving, ...POCKET_PARKS.beds, ...POCKET_PARKS.hedges]) {
    assert.ok(!inPlaza(p[0], p[2]));
  }
  for (const seat of [...PARK_BENCHES, ...BENCH_SEATS])
    assert.ok(!inPlaza(seat.position[0], seat.position[2]), seat.id);
});

test("planting around the city landmarks never stands on a road, pavement or building", () => {
  assert.ok(POCKET_PARKS.trees.length > 100);
  const buildings = JAKARTA_BLOCKS.map((b) => ({
    minX: b.x - b.w / 2,
    maxX: b.x + b.w / 2,
    minZ: b.z - b.d / 2,
    maxZ: b.z + b.d / 2,
  }));
  const halls = [
    ...GBK_ARENAS.map(({ marker, size }) => ({ center: marker, size })),
    GBK_GATES.basketball,
    GBK_GATES.tennis,
  ].map(({ center: [x, z], size: [w, d] }) => ({
    minX: x - w / 2,
    maxX: x + w / 2,
    minZ: z - d / 2,
    maxZ: z + d / 2,
  }));
  for (const { p, s, ry } of [
    ...POCKET_PARKS.trees,
    ...POCKET_PARKS.beds,
    ...POCKET_PARKS.paving,
  ]) {
    // Trees only occupy their trunk; a bed occupies its whole rotated box.
    const [w, d] = s[1] < 0.5 ? (ry ? [s[2], s[0]] : [s[0], s[2]]) : [0.5, 0.5];
    for (const b of [...JAKARTA_ROAD_RECTS, ...JAKARTA_SIDEWALKS, ...buildings, ...halls])
      assert.ok(
        p[0] + w / 2 <= b.minX ||
          p[0] - w / 2 >= b.maxX ||
          p[2] + d / 2 <= b.minZ ||
          p[2] - d / 2 >= b.maxZ,
        `planting at ${p[0].toFixed(1)}, ${p[2].toFixed(1)}`,
      );
    assert.ok(!nearSemanggiRamp(p[0], p[2], 4), "planting under a Semanggi ramp");
  }
  assert.equal(new Set(PARK_BENCHES.map((b) => b.id)).size, PARK_BENCHES.length);
});

test("neighbourhood planting keeps off the old town, the warehouse and landmark areas", () => {
  const at = (id) => PARK_AREAS.find((a) => a.id === "lot-" + id);
  assert.ok(POCKET_PARKS.trees.some(({ p }) => p[0] > 60 && p[2] < -1000));
  for (const { p } of [...POCKET_PARKS.trees, ...POCKET_PARKS.beds]) {
    // Inside the old town, plants also clear every lot, street, plaza and walk. Pots stand on the square.
    if (Math.abs(Math.abs(p[0] - 104) - 20.4) > 0.01)
      for (const b of [...RESERVED, ...BUILDING_LOTS.map((l) => buildingBounds(l))])
        assert.ok(
          p[0] <= b.minX - 1 || p[0] >= b.maxX + 1 || p[2] <= b.minZ - 1 || p[2] >= b.maxZ + 1,
          `plant at ${p[0]}, ${p[2]} near ${b.id ?? "a lot"}`,
        );
    // The doors face +z, so the walk up to them stays open too.
    assert.ok(Math.abs(p[0] - BARN.x) > 9 || p[2] < BARN.z - 7 || p[2] > BARN.z + 18);
  }
  for (const [x, z] of [
    [-416, -42],
    [380, -600],
    [30, -370],
  ])
    for (const id of ["bangka", "mampang", "tebet", "kemang"]) assert.ok(!at(id).free(x, z, 0));
});

test("Medan Merdeka lamps line the walks without standing on them or on a road", () => {
  assert.ok(MERDEKA_LAMPS.length > 40);
  for (const { base } of MERDEKA_LAMPS) {
    assert.ok(!onMerdekaWalk(base.x, base.z, 0.3), `lamp on a walk at ${base.x}, ${base.z}`);
    for (const b of [...JAKARTA_ROAD_RECTS, ...JAKARTA_SIDEWALKS])
      assert.ok(
        base.x < b.minX || base.x > b.maxX || base.z < b.minZ || base.z > b.maxZ,
        `lamp on a road at ${base.x}, ${base.z}`,
      );
  }
});
