import { HI, onHiRoad, hiDistance } from "../src/game/world/bundaran-hi.ts";
import { angleDelta, sampleRide } from "../src/game/world/bus-motion.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { roadRoute, routeSample, nextTurn } from "../src/game/navigation/roads.ts";
import { EXPANSION_DESTINATIONS } from "../src/game/world/expansion-plan.ts";
import {
  BUS_DIVIDERS,
  JAKARTA_GROUND_ROADS,
  JAKARTA_ROAD_RECTS,
  JAKARTA_ROADS,
  VISITOR_PARKING,
  JAKARTA_BLOCKS,
  JAKARTA_SIDEWALKS,
  SEMANGGI,
} from "../src/game/world/jakarta.ts";
import { ROADS, contains, rect, intersects } from "../src/game/world/outdoor-layout.ts";
import {
  BRT_DIVIDER,
  BRT_WIDTH,
  BRT_LEGS,
  BRT_LEG_MS,
  BRT_DWELL_MS,
  roadEdge,
  brtCorridor,
  BRT_STOPS,
  BRT_PLATFORM,
  BRT_OFFSET,
  BRT_BRIDGE,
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

test(
  "the club convoy follows connected Jakarta streets back to Jalan Utama",
  {
    skip: !process.env.WORLD_QA_BACKEND,
  },
  () => {
    const gates = JSON.parse(
      execFileSync(
        "php",
        [
          "-r",
          String.raw`
    require "app/Services/World/WorldCarClub.php";
    $club = new ReflectionClass(App\Services\World\WorldCarClub::class);
    echo json_encode($club->getConstant('ROUTE'));`,
        ],
        { cwd: process.env.WORLD_QA_BACKEND, encoding: "utf8" },
      ),
    );
    assert.deepEqual(gates.at(-1), gates[0]);
    const surfaces = [
      ...JAKARTA_ROAD_RECTS,
      ...JAKARTA_GROUND_ROADS.map((r) => r.bounds),
      ...ROADS,
    ];
    let from = { x: gates[0][1], z: gates[0][2], yaw: Math.PI / 2 };
    let distance = 0;
    for (const [name, x, z] of gates.slice(1)) {
      const points = roadRoute(from, { x, z }, 13);
      assert.ok(points.length > 1, name);
      for (const [i, p] of points.entries()) {
        assert.ok(Math.abs(p.y) < 1.5, `${name} must stay at street level for WorldRacing::driver`);
        assert.ok(onHiRoad(p) || surfaces.some((b) => contains(b, p, -0.02)), name);
        if (i) distance += Math.hypot(p.x - points[i - 1].x, p.z - points[i - 1].z);
      }
      const end = points.at(-1),
        prev = points.at(-2);
      assert.ok(Math.hypot(x - end.x, z - end.z) <= 13, name);
      from = { ...end, yaw: Math.atan2(end.x - prev.x, end.z - prev.z) };
    }
    assert.ok(distance > 6000 && distance < 8000);
  },
);

test("GPS reaches Jakarta destinations from town, samples lane geometry and anticipates U turns", () => {
  const surfaces = [...JAKARTA_ROAD_RECTS, ...JAKARTA_GROUND_ROADS.map((r) => r.bounds), ...ROADS];
  for (const dest of EXPANSION_DESTINATIONS) {
    const [x, , z] = dest.position;
    const points = roadRoute({ x: 0, z: 18, yaw: Math.PI / 2 }, { x, z });
    assert.ok(points.length > 1, dest.id);
    assert.ok(routeSample(points, 1), dest.id);
    for (const p of points) {
      if (p.name === "Simpang Semanggi") continue;
      assert.ok(onHiRoad(p) || surfaces.some((b) => contains(b, p, -0.02)), JSON.stringify(p));
    }
  }
  const route = roadRoute({ x: -155, z: -710, yaw: 0 }, { x: -160, z: -1380 });
  assert.equal(nextTurn(route).turn, "back");
  assert.equal(nextTurn(route).meters, 8);
});
test("turn arrows advance through street and alley crossings without doubling back", () => {
  for (const [x, z, dx, dz, tx, tz, turn] of [
    [-28.4, 5, 0, 1, 60, 15.2, "left"],
    [-28.4, 14, 0, 1, 60, 15.2, "left"],
    [-31.6, 35, 0, -1, -60, 24.8, "left"],
    [-45, 15.2, 1, 0, -31.6, -25, "left"],
    [-15, 24.8, -1, 0, -28.4, 70, "left"],
    [-28.4, 5, 0, 1, -60, 24.8, "right"],
    [26, 100, 0, 1, 64, 118.4, "left"],
  ]) {
    const path = roadRoute({ x, z, yaw: Math.atan2(dx, dz) }, { x: tx, z: tz });
    assert.equal(nextTurn(path).turn, turn);
    const sx = Math.sign(tx - x),
      sz = Math.sign(tz - z);
    let prev = path[0];
    for (let i = 1.5; i < 40; i += 2.7) {
      const arrow = routeSample(path, i);
      if (!arrow) break;
      assert.ok((arrow.x - prev.x) * sx >= -1e-6 && (arrow.z - prev.z) * sz >= -1e-6);
      assert.ok(Math.sin(arrow.yaw) * sx >= -1e-6 && Math.cos(arrow.yaw) * sz >= -1e-6);
      prev = arrow;
    }
  }
});

test("crossing a perpendicular lane does not flip straight arrows into a U-turn", () => {
  for (const z of [14.8, 15.2, 15.6, 24.8]) {
    const path = roadRoute({ x: -29, z, yaw: 0 }, { x: -28.4, z: 85 });
    assert.equal(nextTurn(path).turn, "straight");
    assert.equal(routeSample(path, 3).yaw, 0);
  }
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
test("BRT buses stay on marked lanes, board at all 16 platforms and never cross lines", () => {
  assert.equal(BRT_STOPS.length, 16);
  assert.equal(BRT_FLEET.length, 8);
  for (const s of BRT_STOPS) {
    const vertical = Math.abs(Math.sin(s.yaw)) < 0.5;
    const { width, length, ramp } = BRT_PLATFORM;
    const [x, , z] = s.board;
    const dx = Math.round(Math.sin(s.yaw)),
      dz = Math.round(Math.cos(s.yaw));
    const platform = rect(
      x + (dx * ramp) / 2,
      z + (dz * ramp) / 2,
      vertical ? width : length + ramp,
      vertical ? length + ramp : width,
    );
    const { road } = JAKARTA_GROUND_ROADS.find(({ bounds }) => contains(bounds, { x, z }));
    assert.equal(vertical ? x : z, vertical ? road.x : road.z, s.id + " on road centerline");
    assert.equal(
      (x - s.pose.x) * dz - (z - s.pose.z) * dx,
      BRT_OFFSET,
      s.id + " doors face platform",
    );
    assert(BRT_OFFSET - 1.68 > width / 2, s.id + " mirror clears rail");
    const section = brtCorridor(road.id);
    const t = road.axis === "x" ? x : z;
    const busSide = roadEdge(road, section.side, t) - BRT_DIVIDER - 0.2;
    const opposite = roadEdge(road, -section.side, t) - width / 2;
    assert(Math.min(busSide, opposite) - 0.38 >= 6.4, s.id + " two ordinary lanes each way");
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
        onHiRoad(p) ||
          JAKARTA_GROUND_ROADS.some(
            ({ bounds, road }) => contains(bounds, p) && brtLane(road.id, p.x, p.z),
          ),
        JSON.stringify(p),
      );
      assert(hiDistance(p.x, p.z) > HI.island + 1.68, "bus clears the fountain");
      assert.ok(poses.slice(i + 1).every((q) => Math.hypot(p.x - q.x, p.z - q.z) > 12));
    });
  }
});
test("all TransJakarta corridors brake before turns and arrive smoothly on the same timetable", () => {
  for (const [index, stop] of BRT_STOPS.entries()) {
    const { arrivalAt, shift } = brtWindow(stop.id, 0);
    let prev = brtPose(shift, arrivalAt + BRT_DWELL_MS);
    assert.equal(prev.speed, 0);
    let distance = 0;
    for (let t = BRT_DWELL_MS + 50; t <= BRT_LEG_MS; t += 50) {
      const bus = brtPose(shift, arrivalAt + t);
      assert(Math.abs(angleDelta(prev.yaw, bus.yaw)) < 0.06, stop.id + " turns smoothly");
      assert(Math.abs(bus.speed - prev.speed) < 0.31, stop.id + " accelerates smoothly");
      const step = Math.hypot(bus.x - prev.x, bus.z - prev.z);
      assert(Math.abs(step - (prev.speed + bus.speed) * 0.025) < 0.005);
      distance += step;
      prev = bus;
    }
    assert.equal(prev.speed, 0);
    assert(Math.abs(distance - BRT_LEGS[index].length) < 0.05);
  }
});
test("only the red lane has a separator, with clear junctions and room for bus mirrors", () => {
  const served = new Set();
  for (const q of BUS_DIVIDERS) {
    const axis = q.w > q.d ? "x" : "z";
    const across = axis === "x" ? "z" : "x";
    const r = JAKARTA_ROADS.find(
      (r) =>
        r.axis === axis &&
        brtLane(r.id, q.x, q.z) &&
        Math.abs(q[across] - r[across] - brtCorridor(r.id).side * BRT_DIVIDER) < 0.001,
    );
    assert(r, JSON.stringify(q));
    served.add(r.id);
    assert(hiDistance(q.x, q.z) > HI.outer + 5);
    assert(
      !JAKARTA_GROUND_ROADS.some(
        ({ road, bounds }) => road.axis !== axis && intersects(bounds, rect(q.x, q.z, q.w, q.d), 3),
      ),
    );
  }
  assert.equal(served.size, 12);
  assert(BRT_WIDTH / 2 >= 1.68);
  for (const { path, length } of BRT_LEGS) {
    for (let t = 0; t <= length; t += 0.5) {
      const { x, z, yaw } = sampleRide(path, t);
      const c = Math.cos(yaw),
        s = Math.sin(yaw);
      for (const q of BUS_DIVIDERS) {
        const u = q.x - x,
          v = q.z - z;
        if (Math.abs(u) > 9 || Math.abs(v) > 9) continue;
        const side = Math.abs(u * c - v * s) - (Math.abs(c) * q.w + Math.abs(s) * q.d) / 2;
        const along = Math.abs(u * s + v * c) - (Math.abs(s) * q.w + Math.abs(c) * q.d) / 2;
        assert(side > 1.68 || along > 5.5, `bus at ${x},${z} clips divider`);
      }
    }
  }
});
test("ordinary traffic and patrols clear the concrete along their circuits", () => {
  for (const { lane } of CITY_ROUTES) {
    for (let i = 1; i < lane.points.length; i++) {
      const a = lane.points[i - 1],
        b = lane.points[i];
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      for (let t = 0; t < length; t++) {
        const x = a.x + ((b.x - a.x) * t) / length,
          z = a.z + ((b.z - a.z) * t) / length;
        assert(
          !BUS_DIVIDERS.some(
            (q) => Math.abs(x - q.x) < q.w / 2 + 1.1 && Math.abs(z - q.z) < q.d / 2 + 1.1,
          ),
          lane.id,
        );
      }
    }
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

test("all median JPO landings meet sidewalks without obstructing roads, walkers or parking", () => {
  const obstacles = [
    ...JAKARTA_ROAD_RECTS,
    ...JAKARTA_GROUND_ROADS.map((r) => r.bounds),
    ...VISITOR_PARKING.map((lot) => lot.access),
    ...JAKARTA_BLOCKS.map((b) => rect(b.x, b.z, b.w, b.d)),
  ];
  for (const {
    id,
    board: [x, , z],
    yaw,
  } of BRT_STOPS) {
    const c = Math.round(Math.cos(yaw)),
      s = Math.round(Math.sin(yaw));
    for (const side of [-1, 1]) {
      const cx = x + c * (side < 0 ? -BRT_BRIDGE.busStairsX : BRT_BRIDGE.stairsX) + s * 9.55,
        cz = z - s * (side < 0 ? -BRT_BRIDGE.busStairsX : BRT_BRIDGE.stairsX) + c * 9.55;
      const base = rect(cx, cz, c ? 2.12 : 15.3, c ? 15.3 : 2.12);
      assert(!obstacles.some((b) => intersects(b, base, 0.02)), id);
      assert(
        JAKARTA_SIDEWALKS.some((w) => intersects(w, base, 0.1)),
        id,
      );
    }
  }
});

test("navigation follows the clockwise HI ring without crossing the pool", () => {
  const mouths = [
    [44, 6.8],
    [-8, 44],
    [-44, -1.6],
    [4.8, -44],
  ];
  for (const [dx, dz] of mouths) {
    const points = roadRoute({ x: HI.x + dx, z: HI.z + dz }, { x: HI.x - dx, z: HI.z - dz });
    assert(points.some((p) => p.name === "Bundaran HI"));
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        b = points[i];
      const x = a.x - HI.x,
        z = a.z - HI.z;
      if (a.name === "Bundaran HI" && b.name === "Bundaran HI")
        assert(x * (b.z - HI.z) - z * (b.x - HI.x) > 0);
      for (let k = 0; k <= 10; k++)
        assert(
          hiDistance(a.x + ((b.x - a.x) * k) / 10, a.z + ((b.z - a.z) * k) / 10) > HI.island + 1,
        );
    }
  }
});
