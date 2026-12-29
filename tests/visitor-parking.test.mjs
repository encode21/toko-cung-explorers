import test from "node:test";
import assert from "node:assert/strict";
import { parkingFor, parkingRoute, roadRoute } from "../src/game/navigation/roads.ts";
import { CINEMA } from "../src/game/entertainment/layout.ts";
import { SITES } from "../src/game/venues/layout.ts";
import { CITY_LAKE, EXPANSION_DESTINATIONS } from "../src/game/world/expansion-plan.ts";
import {
  JAKARTA_BLOCKS,
  JAKARTA_GROUND_ROADS,
  JAKARTA_SIDEWALKS,
  VISITOR_PARKING,
  nearSemanggiRamp,
} from "../src/game/world/jakarta.ts";
import {
  BUILDING_LOTS,
  PARKING,
  PEDESTRIAN,
  ROADS,
  SIDEWALKS,
  buildingBounds,
  contains,
  intersects,
  rect,
} from "../src/game/world/outdoor-layout.ts";
import { TREE_SPOTS } from "../src/game/world/street-props.ts";
import { BRT_STOPS } from "../src/game/world/transjakarta.ts";

// Cars drive through the toll gate, so these pins have no parking lot.
const TOLL_GATES = ["venue-bromo", "venue-airport"];
const start = { x: 0, z: 15.2, yaw: Math.PI / 2 };

test("visitor bays have road access and leave buildings, sidewalks and one another clear", () => {
  const roads = [...ROADS, ...JAKARTA_GROUND_ROADS.map((r) => r.bounds)];
  const reserved = [
    ...roads,
    ...PARKING,
    ...PEDESTRIAN,
    ...SIDEWALKS,
    ...JAKARTA_SIDEWALKS,
    CITY_LAKE.bounds,
    ...BUILDING_LOTS.map((b) => buildingBounds(b)),
    ...SITES.map((s) => rect(...s.marker, ...s.size)),
    ...JAKARTA_BLOCKS.map((b) => rect(b.x, b.z, b.w, b.d)),
  ];
  for (const lot of VISITOR_PARKING) {
    const label = lot.places[0] ?? JSON.stringify(lot.entrance);
    assert.ok(
      roads.some((r) => contains(r, lot.entrance, -0.01)),
      label,
    );
    assert.ok(!reserved.some((r) => intersects(r, lot.bounds, -0.01)), label);
    assert.ok(!TREE_SPOTS.some((p) => contains(lot.access, p, -0.3)), label);
    assert.ok(!nearSemanggiRamp(lot.x, lot.z, 8), label);
    const end = roadRoute(start, lot.entrance).at(-1);
    assert.ok(end && Math.hypot(end.x - lot.entrance.x, end.z - lot.entrance.z) < 5, label);
    reserved.push(lot.bounds);
  }
});

test("both cinema lots serve three cars and the guide uses the nearer entrance", () => {
  const [x, , z] = CINEMA.position;
  const destination = { x, z };
  const lots = VISITOR_PARKING.filter((p) => p.places.includes(CINEMA.id));
  assert.equal(lots.length, 2);
  for (const side of [-1, 1]) {
    const lot = lots.find((p) => Math.sign(p.x - x) === side);
    assert.ok(lot);
    assert.equal(lot.count, 3);
    assert.ok(Math.abs(lot.x - x) > (lot.width + CINEMA.block.w) / 2);
    assert.ok(!contains(lot.access, destination));
    const from = { x: x + side * 25, z: lot.entrance.z + 1.6 };
    assert.equal(parkingFor(CINEMA.id, destination, from), lot);
    const end = parkingRoute(from, destination, CINEMA.id).at(-1);
    assert.ok(end && Math.hypot(end.x - lot.entrance.x, end.z - lot.entrance.z) < 5);
    assert.deepEqual(parkingRoute(lot.entrance, destination, CINEMA.id), []);
    assert.deepEqual(parkingRoute(lot, destination, CINEMA.id), []);
  }
});

test("city destinations have parking and a parked car does not get sent around the block", () => {
  const places = EXPANSION_DESTINATIONS.filter((p) => !TOLL_GATES.includes(p.id));
  const ids = [...places, ...BRT_STOPS].map((p) => p.id);
  for (const id of TOLL_GATES) {
    const [x, , z] = EXPANSION_DESTINATIONS.find((p) => p.id === id).position;
    assert.equal(parkingFor(id, start), undefined, id);
    const end = parkingRoute(start, { x, z }, id).at(-1);
    assert.ok(end && Math.hypot(end.x - x, end.z - z) < 12, `${id}: route reaches the gate`);
  }
  for (const id of [
    ...ids,
    "venue-helicopter",
    "venue-city-hall",
    "venue-fishing",
    "venue-beach",
    "venue-showroom",
    "venue-niaga",
    "venue-club",
    "venue-concert",
    "gang-gate",
    "map-store",
    "map-warehouse",
    "garasi-parkir",
    "map-place-courier-JNE",
    "map-place-courier-GoSend",
    "map-place-courier-Deliveree",
    ...[0, 1, 2].map((i) => "map-place-supplier-" + i),
  ]) {
    assert.ok(parkingFor(id, start), id);
  }
  for (const {
    id,
    position: [x, , z],
  } of places) {
    const { bounds } = parkingFor(id, { x, z });
    const parked = { x: (bounds.minX + bounds.maxX) / 2, z: (bounds.minZ + bounds.maxZ) / 2 };
    assert.deepEqual(parkingRoute(parked, { x, z }, id), [], id);
  }
  assert.equal(parkingFor("venue-market", start).bounds.id, "market-parking-west");
  assert.equal(parkingFor("delivery-target", start), undefined);
  for (const lot of VISITOR_PARKING.filter((l) => !l.places.length)) {
    assert.equal(parkingFor("usaha-warung", lot.entrance).bounds, lot.bounds);
    assert.deepEqual(parkingRoute(lot.entrance, lot.entrance, "usaha-warung"), []);
  }
});
