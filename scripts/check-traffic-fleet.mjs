import assert from "node:assert/strict";
import { AMBIENT_FLEET, VEHICLE_IDS } from "../src/game/traffic/fleet.ts";
import { trafficWindow } from "../src/game/traffic/traffic-window.ts";
import { TRAFFIC_LANES, contains, samplePath } from "../src/game/world/outdoor-layout.ts";
import { validRoadPose } from "../src/game/traffic/route-safety.ts";
import { vehicleOverlaps } from "../src/game/traffic/traffic-math.ts";
import { CITY_ROUTES, CITY_WALKERS, CITY_CARS } from "../src/game/traffic/city-routes.ts";
import { JAKARTA_DISTRICTS, JAKARTA_SIDEWALKS } from "../src/game/world/jakarta.ts";
const fleet = [...AMBIENT_FLEET, ...CITY_ROUTES.flatMap((r) => r.cars)];
assert.equal(new Set([...VEHICLE_IDS, ...CITY_CARS.keys()]).size, fleet.length + 1);
assert.ok(VEHICLE_IDS.includes("delivery"));
for (const car of AMBIENT_FLEET)
  assert.ok(
    validRoadPose({ ...samplePath(TRAFFIC_LANES[car.lane].points, car.offset), speed: 0 }, true),
    car.id,
  );
import { vehicleParts } from "../src/game/assets/vehicles.ts";
import { VEHICLE_DEFINITIONS } from "../src/game/vehicles/definitions.ts";
for (const [kind, definition] of Object.entries(VEHICLE_DEFINITIONS)) {
  assert(
    !vehicleParts(kind, "#fff").some((p) => p.npc),
    "Parked/player vehicles have no duplicate driver",
  );
  const npc = vehicleParts(kind, "#fff", true).filter((p) => p.npc);
  assert(npc.length >= 20 && npc.every((p) => p.detail), `${kind} has a complete near-detail NPC`);
  for (const grip of definition.seats[0].grips)
    assert(
      npc.some((p) => p.shape === "sphere" && p.p.every((n, i) => n === grip[i])),
      `${kind}: hands reach controls`,
    );
}
const coverage = new Set();
for (const { lane } of CITY_ROUTES) assert.deepEqual(lane.points[0], lane.points.at(-1));
for (const lane of [...TRAFFIC_LANES, ...CITY_ROUTES.map((r) => r.lane)]) {
  const window = trafficWindow(lane);
  for (let d = window.start; d <= window.end; d += 1) {
    const p = samplePath(lane.points, d);
    assert.ok(validRoadPose({ ...p, speed: 0 }), lane.id + " at " + d);
    for (const district of JAKARTA_DISTRICTS) if (contains(district, p)) coverage.add(district.id);
  }
}
const point = ([x, z]) => ({ x, z });
for (const walker of CITY_WALKERS)
  assert.ok(
    JAKARTA_SIDEWALKS.some((b) => contains(b, point(walker.from)) && contains(b, point(walker.to))),
    walker.id,
  );
for (const district of JAKARTA_DISTRICTS) {
  assert.ok(coverage.has(district.id), district.id + " traffic");
  assert.ok(
    CITY_WALKERS.some((w) => contains(district, point(w.from))),
    district.id + " pedestrians",
  );
}
const pose = { x: 0, z: 0, dx: 0, dz: 1, speed: 3 };
assert.equal(vehicleOverlaps({ x: 1, z: 0 }, { ...pose, kind: "motorcycle" }), false);
assert.equal(vehicleOverlaps({ x: 1, z: 0 }, { ...pose, kind: "car" }), true);
console.log(
  `PASS ${fleet.length} shared NPC cars, ${CITY_WALKERS.length} sidewalk paths, ${coverage.size} districts`,
);
import { createJunctionAdmission } from "../src/game/traffic/junctions.ts";
const junction = createJunctionAdmission();
const east = { x: -43, z: 18.4, dx: 1, dz: 0, speed: 3 };
const west = { x: -17, z: 21.6, dx: -1, dz: 0, speed: 3 };
const vehicles = new Map([
  ["east", east],
  ["west", west],
]);
assert.equal(Number.isFinite(junction.clearance("east", east, vehicles)), false);
assert.equal(Number.isFinite(junction.clearance("west", west, vehicles)), true);
vehicles.set("east", { ...east, x: -12 });
assert.equal(Number.isFinite(junction.clearance("west", west, vehicles)), false);
junction.clear();
vehicles.set("resident", { ...east, x: -29 });
assert.equal(Number.isFinite(junction.clearance("west", west, vehicles)), true);
console.log("PASS conflicting approach queues, FIFO release and handoff resident clearance");
