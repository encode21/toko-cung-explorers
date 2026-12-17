import test from "node:test";
import assert from "node:assert/strict";
import { roadRoute, routeSample, nextTurn } from "../src/game/navigation/roads.ts";
import { EXPANSION_DESTINATIONS } from "../src/game/world/expansion-plan.ts";
import {
  JAKARTA_GROUND_ROADS,
  JAKARTA_ROAD_RECTS,
  JAKARTA_ROADS,
  SEMANGGI,
} from "../src/game/world/jakarta.ts";
import { ROADS, contains, rect, intersects } from "../src/game/world/outdoor-layout.ts";
import {
  BRT_STOPS,
  BRT_FLEET,
  brtWindow,
  brtPose,
  brtArrival,
  brtLane,
  sameLine,
} from "../src/game/world/transjakarta.ts";
import { CITY_ROUTES, isPatrol } from "../src/game/traffic/city-routes.ts";
import {
  fixture,
  registerFixtures,
  roadsideHit,
  restoreFixtures,
  syncFalls,
  topple,
  useFalls,
  breakSpeed,
  validFall,
} from "../src/game/world/roadside.ts";

test("GPS reaches Jakarta destinations from town, samples lane geometry and anticipates U turns", () => {
  for (const dest of EXPANSION_DESTINATIONS) {
    const [x, , z] = dest.position;
    const points = roadRoute({ x: 0, z: 18, yaw: Math.PI / 2 }, { x, z });
    assert.ok(points.length > 1, dest.id);
    assert.ok(routeSample(points, 1), dest.id);
    for (const p of points) {
      if (p.name === "Simpang Semanggi") continue;
      assert.ok(
        [...JAKARTA_ROAD_RECTS, ...ROADS].some((b) => contains(b, p, -0.02)),
        JSON.stringify(p),
      );
    }
  }
  const route = roadRoute({ x: -155, z: -710, yaw: 0 }, { x: -160, z: -1380 });
  assert.equal(nextTurn(route).turn, "back");
  assert.equal(nextTurn(route).meters, 8);
});
test("GPS runs between the dashed line and the kerb on four-lane roads in both directions", () => {
  for (const [x, z, dx, dz] of [
    [99.2, -70, 0, -50],
    [108.8, -120, 0, 50],
    [-325, -130.8, 50, 0],
    [-275, -121.2, -50, 0],
    [373.2, -729, 0, -50],
    [10, 15.2, 40, 0],
  ]) {
    const path = roadRoute({ x, z, yaw: Math.atan2(dx, dz) }, { x: x + dx, z: z + dz });
    const sample = routeSample(path, 8);
    assert.ok(Math.abs(dx ? sample.z - z : sample.x - x) < 0.01, path[0].name);
  }
});

test("Semanggi stays grade-separated and Bangka joins the local loop", () => {
  const deck = roadRoute(
    { x: SEMANGGI.x - 100, z: SEMANGGI.z - 4, y: 3, yaw: Math.PI / 2 },
    { x: SEMANGGI.x + 180, z: SEMANGGI.z - 4 },
  );
  assert.ok(deck.some((p) => p.y > 5));
  assert.ok(deck.every((p) => p.name.includes("Gatot")));
  for (const z of [80, 120]) {
    const route = roadRoute({ x: 38, z: z - 1, yaw: Math.PI / 2 }, { x: 74, z: z - 20 });
    assert.ok(
      route.length > 1 && route.every((p) => p.x >= 36 && p.x < 78),
      JSON.stringify(route.slice(0, 5)),
    );
  }
});
test("BRT buses stay on marked lanes, board at all 12 platforms and never cross lines", () => {
  assert.equal(BRT_STOPS.length, 12);
  assert.equal(BRT_FLEET.length, 6);
  for (const s of BRT_STOPS) {
    const vertical = Math.abs(Math.sin(s.yaw)) < 0.5;
    const platform = rect(s.board[0], s.board[2], vertical ? 1.62 : 13, vertical ? 13 : 1.62);
    for (const { road, bounds } of JAKARTA_GROUND_ROADS) {
      if (road.axis === (vertical ? "x" : "z"))
        assert.ok(!intersects(platform, bounds), s.id + " obstructs " + road.name);
    }
    for (const t of [0, 12000, 64000, 127999, 832547917]) {
      const w = brtWindow(s.id, t);
      const bus = brtPose(w.shift, w.arrivalAt + 1000);
      assert.equal(bus.x, s.pose.x, s.id);
      assert.equal(bus.z, s.pose.z, s.id);
      assert.equal(bus.door, 1);
      for (const d of BRT_STOPS.filter((d) => d.id !== s.id && sameLine(s.id, d.id))) {
        const arrived = brtPose(w.shift, brtArrival(s.id, d.id, w.arrivalAt));
        assert.equal(arrived.x, d.pose.x);
        assert.equal(arrived.z, d.pose.z);
      }
    }
  }
  for (let t = 0; t < 256000; t += 500) {
    const poses = BRT_FLEET.map((i) => brtPose(i, t));
    poses.forEach((p, i) => {
      assert.ok(
        JAKARTA_GROUND_ROADS.some(
          ({ bounds, road }) => contains(bounds, p) && brtLane(road.id, p.x, p.z),
        ),
        JSON.stringify(p),
      );
      assert.ok(poses.slice(i + 1).every((q) => Math.hypot(p.x - q.x, p.z - q.z) > 12));
    });
  }
});
test("two existing traffic circuits carry marked patrols", () => {
  const patrols = CITY_ROUTES.flatMap((r) => r.cars.filter((c) => isPatrol(c.id)));
  assert.equal(patrols.length, 2);
  assert.ok(patrols.every((c) => c.variant === "sedan"));
});
test("swept bumper, bridge clearance, break thresholds and safe recovery", (t) => {
  const lamp = fixture("lamp", 0, 0, 3),
    tree = fixture("tree", 1, 0, 3.7);
  const drop = registerFixtures([tree, lamp]);
  t.after(() => {
    drop();
    useFalls.setState({ byId: new Map() });
  });
  const p = { x: 0, y: 0, z: 0 },
    sweep = (at = p) => roadsideHit(at, 0, 2, 2, [1, 1, 2]);
  assert.equal(sweep().item, lamp);
  assert.equal(sweep({ ...p, y: 6 }), null);
  assert.equal(roadsideHit(p, 0, -2, 2, [1, 1, 2]), null);
  assert.equal(breakSpeed(lamp) * 3.6, 25);
  assert.equal(breakSpeed(tree) * 3.6, 45);
  const fall = { id: lamp.id, at: 2000, yaw: 0 };
  assert.equal(validFall({ ...fall, yaw: NaN }), false);
  topple(fall, p);
  syncFalls([], 2100);
  assert.equal(sweep().item, tree);
  assert.equal(restoreFixtures(122001, () => true).length, 1);
  assert.equal(restoreFixtures(122001, () => false).length, 0);
  assert.equal(sweep().item, lamp);
});
