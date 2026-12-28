import assert from "node:assert/strict";
import test from "node:test";
import { contains, intersects, rect, ROADS, SIDEWALKS } from "../src/game/world/outdoor-layout.ts";
import { cityPaving, projectPool } from "../src/game/world/light-paving.ts";
import { contourEdges } from "../src/game/world/road-geometry.ts";
import {
  ASPHALT_CONTOURS,
  CITY_ROAD_STRIPS,
  CITY_WALK_STRIPS,
  ROAD_STYLE,
} from "../src/game/world/road-surfaces.ts";

test("Jakarta streets and pavements have one top face at intersections and district seams", () => {
  for (const [strips, covered] of [
    [CITY_ROAD_STRIPS, ROADS],
    [CITY_WALK_STRIPS, [...ROADS, ...SIDEWALKS]],
  ]) {
    const areas = [...covered];
    for (const { bounds, road } of strips) {
      assert.ok(!areas.some((b) => intersects(bounds, b, -1e-6)), road.id);
      areas.push(bounds);
    }
  }
  for (const { a, b } of contourEdges(ASPHALT_CONTOURS)) {
    if (a.x === b.x || a.z === b.z) continue;
    for (const z of [-68, 108])
      assert.ok(!contains(rect(-30, z, 6.5, 2.3), a), "no diagonal kerb at either Kemang join");
  }
});

test("each side keeps one kerb and tactile strip where Mampang and Kemang join the old streets", () => {
  const spans = (id, z) =>
    CITY_WALK_STRIPS.filter(
      ({ road, bounds }) => road.id === id && bounds.minZ < z && bounds.maxZ > z,
    ).map(({ bounds }) => [bounds.minX, bounds.maxX]);
  assert.deepEqual(spans("mampang", -40), [
    [93.6, 97.6],
    [110.4, 114.4],
  ]);
  assert.deepEqual(spans("kemang-utara", 112), [
    [-34.95, -33.2],
    [-26.8, -25.05],
  ]);
});

test("one Kuningan lobby light covers each surface once and keeps the same centre", () => {
  const pool = { p: [100, 0.09, -492], s: [14, 1, 17], color: "#ffe5c8", ry: Math.PI / 2 };
  const tiles = projectPool(pool, cityPaving);
  const footprints = tiles.map(({ p, s }) => rect(p[0], p[2], s[0], s[2]));
  const area = tiles.reduce((a, { s }) => a + s[0] * s[2], 0);
  assert.ok(Math.abs(area - 14 * 17) < 1e-6);
  for (const [i, t] of tiles.entries()) {
    assert.deepEqual(t.frame, [100, -492, 17, 14]);
    assert.ok(!footprints.slice(i + 1).some((b) => intersects(footprints[i], b, -1e-6)));
  }
  for (const [z, surface] of [
    [-495, -0.023],
    [-491, ROAD_STYLE.sidewalkY],
    [-488, ROAD_STYLE.asphaltY],
  ]) {
    const tile = tiles[footprints.findIndex((b) => contains(b, { x: 100, z }))];
    assert.ok(tile.p[1] > surface && tile.p[1] < surface + 0.005);
  }
});
