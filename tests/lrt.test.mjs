import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import * as L from "../src/game/world/lrt.ts";
import * as R from "../src/game/world/lrt-riders.ts";
import * as P from "../src/game/world/lrt-layout.ts";
import { BRT_BRIDGE, BRT_STOPS, stationPoint } from "../src/game/world/transjakarta.ts";
import {
  JAKARTA_BLOCKS,
  JAKARTA_GROUND_ROADS,
  SEMANGGI_RAMPS,
  SEMANGGI_BRIDGE,
  VISITOR_PARKING,
} from "../src/game/world/jakarta.ts";
import { HI } from "../src/game/world/bundaran-hi.ts";
import {
  contains,
  intersects,
  pathLength,
  rect,
  samplePath,
} from "../src/game/world/outdoor-layout.ts";
import { CITY_ROUTES } from "../src/game/traffic/city-routes.ts";
import { validRoadPose } from "../src/game/traffic/route-safety.ts";

const boxes = JAKARTA_BLOCKS.map((b) => ({ id: b.id, ...rect(b.x, b.z, b.w, b.d) }));
const gap = (b, x, z) =>
  Math.hypot(Math.max(b.minX - x, 0, x - b.maxX), Math.max(b.minZ - z, 0, z - b.maxZ));

test("the viaduct clears buildings, the HI monument and the Semanggi decks on a level track", () => {
  for (let s = 0; s < L.LRT_LENGTH; s += 1) {
    const c = L.lrtCentre(s),
      half = L.lrtSpread(s) + 1.7;
    const hit = boxes.find((b) => gap(b, c.x, c.z) < half);
    assert(!hit, `${hit?.id} at ${s}`);
    assert(Math.hypot(c.x - HI.x, c.z - HI.z) > HI.island + 8);
    assert.equal(c.y, L.LRT.rail, "level track");
    for (const r of [SEMANGGI_BRIDGE, ...SEMANGGI_RAMPS])
      r.points.forEach(([x, z], i) => {
        if (Math.hypot(x - c.x, z - c.z) < r.width / 2 + half) {
          const headroom = c.y - L.lrtBeamDepth(c.x, c.z) - r.heights[i];
          assert(headroom >= 4.2, `headroom ${headroom}`);
        }
      });
  }
});

test("stations, towers and piers stay off roads, buildings, parking and footbridges", () => {
  for (const plan of P.LRT_STATIONS) {
    const { stop, towers, columns } = plan;
    for (let z = -32; z <= 32; z += 2)
      for (const x of [-8, 0, 8]) {
        const p = L.lrtWorld(stop, x, z);
        assert(!boxes.some((b) => contains(b, p)), `${stop.id} shell`);
      }
    const c = L.lrtCentre(stop.s);
    assert(Math.hypot(c.x - stop.x, c.z - stop.z) < 0.01, stop.id);
    assert(towers.length, stop.id);
    for (const { side, x, dir } of towers)
      for (let z = -3.6; z <= 15; z += 0.6)
        for (const e of [-1, 1]) {
          const p = L.lrtWorld(stop, side * x + e, z * dir);
          assert(!boxes.some((b) => contains(b, p)), `${stop.id} tower on building`);
          assert(
            !JAKARTA_GROUND_ROADS.some(({ bounds }) => contains(bounds, p, -0.02)),
            `${stop.id} tower ${side} on a road at ${z}`,
          );
          assert(
            !VISITOR_PARKING.some((v) => contains(v.access, p)),
            `${stop.id} tower ${side} blocks parking`,
          );
        }
    assert(columns.length >= 3, `${stop.id} needs support`);
    for (const { z, x } of columns)
      x.forEach((off, i) => {
        const p = L.lrtWorld(stop, (i ? 1 : -1) * off, z);
        assert(
          !JAKARTA_GROUND_ROADS.some(({ bounds }) => contains(bounds, p, -0.3)),
          `${stop.id} column on a road at ${z}`,
        );
      });
  }
  for (const p of P.LRT_PIERS)
    for (const leg of P.lrtLegs(p)) {
      assert(!boxes.some((b) => contains(b, leg, -0.6)), `building ${JSON.stringify(leg)}`);
      for (const stop of BRT_STOPS) {
        const q = stationPoint(stop, leg.x, leg.z);
        assert(
          !(q.side < 2.4 && q.along > -7 && q.along < BRT_BRIDGE.z + 2),
          `${stop.id} platform pierced`,
        );
      }
      if (p.legs.length > 1)
        assert(
          !JAKARTA_GROUND_ROADS.some(({ bounds }) => intersects(bounds, rect(leg.x, leg.z, 1, 1))),
          JSON.stringify(leg),
        );
    }
  for (let i = 1; i < P.LRT_PIERS.length; i++) {
    const a = P.LRT_PIERS[i - 1],
      b = P.LRT_PIERS[i];
    assert(Math.hypot(a.x - b.x, a.z - b.z) < 112, `unsupported span near ${a.x},${a.z}`);
  }
});

test("interchange walkways land on the halte footbridge", () => {
  for (const stop of L.LRT_STOPS.filter((s) => s.linked)) {
    const halte = BRT_STOPS.find((b) => b.id === stop.halte);
    const centre = L.lrtLocal(stop, halte.board[0], halte.board[2]);
    assert(Math.abs(centre.x) < 1e-6 && Math.abs(centre.z - L.LRT_HALTE_GAP) < 1e-6, stop.id);
    assert.equal(Math.cos(stop.yaw - halte.yaw).toFixed(6), "1.000000");
    assert.equal(L.LRT_HALTE_GAP + BRT_BRIDGE.z - BRT_BRIDGE.halfDepth, L.LRT_LINK.to);
    assert.equal(L.LRT_LINK.deck, BRT_BRIDGE.height);
  }
});

test("trains follow one shared timetable, stop at platforms and never meet", () => {
  for (const stop of L.LRT_STOPS)
    for (const direction of [0, 1])
      for (const now of [0, 99999, 832547917123]) {
        const w = L.lrtWindow(stop.id, direction, now);
        assert(w.departureAt > now && w.arrivalAt <= now + 2 * L.LRT_LEG_MS);
        const at = L.lrtPose(direction, w.shift, w.arrivalAt + 1500);
        assert.equal(at.from.id, stop.id);
        assert.equal(at.door, 1);
        assert.equal(at.speed, 0);
        const mid = L.lrtCars(direction, at.s)[1];
        const local = L.lrtLocal(stop, mid.x, mid.z);
        assert(Math.abs(Math.abs(local.x) - L.LRT.siding) < 0.01 && Math.abs(local.z) < 0.01);
        assert.equal(Math.sign(local.x), L.lrtSide(stop, direction));
        for (const to of L.LRT_STOPS.filter((t) => t !== stop)) {
          const arrive = L.lrtArrival(stop.id, to.id, direction, w.arrivalAt);
          assert.equal(L.lrtPose(direction, w.shift, arrive).from.id, to.id);
        }
      }
  const last = new Map();
  for (let t = 0; t < 12 * L.LRT_LEG_MS + 5000; t += 250)
    for (const { direction, shift } of L.LRT_FLEET) {
      const key = direction + ":" + shift,
        pose = L.lrtPose(direction, shift, t),
        c = L.lrtTrack(direction, pose.s),
        prev = last.get(key);
      if (prev) assert(Math.hypot(c.x - prev.x, c.z - prev.z) < 8, `${key} jumps at ${t}`);
      last.set(key, c);
      assert(pose.speed < 28, `${pose.speed} m/s`);
      for (const other of L.LRT_FLEET)
        if (other.direction === direction && other.shift !== shift) {
          const d = Math.abs(L.lrtPose(direction, other.shift, t).s - pose.s);
          assert(Math.min(d, L.LRT_LENGTH - d) > 62, "train separation");
        }
    }
  for (let s = 0; s < L.LRT_LENGTH; s += 2) {
    const a = L.lrtTrack(0, s),
      b = L.lrtTrack(1, s);
    assert(Math.hypot(a.x - b.x, a.z - b.z) > 2 * L.LRT_CAR.halfWidth + 1);
  }
});

test("traffic circuits around Corridor 3 stay on asphalt", () => {
  for (const id of ["tebet", "pancoran", "cawang", "pejaten"]) {
    const { points } = CITY_ROUTES.find((r) => r.lane.id === "jakarta-" + id).lane;
    for (let d = 0; d < pathLength(points); d++)
      assert(validRoadPose({ ...samplePath(points, d), speed: 0 }), `${id} at ${d}`);
  }
});

test("riders share the moving car without overlapping, and bad seat ids are ignored", () => {
  for (const now of [0, 21000, 333000]) {
    const car = L.lrtCars(0, L.lrtPose(0, 2, now).s)[1];
    for (const seat of [0, 1, 2]) {
      const spots = Array.from({ length: R.LRT_SLOTS }, (_, slot) =>
        R.lrtRiderPose(R.lrtRiderId(0, 2, seat, slot), now, "explorer"),
      );
      spots.forEach((p, i) => {
        assert(Math.hypot(p.x - car.x, p.z - car.z) < 6.2, "inside the middle car");
        for (const q of spots.slice(i + 1)) assert(Math.hypot(p.x - q.x, p.z - q.z) > 0.65);
      });
    }
  }
  for (const id of [
    null,
    "",
    "bench-1",
    "lrt:2:0:0:0",
    "lrt:0:9:0:0",
    "lrt:0:0:3:0",
    "lrt:0:0:0:8",
  ])
    assert.equal(R.lrtRiderPose(id, 0, "base"), null);
  const taken = [0, 1, 2, 3, 4, 5, 7].map((slot) => R.lrtRiderId(1, 4, 0, slot));
  assert.equal(R.freeLrtSlot(taken, 1, 4), 6);
});

test("the backend mirrors stops, fare and schedule", (t) => {
  const path = new URL("../../toko-cung/config/world-bus.php", import.meta.url);
  if (!existsSync(path)) return t.skip("backend checkout is not beside this one");
  const php = readFileSync(path, "utf8");
  for (const s of L.LRT_STOPS) assert(php.includes(`'${s.id}'=>[${s.x},${s.z}]`), s.id);
  for (const s of BRT_STOPS.slice(12))
    assert(
      php.includes(`'${s.id}'=>[${s.pose.x},${s.pose.z}]`) ||
        php.includes(`'${s.id}'=>[${s.board[0]},${s.board[2]}]`),
      s.id,
    );
  assert(php.includes(`'fare' => ${L.LRT_FARE}`));
  assert(
    php.includes(`'legMs' => ${L.LRT_LEG_MS}`) && php.includes(`'dwellMs' => ${L.LRT_DWELL_MS}`),
  );
  assert(php.includes(`'platform' => ${L.LRT.platform}`));
});
