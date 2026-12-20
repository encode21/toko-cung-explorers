import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { circuit } from "../src/game/mandalika/track.ts";
import { raceClass, replay, gridGuide, formatTime } from "../src/game/mandalika/racing.ts";
import { vehiclePerformance } from "../src/game/vehicles/performance.ts";
import { SHOWROOM_EXHIBITS } from "../src/game/showroom/models.ts";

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
