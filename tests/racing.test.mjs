import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { circuit, rejoinPoint } from "../src/game/mandalika/track.ts";
import {
  checkedRaceBoard,
  raceClass,
  replay,
  gridGuide,
  formatTime,
  meetReason,
  inMeetPit,
  racePins,
  meetBays,
  meetParking,
} from "../src/game/mandalika/racing.ts";
import { VEHICLE_DEFINITIONS } from "../src/game/vehicles/definitions.ts";
import { vehiclePerformance } from "../src/game/vehicles/performance.ts";
import { SHOWROOM_EXHIBITS } from "../src/game/showroom/models.ts";

test("the racing board accepts a new player and rejects partial responses before render", () => {
  const empty = {
    week: "2026-12-21",
    best: null,
    vote: null,
    entries: [],
    offers: [],
    leaders: [],
  };
  assert.equal(checkedRaceBoard(empty), empty);
  const entry = { id: "one", name: "Ayu", model: "cung-supra", color: "#b51d28" };
  assert.deepEqual(checkedRaceBoard({ ...empty, entries: [entry] }).entries, [entry]);
  for (const bad of [
    null,
    {},
    { ...empty, offers: null },
    { ...empty, leaders: {} },
    { ...empty, entries: [null] },
    { ...empty, entries: [{ ...entry, model: "unknown" }] },
  ]) {
    assert.throws(() => checkedRaceBoard(bad), /Data balap belum lengkap/);
  }
});

test("a lap recovery points to the last legal segment, never past a gate or across the finish", () => {
  for (const position of [0, 604.68, 965, 1074.9]) {
    const target = rejoinPoint(position);
    const point = circuit[(111 + Math.floor(position)) % 1075];
    assert.equal(target.x, point.x);
    assert.equal(target.z, point.z);
  }
});

test("ghost interpolation crosses the yaw seam and stops after the recorded finish", () => {
  const samples = [
    [0, 90.5, 1, 3.12],
    [1000, 102.5, 4, -3.12],
  ];
  assert.equal(replay(samples, -1), null);
  const p = replay(samples, 500);
  assert.equal(p.x, 96.5);
  assert.equal(p.z, 2.5);
  assert.ok(Math.abs(p.yaw - Math.PI) < 1e-6);
  assert.equal(replay(samples, 1001), null);
  assert.equal(formatTime(72589), "01:12.589");
  assert.match(gridGuide(-5110, 5003, true), /Di grid/);
  assert.match(gridGuide(-5110, 5000, true), /lajur/);
  assert.match(gridGuide(-4922, 5003, false), /Di grid/);
});

test("Car Meet explains registration blockers and accepts a stopped owner at the marked pit", () => {
  const { x, z } = racePins.meet;
  const car = {
    mine: true,
    model: "cung-rx7",
    occupants: [{ seat: 0, status: "active", connectionId: "driver" }],
    pose: { speed: 0 },
  };
  const reason = (v, ...flags) => meetReason(-5000 + x, 5000 + z, v, "driver", ...flags);
  assert.equal(reason(car), "");
  assert.equal(inMeetPit(-4770, 4991), true);
  assert.equal(inMeetPit(-4769, 4991), false);
  assert.match(meetReason(0, 0, car, "driver"), /Mandalika/);
  assert.match(meetReason(-4920, 5000, car, "driver"), /pit/);
  assert.match(reason(undefined), /Garasi/);
  assert.match(reason({ ...car, mine: false }), /milikmu/);
  assert.match(reason({ ...car, occupants: [] }), /pengemudi/);
  assert.match(reason({ ...car, model: "cung-eclipse" }), /Motor/);
  assert.match(reason({ ...car, model: "truck" }), /Jalan atau Sport/);
  assert.match(reason({ ...car, pose: { speed: 0.8 } }), /Berhenti/);
  assert.match(reason(car, true), /Senin/);
  assert.match(reason(car, false, true), /batalkan/);
  assert.match(reason(car, false, false, true), /server/);
});

test("weekly exhibits fit the 56 pit bays and rotate overflow without inventing entries", () => {
  const entries = Array.from({ length: 60 }, (_, id) => ({ id, model: "cung-raptor" }));
  assert.deepEqual(meetParking([], 0), []);
  const first = meetParking(entries, 0);
  assert.equal(first.length, 56);
  assert.equal(first[0].x, -192.5);
  assert.equal(first.at(-1).x, 192.5);
  assert.deepEqual(
    meetParking(entries, 30000).map(({ entry }) => entry.id),
    [56, 57, 58, 59],
  );
  assert.deepEqual(meetParking(entries, 60000), first);
  const c = Math.abs(Math.cos(meetBays.yaw)),
    s = Math.abs(Math.sin(meetBays.yaw));
  for (const { model } of SHOWROOM_EXHIBITS) {
    if (raceClass(model) === "Motor") continue;
    const [w, , l] = VEHICLE_DEFINITIONS[model].size;
    assert.ok(w * c + l * s < meetBays.pitch, model);
    const halfDepth = (l * c + w * s) / 2;
    assert.ok(meetBays.z - halfDepth > -27.5 && meetBays.z + halfDepth < -21.8, model);
  }
});

const backend = process.env.WORLD_QA_BACKEND;
test(
  "race surface, class and speed match the authoritative Mandalika course",
  { skip: !backend },
  () => {
    const track = JSON.parse(readFileSync(backend + "/config/world-mandalika.json", "utf8"));
    assert.equal(track.length, circuit.length - 1);
    for (let i = 0; i < track.length; i++) {
      const point = circuit[(111 + i) % track.length];
      assert.ok(Math.hypot(track[i][0] - point.x, track[i][1] - point.z) < (i === 0 ? 0.7 : 0.01));
    }
    const models = JSON.parse(
      execFileSync(
        "php",
        [
          "-r",
          String.raw`
 require "app/Services/World/WorldVehicles.php";
 $v=App\Services\World\WorldVehicles::class;
 foreach (array_keys($v::CAPACITY) as $m) $limits[$m]=[$v::raceClass($m),$v::raceSpeed($m)];
 echo json_encode($limits);`,
        ],
        { cwd: backend, encoding: "utf8" },
      ),
    );
    for (const { model } of SHOWROOM_EXHIBITS) {
      assert.equal(models[model][0], raceClass(model), model);
      assert.ok(Math.abs(models[model][1] - vehiclePerformance(model).nosKmh / 3.6) < 0.011, model);
    }
  },
);
