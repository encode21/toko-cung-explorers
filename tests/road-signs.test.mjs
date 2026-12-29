import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { citySigns, semanggiSigns, signLayout, panelsOf } from "../src/game/world/road-signs.ts";
import { ROADS, DRIVEWAYS, PARKING, contains } from "../src/game/world/outdoor-layout.ts";
import { JAKARTA_ROAD_RECTS, VISITOR_PARKING } from "../src/game/world/jakarta.ts";
import { LRT_PIERS, lrtLegs } from "../src/game/world/lrt-layout.ts";
import { bromoSigns } from "../src/game/bromo/road-signs.ts";
import { elevation, setHeightData, post } from "../src/game/bromo/model.ts";
import { TOLL_LOOP, tollCarAt } from "../src/game/bromo/toll-cars.ts";
import { carBays } from "../src/game/bromo/jemplang-parking.ts";

test("direction boards clear the road across the whole panel, including mountain slopes", () => {
  setHeightData(readFileSync(new URL("../public/assets/bromo/height.bin", import.meta.url)).buffer);
  for (const site of [...citySigns, ...semanggiSigns, ...bromoSigns]) {
    const ground = bromoSigns.includes(site) ? elevation : () => 0;
    const { y, width, height, offset, pos } = signLayout(site, ground);
    for (let i = -8; i <= 8; i++) {
      const [x, , z] = pos((i / 8) * (width / 2 + offset), 0, 0.31);
      const clearance = y - height / 2 - 0.0275 - ground(x, z);
      assert.ok(clearance >= 5, `${JSON.stringify(site)} only has ${clearance} m clearance`);
    }
  }
});

test("city signs hang above lanes with posts clear of traffic, driveways and parking", () => {
  const roads = [...ROADS, ...JAKARTA_ROAD_RECTS];
  const access = [...roads, ...DRIVEWAYS, ...PARKING, ...VISITOR_PARKING.map((p) => p.access)];
  for (const site of [...citySigns, ...semanggiSigns]) {
    assert.ok(
      roads.some((r) => contains(r, site)),
      JSON.stringify(site),
    );
    if (site.postX === null) continue;
    const [x, , z] = signLayout(site).pos(site.postX, 0);
    assert.ok(!access.some((r) => contains(r, { x, z }, 0.22)), JSON.stringify(site));
  }
});

test("overhead boards and their arms clear the LRT supports", () => {
  const legs = LRT_PIERS.flatMap(lrtLegs);
  for (const site of citySigns) {
    const { offset, width } = signLayout(site);
    const c = Math.cos(site.yaw),
      s = Math.sin(site.yaw);
    for (const leg of legs) {
      const dx = leg.x - site.x,
        dz = leg.z - site.z;
      if (Math.abs(dx * s + dz * c) > 1.5) continue;
      const u = dx * c - dz * s;
      assert.ok(u < site.postX - 1 || u > offset + width / 2 + 1, JSON.stringify(site));
    }
  }
});

test("landmark boards guide drivers from main roads to the correct side of visitor parking", () => {
  const signs = [...citySigns, ...semanggiSigns];
  for (const name of ["GBK", "Monas", "Ragunan", "Pancoran"]) {
    const { entrance } = VISITOR_PARKING.find((p) =>
      p.places.includes("venue-" + name.toLowerCase()),
    );
    const route = signs.filter((site) => panelsOf(site).some(({ lines }) => lines.includes(name)));
    const arrivals = route.filter((site) =>
      panelsOf(site).some(({ lines }) => lines.includes("Parkir") && lines.includes(name)),
    );
    assert.ok(arrivals.length >= 2, name);
    assert.ok(
      route.some((site) => Math.hypot(site.x - entrance.x, site.z - entrance.z) > 200),
      name,
    );
    for (const site of arrivals) {
      const { turn } = panelsOf(site).find(({ lines }) => lines.includes(name));
      const dx = entrance.x - site.x,
        dz = entrance.z - site.z;
      const forward = -dx * Math.sin(site.yaw) - dz * Math.cos(site.yaw);
      const right = dx * Math.cos(site.yaw) - dz * Math.sin(site.yaw);
      assert.ok(forward > 10 && forward < 60, name);
      assert.equal(turn, right < 0 ? "left" : "right", name);
    }
  }
});

test("main junctions point to the next road without a false straight exit at the end", () => {
  function approaching(x, z, yaw) {
    return citySigns.find((site) => site.yaw === yaw && Math.hypot(x - site.x, z - site.z) < 10);
  }
  const east = approaching(52, 17, -Math.PI / 2);
  assert.ok(east.left.includes("Monas"));
  assert.deepEqual(
    panelsOf(east).map((p) => p.lines),
    [["Pancoran", "Ragunan", "Monas"]],
  );
  assert.ok(east.straight.includes("Pancoran"));
  assert.ok(east.right.includes("Ragunan"));
  const senopati = approaching(-134, -323, Math.PI / 2);
  assert.ok(senopati.left.includes("GBK"));
  assert.ok(senopati.right.includes("Monas"));
  for (const site of [approaching(-165, -1200, 0), approaching(76, 578, Math.PI)]) {
    assert.deepEqual(
      panelsOf(site).map((p) => p.turn),
      ["left", "right"],
    );
  }
});

test("Jemplang signposts stay outside every inbound and outbound parking path", () => {
  const poles = bromoSigns
    .filter(({ x, z }) => Math.hypot(x - post[0], z - post[2]) < 80)
    .map((site) => signLayout(site).pos(site.postX, 0));
  assert.ok(poles.length > 0);
  for (const bay of carBays.keys()) {
    for (let t = TOLL_LOOP / 2 - 35; t <= TOLL_LOOP / 2 + 35; t += 0.05) {
      const car = tollCarAt(t, false, bay);
      for (const [x, , z] of poles)
        assert.ok(
          Math.hypot(car.x - x, car.z - z) > 3,
          `bay ${bay} crosses the support at ${x}, ${z}`,
        );
    }
  }
});
