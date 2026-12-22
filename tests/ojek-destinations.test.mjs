import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  BUILDING_LOTS,
  ROADS,
  SIDEWALKS,
  DRIVEWAYS,
  PARKING,
  PEDESTRIAN,
  buildingBounds,
  contains,
} from "../src/game/world/outdoor-layout.ts";
import { CITY_LAKE, DISTRICTS, EXPANSION_DESTINATIONS } from "../src/game/world/expansion-plan.ts";
import {
  JAKARTA_BLOCKS,
  JAKARTA_ROAD_RECTS,
  JAKARTA_SIDEWALKS,
} from "../src/game/world/jakarta.ts";

const backend =
  process.env.WORLD_QA_BACKEND ?? fileURLToPath(new URL("../../toko-cung", import.meta.url));
const config = JSON.parse(
  execFileSync(
    "php",
    ["-r", "function env($k,$v){return $v;} echo json_encode(require 'config/world-ojek.php');"],
    { cwd: backend, encoding: "utf8" },
  ),
);

test("every ojek stop is accessible and each pickup has a destination within the NPC trip range", () => {
  for (const spot of config.spots) {
    assert.ok(
      !BUILDING_LOTS.some((lot) => contains(buildingBounds(lot), spot)) &&
        !JAKARTA_BLOCKS.some((b) =>
          contains(
            { minX: b.x - b.w / 2, maxX: b.x + b.w / 2, minZ: b.z - b.d / 2, maxZ: b.z + b.d / 2 },
            spot,
          ),
        ),
      `${spot.id}: inside a building`,
    );
    assert.ok(
      [...ROADS, ...SIDEWALKS, ...DRIVEWAYS, ...PARKING, ...PEDESTRIAN].some((area) =>
        contains(area, spot),
      ) ||
        (JAKARTA_SIDEWALKS.some((walk) => contains(walk, spot)) &&
          !JAKARTA_ROAD_RECTS.some((road) => contains(road, spot))),
      `${spot.id}: outside street access`,
    );
    assert.ok(
      config.spots.some((other) => {
        const d = Math.round(Math.hypot(other.x - spot.x, other.z - spot.z));
        return d >= config.npc_min_trip_meters && d <= config.npc_max_trip_meters;
      }),
      `${spot.id}: no long trip`,
    );
  }
});

test("market, square and park stops match the rendered districts and map names", () => {
  for (const [id, venue, district] of [
    ["pasar-warga", "venue-market", "market"],
    ["alun-alun", "venue-square", "market"],
    ["taman", "venue-park", "park"],
  ]) {
    const stop = config.spots.find((s) => s.id === id);
    const destination = EXPANSION_DESTINATIONS.find((s) => s.id === venue);
    assert.equal(stop.name, destination.label);
    assert.ok(
      contains(
        DISTRICTS.find((s) => s.id === district),
        stop,
      ),
    );
    assert.ok(Math.hypot(stop.x - destination.position[0], stop.z - destination.position[2]) < 18);
  }
});

test("legacy scene stops retain the city gate fallback for rides created before migration", async () => {
  const { readFileSync } = await import("node:fs");
  const vm = await import("node:vm");
  const ts = (await import("typescript")).default;
  const model = {};
  vm.runInNewContext(
    ts.transpileModule(
      readFileSync(new URL("../src/game/gang/model.ts", import.meta.url), "utf8").replace(
        /^import .*;$/gm,
        "",
      ),
      { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } },
    ).outputText,
    { exports: model },
  );
  const gang = JSON.parse(
    execFileSync(
      "php",
      ["-r", "function env($k,$v){return $v;} echo json_encode(require 'config/world-gang.php');"],
      { cwd: backend, encoding: "utf8" },
    ),
  );
  const [x, , z] = model.cityHalteArrival(gang.gate);
  for (const [id, scene] of [
    ["gang-kampung", "gang"],
    ["rumah", "home"],
  ]) {
    const stop = config.spots.find((s) => s.id === id);
    assert.equal(stop.scene, scene);
    assert.deepEqual([stop.x, stop.z], [x, z]);
  }
});

test("every parcel customer waits outside, off the road and out of the lake", () => {
  const { houses } = JSON.parse(
    execFileSync(
      "php",
      [
        "-r",
        "function env($k,$v){return $v;} echo json_encode(require 'config/world-delivery.php');",
      ],
      { cwd: backend, encoding: "utf8" },
    ),
  );
  for (const house of houses) {
    assert.ok(
      !BUILDING_LOTS.some((lot) => contains(buildingBounds(lot), house)),
      `${house.key}: inside a building`,
    );
    assert.ok(!ROADS.some((road) => contains(road, house)), `${house.key}: on the road`);
    assert.ok(!contains(CITY_LAKE.bounds, house), `${house.key}: in the lake`);
  }
});
