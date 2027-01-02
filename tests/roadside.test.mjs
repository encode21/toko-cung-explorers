import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import * as places from "../src/game/touring/roadside/places.ts";
import {
  cowAt,
  eventKind,
  HERD,
  laneAt,
  mayPass,
  reach,
  sites,
  stopLine,
  holdBefore,
} from "../src/game/touring/roadside/events.ts";
import { lineLength, carAt, followingSpeed } from "../src/game/touring/traffic.ts";
import {
  hazards,
  nearestWorkshop,
  parcelTargets,
  rolledOver,
  stalls,
  workshops,
} from "../src/game/touring/roadside/places.ts";
import { potholeContact } from "../src/game/touring/gravel.ts";
import { VEHICLE_DEFINITIONS } from "../src/game/vehicles/definitions.ts";
import { nearest, paths } from "../src/game/touring/model.ts";

test("every stretch of the touring road has coffee, a repair stand and something to meet", () => {
  for (const route of ["main", "high", "coast"]) {
    assert.ok(stalls.filter((s) => s.route === route).length >= 6, route);
    assert.ok(sites.filter((s) => s.route === route).length >= 4, route);
    const gaps = paths[route].map(([x, , z]) => nearestWorkshop(x, z).distance);
    assert.ok(Math.max(...gaps) < 1100, `${route}: ${Math.max(...gaps)}`);
  }
  assert.equal(new Set(stalls.map((s) => s.id)).size, stalls.length);
  assert.ok(stalls.filter((s) => parcelTargets(s).length).length > 150);
  for (const w of workshops) {
    const { distance } = nearest(w.p[0], w.p[2]);
    assert.ok(distance > 7.6 && distance < 11, w.id);
  }
});

test("a rider can always steer around a hazard, and only a tyre on it goes flat", () => {
  assert.ok(hazards.length > 30);
  for (const h of hazards) {
    const sin = Math.sin(h.yaw),
      cos = Math.cos(h.yaw);
    const pass = (lateral, speed = 25) => {
      const at = (z) => ({
        x: h.p[0] + lateral * cos + z * sin,
        z: h.p[2] - lateral * sin + z * cos,
        y: h.p[1],
      });
      let hit;
      for (let z = -6; z < 6; z += speed / 30)
        hit ??= rolledOver(at(z), at(z + speed / 30), h.yaw, [0]);
      return hit;
    };
    assert.equal(pass(0), h);
    assert.equal(pass(0, 90), h, "no tunnelling at 320 km/h");
    for (const side of [-1.2, 1.2, -h.side * 5]) assert.equal(pass(side), undefined);
    assert.ok(nearest(...[h.p[0], h.p[2]]).distance < 3.3);
  }
});

test("each tyre drops into a pothole by itself: nose first, then the tail", () => {
  for (const model of ["motorcycle", "sedan"])
    for (const h of hazards.filter((h) => h.kind === "lubang").slice(0, 8)) {
      const wheels = VEHICLE_DEFINITIONS[model].wheels;
      // Roll the right-hand side, or the only tyre, straight over the middle.
      const [x] = wheels.at(-1);
      const at = (along) =>
        potholeContact(
          {
            x: h.p[0] - x * Math.cos(h.yaw) + along * Math.sin(h.yaw),
            y: h.p[1],
            z: h.p[2] + x * Math.sin(h.yaw) + along * Math.cos(h.yaw),
            yaw: h.yaw,
            speed: 8,
          },
          model,
        );
      const front = at(-wheels[1][2]),
        rear = at(-wheels[0][2]);
      assert.ok(front.pitch > 0.01 && rear.pitch < -0.01, model);
      // Body and springs together leave the tyre on the bottom of the hole.
      const last = wheels.length - 1;
      const bottom =
        front.lift - front.pitch * wheels[last][2] + front.roll * x + front.wheelOffsets[last];
      assert.ok(Math.abs(bottom + 0.13) < 0.001, `${model} ${bottom}`);
      assert.equal(at(4), undefined);
    }
});

test("incidents match WorldRoadside on the server", () => {
  let seen = "";
  for (let site = 0; site < 6; site++)
    for (let w = 3700000; w < 3700006; w++) seen += eventKind(site, w, site % 2 === 1)?.[0] ?? "-";
  assert.equal(seen, "--ms--sl---ls--ms---lm---sm--sm---ms");
});

test("the two directions never share the open lane, and cars get through on time", () => {
  for (const kind of ["longsor", "mogok"])
    for (const site of sites.slice(0, 2)) {
      const event = { site, kind, window: 0 };
      const last = { 1: -Infinity, [-1]: -Infinity };
      const entered = { 1: 0, [-1]: 0 };
      for (let t = 0; t < 480; t += 0.5)
        for (const d of [1, -1])
          if (mayPass(event, d, t)) {
            // A car needs the blocked stretch to itself at walking pace for the far side.
            assert.ok(t - last[-d] > 4, `${kind} ${t}`);
            last[d] = t;
            entered[d]++;
          }
      assert.ok(entered[1] > 100 && entered[-1] > 100);
      assert.equal(laneAt(event, -site.side, 0), 2.55);
      assert.ok(Math.abs(laneAt(event, site.side, reach[kind]) + 2.55) < 1e-9);
      assert.equal(laneAt(event, site.side, stopLine(kind)), 2.55);
    }
});

test("cars from both sides take turns at the single lane and never end up nose to nose", () => {
  for (const kind of ["longsor", "mogok"])
    for (const phase of [0, 13, 27, 41]) {
      const site = sites.find((s) => s.slide),
        event = { site, kind, window: 0 };
      const place = (direction, metres) =>
        (direction > 0 ? site.travel : lineLength - site.travel) + metres;
      let cars = [1, -1].flatMap((direction) =>
        [0, 1, 2, 3, 4].map((n) => ({
          car: { direction, seaside: site.route === "coast" },
          travel: place(direction, -stopLine(kind) - 3 - n * 8.4),
          speed: 0,
          lane: 2.55,
          stuck: 0,
        })),
      );
      const dt = 1 / 20;
      let worst = 0,
        through = 0;
      for (let t = phase; t < phase + 150; t += dt) {
        const poses = cars.map((c) => {
          const p = carAt(c.car, c.travel, c.lane);
          return { ...p, dx: Math.sin(p.yaw), dz: Math.cos(p.yaw) };
        });
        cars.forEach((c, i) => {
          const left = place(c.car.direction, 0) - c.travel,
            p = poses[i];
          const wanted = Math.abs(left) < 60 ? laneAt(event, c.car.direction, left) : 2.55;
          c.lane += Math.max(-8 * dt, Math.min(8 * dt, wanted - c.lane));
          const hold =
            left < 120 ? holdBefore(event, c.car.direction, left, c.speed, t, poses) : undefined;
          let gap = hold === undefined ? 30 : Math.min(30, hold + 7);
          poses.forEach((o, k) => {
            const u = o.x - p.x,
              v = o.z - p.z,
              far = u * p.dx + v * p.dz;
            if (k !== i && far > 0 && Math.abs(u * p.dz - v * p.dx) < 2.25)
              gap = Math.min(gap, far);
          });
          c.speed = Math.min(c.speed + dt * 2.5, followingSpeed(gap));
          c.travel += c.speed * dt;
          // Standing between the two lines is what a deadlock looks like.
          c.stuck = c.speed < 0.3 && Math.abs(left) < stopLine(kind) - 3 ? c.stuck + dt : 0;
          worst = Math.max(worst, c.stuck);
        });
        const left = cars.filter((c) => c.travel < place(c.car.direction, 60));
        through += cars.length - left.length;
        cars = left;
      }
      assert.equal(through, 10, `${kind} ${phase}`);
      assert.ok(worst < 3, `${kind} ${phase}: stuck ${worst.toFixed(1)} s`);
    }
});

test("the herd holds both lanes while traffic waits and leaves them before it moves", () => {
  for (const turn of [0, 1])
    for (let t = 0; t < 60; t += 0.25) {
      const now = turn * 60 + t;
      const crossing = Array.from({ length: HERD }, (_, n) => cowAt(n, now)).some(
        (c) => Math.abs(c.lateral) < 5.2,
      );
      if (mayPass({ kind: "sapi", site: sites[0] }, 1, now)) assert.equal(crossing, false, `${t}`);
    }
});

test("queued cars stand on the road on both approaches", () => {
  for (const site of sites)
    for (const direction of [1, -1]) {
      const travel = (direction > 0 ? site.travel : lineLength - site.travel) - 20;
      const p = carAt({ direction, seaside: site.route === "coast" }, travel);
      const gap = Math.hypot(p.x - site.p[0], p.z - site.p[2]);
      assert.ok(gap > 15 && gap < 25, `${site.id} ${direction} ${gap}`);
      assert.ok(nearest(p.x, p.z).distance < 3.4);
    }
});

test("a landslide stays out of the open lane and away from every building", async () => {
  const { slideDepth, TO } = await import("../src/game/touring/roadside/slide.ts");
  const { lots } = await import("../src/game/touring/estate.ts");
  for (const site of sites.filter((s) => s.slide)) {
    let peak = 0;
    for (let v = -14; v <= 14; v += 0.5) {
      for (let l = 0; l <= 0.5; l += 0.25) assert.ok(slideDepth(l, v, site.id) < 0);
      for (let l = 1; l < 9; l += 0.5) peak = Math.max(peak, slideDepth(l, v, site.id));
      assert.ok(slideDepth(TO, v, site.id) < 0);
    }
    assert.ok(peak > 1.2 && peak < 3.2, `${site.id}: ${peak}`);
    for (const l of lots) assert.ok(Math.hypot(l.p[0] - site.p[0], l.p[2] - site.p[2]) >= 38);
  }
});

test("rain stands in the ruts and at the edge, in stretches, and drains off slopes", async () => {
  const { roadBasin, roadLine, inPool, standing } =
    await import("../src/game/weather/standing-water.ts");
  const share = (lateral, level, hold = 1) => {
    let wet = 0;
    for (let v = 0; v < 500; v += 0.5)
      if (roadBasin(lateral, v, 5.2, 5.2, hold) > roadLine(level)) wet++;
    return wet / 1000;
  };
  const crown = share(0.2, 1),
    rut = Math.min(share(1.82, 1), share(-1.82, 1), share(3.38, 1)),
    between = share(2.6, 1);
  assert.ok(rut > 2 * between && rut > 2 * crown, `${rut} ${between} ${crown}`);
  assert.ok(rut > 0.15 && rut < 0.75, `${rut}`);
  assert.ok(share(1.82, 0.5) < rut, "shrinks while drying");
  assert.ok(share(1.82, 1, 0.7) < rut / 2, "runs off a slope");
  assert.equal(share(1.82, 0), 0);

  const { touringPuddles } = await import("../src/game/touring/puddles.ts");
  const { cityPuddles } = await import("../src/game/world/hi-puddles.ts");
  const { nearest } = await import("../src/game/touring/model.ts");
  const road = touringPuddles();
  assert.ok(road.length > 800);
  for (const { position, geometry } of road) {
    const near = nearest(position[0], position[2]);
    assert.ok(near.distance < 1 && Math.abs(position[1] - near.y) < 0.35);
    geometry.dispose();
  }
  assert.ok(cityPuddles.length > 200);
  for (const { sky, position } of cityPuddles)
    if (Math.hypot(position[0], position[2]) < 250) assert.ok(sky);

  // The tyres meet the same water that is drawn.
  standing.pools = road.slice(100, 300);
  standing.level = 1;
  let hits = 0;
  for (const {
    position: [x, y, z],
  } of standing.pools)
    for (let i = -40; i <= 40; i++) if (inPool(x + i / 8, y, z)) hits++;
  assert.ok(hits > 10, `${hits}`);
  const [x, y, z] = standing.pools[0].position;
  assert.ok(!inPool(x, y + 9, z), "not on a bridge above");
  standing.level = 0;
  assert.ok(!standing.pools.some(({ position: [a, b, c] }) => inPool(a, b, c)));
});

test("a parcel is handed over smoothly in both directions and ends by itself", async (t) => {
  const { startHandover, handover, boxAt, handoverPose, playerHandover } =
    await import("../src/game/touring/roadside/handover.ts");
  let now = 1000;
  t.mock.method(performance, "now", () => now);
  const player = [0, 0, 0],
    keeper = [0, 0, 3];
  for (const give of [true, false]) {
    startHandover({ stall: "x", give, player, keeper });
    const start = now;
    let last;
    for (; now < start + 2880; now += 20) {
      const h = handover();
      const { at, size } = boxAt(h);
      if (last) assert.ok(Math.hypot(...at.map((n, i) => n - last[i])) < 0.25);
      last = at;
      assert.ok(size >= 0 && size <= 1);
      for (const who of ["player", "keeper"]) {
        const pose = handoverPose(h, who);
        if (pose) assert.ok(pose.weight <= 1 && pose.hands.flat().every(Number.isFinite));
      }
    }
    assert.ok(give ? last[2] > 2 : last[2] < 1, "the receiver ends up with the box");
    now += 100;
    assert.equal(handover(), undefined);
  }
  startHandover({ stall: "x", give: true, player, keeper });
  assert.ok(playerHandover([0, 0.83, 0]));
  assert.equal(playerHandover([2, 0.83, 0]), undefined, "walking off ends it");
  assert.equal(handover(), undefined);
});

test("the parcel in hand wins the F key at its stall, and the menu stays first without one", () => {
  const source = readFileSync(
    new URL("../src/game/touring/roadside/actions.ts", import.meta.url),
    "utf8",
  );
  const { outputText } = ts.transpileModule(source.replace(/^import [\s\S]*?;$/gm, ""), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  });
  const game = { sitting: false },
    road = { busy: false, helped: [] };
  const exports = {};
  vm.runInNewContext(outputText, {
    exports,
    ...places,
    sites: [],
    VEHICLE_DEFINITIONS,
    mobilityNow: () => 0,
    useGame: { getState: () => game },
    useRoadside: { getState: () => road },
    useBromoTrip: { getState: () => ({ ordering: false }) },
  });
  const ids = () =>
    exports
      .roadsideContextActions()
      .sort((a, b) => a.priority - b.priority || a.distance - b.distance)
      .map((a) => a.id);
  for (const stall of places.stalls)
    for (const [x, , z] of [stall.counter, stall.table, stall.p]) {
      game.playerPos = [x, stall.p[1] + 0.83, z];
      road.parcel = { to: stall.id };
      assert.equal(ids()[0], "jalan:serahkan", stall.id);
      road.parcel = null;
      assert.match(ids()[0], /^jalan:(kopi|mi|sate)$/);
      assert.equal(ids().includes("jalan:titipan"), places.parcelTargets(stall).length > 0);
    }
});
