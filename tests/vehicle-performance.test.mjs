import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { execFileSync, spawnSync } from "node:child_process";
import test from "node:test";
import {
  RIDE_REDLINE,
  createGearbox,
  rideEngineKind,
  rideEngineParams,
  stepGearbox,
} from "../src/game/audio/ride-engine-params.ts";
import { advanceTruck, freshTruck } from "../src/game/missions/truck-model.ts";
import { roomSchema } from "../src/game/missions/schema.ts";
import { vehicleSound } from "../src/game/audio/vehicle-sound.ts";
import { SHOWROOM_EXHIBITS } from "../src/game/showroom/models.ts";
import { combustionRunning } from "../src/game/traffic/traffic-math.ts";
import { approachingBoundary } from "../src/game/vehicles/boundary.ts";
import { RIDE_MODELS, VEHICLE_DEFINITIONS } from "../src/game/vehicles/definitions.ts";
import { EXHAUST_TIPS } from "../src/game/vehicles/exhaust-tips.ts";
import { advanceRide, bikeModel, rideCurvature } from "../src/game/vehicles/model.ts";
import {
  REVERSE_SPEED,
  rideSpeedLimit,
  vehiclePerformance,
} from "../src/game/vehicles/performance.ts";

const gas = { throttle: 1, steer: 0, brake: false };
const start = { x: 0, y: 0, z: 0, speed: 0, yaw: 0 };
const variants = [
  ...RIDE_MODELS.filter((m) => !bikeModel(m)).map((m) => [m]),
  ["van"],
  ["truck", "#d6c471"],
  ["pickup", "#d9dee0"],
  ["viar", "#2f6fb0"],
];

test("engine-off cars emit no exhaust or motor sound while rolling tires still make noise", () => {
  const pose = { x: 0, z: 0, dx: 1, dz: 0, speed: 6, kind: "car", visualKind: "sedan" };
  assert(combustionRunning(pose), "NPC traffic has no ignition switch");
  assert(combustionRunning({ ...pose, engineOn: true }));
  assert(!combustionRunning({ ...pose, engineOn: true, visualKind: "city-car" }));
  for (const speed of [0, 6]) {
    const running = combustionRunning({ ...pose, speed, engineOn: false });
    assert.equal(running, false);
    const sound = vehicleSound(speed, pose.kind, !running);
    assert.equal(sound.motor, 0);
    assert.equal(sound.tires, vehicleSound(speed, pose.kind).tires);
  }
});

test("each road model and cargo variant reaches its own normal and NOS limits", () => {
  const seen = new Set();
  for (const [model, stock] of variants) {
    const perf = vehiclePerformance(model, stock);
    const { topKmh, nosKmh, sport } = perf;
    assert(!seen.has(topKmh), model);
    seen.add(topKmh);
    assert.equal(nosKmh, topKmh + (sport ? 10 : 0));
    assert(nosKmh <= 340);
    assert(nosKmh / 3.6 <= rideSpeedLimit(model));
    if (nosKmh > 126) assert((nosKmh + 1) / 3.6 > rideSpeedLimit(model));
    assert.equal(Boolean(EXHAUST_TIPS[model]?.length), !perf.electric, model);
    assert.equal(sport, rideEngineKind(model) === "sport-car");
    for (const hz of [20, 60, 120]) {
      let p = start;
      const tick = (boost, controls = gas) => advanceRide(p, controls, 1 / hz, boost, false, perf);
      for (let i = 0; i < 17 * hz; i++) p = tick(false);
      assert(Math.abs(p.speed * 3.6 - topKmh) < 0.001, model);
      for (let i = 0; i < 2.2 * hz; i++) p = tick(true);
      assert(Math.abs(p.speed * 3.6 - nosKmh) < 0.001, model);
      for (let i = 0; i < 2 * hz; i++) p = tick(false);
      assert(Math.abs(p.speed * 3.6 - topKmh) < 0.001, model);
      const stopTime = topKmh <= 126 ? 2 : topKmh <= 220 ? 3 : 4;
      for (let i = 0; i < stopTime * hz; i++) p = tick(true, { ...gas, brake: true });
      assert.equal(p.speed, 0);
      for (let i = 0; i < 3 * hz; i++) p = tick(true, { ...gas, throttle: -1 });
      assert.equal(p.speed, -REVERSE_SPEED);
    }
  }
});

test("reverse holds one long, lightly loaded gear for cars, bikes and cargo without NOS or bursts", () => {
  assert.equal(REVERSE_SPEED, 6);
  for (const model of RIDE_MODELS) {
    const perf = vehiclePerformance(model);
    const bike = bikeModel(model);
    const kind = rideEngineKind(model);
    const box = createGearbox(kind, 0, perf.topKmh, model);
    const reverse = { ...gas, throttle: -1 };
    let p = start;
    for (let i = 0; i < 600; i++) {
      p = advanceRide(p, reverse, 1 / 60, i < 240, bike, perf);
      const previous = box.rpm;
      stepGearbox(box, p.speed, -1, false, 1 / 60);
      assert(box.rpm >= previous && box.rpm < 0.36, model);
      assert.equal(box.gear, 0);
      assert.equal(box.lift, 0);
      assert.equal(box.afterfire?.serial ?? 0, 0);
      if (i >= 180) assert.equal(p.speed, -REVERSE_SPEED);
    }
    assert(box.load < 0.2);
    const joined = createGearbox(kind, p.speed, perf.topKmh, model);
    assert.equal(joined.gear, 0);
    assert(Math.abs(box.rpm - joined.rpm) < 0.02, model);
    for (let i = 0; i < 60; i++) {
      p = advanceRide(p, { ...gas, throttle: 0 }, 1 / 60, false, bike, perf);
      stepGearbox(box, p.speed, 0, false, 1 / 60);
    }
    assert.equal(p.speed, 0);
    assert(box.rpm < 0.2);
  }
});

test("mission truck can back through the yard and share its full speed", () => {
  let truck = freshTruck();
  for (let i = 0; i < 40; i++)
    truck = advanceTruck(truck, { ...gas, throttle: -1 }, 0.05, () => false);
  assert.equal(truck.speed, -4.5);
  const active = {
    id: "delivery",
    type: "TRUCK_DELIVERY",
    sourceEventId: "truck",
    status: "ACTIVE",
    acceptedAt: 0,
    expiresAt: 10,
    sourceEndedAt: null,
    progress: 0,
    carrying: false,
    lastActionAt: 0,
    reward: 1,
    truck,
  };
  const session = { revision: 1, active, last: null, finished: [], contribution: 0, updatedAt: 1 };
  const room = { revision: 1, sessions: { "3e844110-fa5e-4dc0-927b-0679b24568e3": session } };
  assert(roomSchema.safeParse(room).success);
  truck.speed = -4.51;
  assert(!roomSchema.safeParse(room).success);
});

test("NOS is exclusive to Sport cars, even on sport motorcycles", () => {
  for (const exhibit of SHOWROOM_EXHIBITS) {
    assert.equal(
      vehiclePerformance(exhibit.model).sport,
      exhibit.category === "Mobil sport",
      exhibit.model,
    );
  }
});

test("only Sport models gain acceleration from a forced NOS input", () => {
  for (const model of [...RIDE_MODELS, "unknown"]) {
    const spec = vehiclePerformance(model);
    const tick = (nos) => advanceRide(start, gas, 1 / 60, nos, bikeModel(model), spec).speed;
    assert.equal(tick(true) > tick(false), spec.sport, model);
    if (spec.sport) assert(EXHAUST_TIPS[model]?.length, model);
  }
});

test("the Panigale uses six gears, sport handling and the stock top speed even on forced NOS", () => {
  const model = "cung-eclipse";
  const spec = vehiclePerformance(model);
  assert.equal(spec.topKmh, 318.4);
  assert.equal(spec.nosKmh, 318.4);
  assert.equal(spec.sportHandling, true);
  assert.equal(rideSpeedLimit(model), 88.45);
  assert.equal(rideEngineKind(model), "sporty");
  for (const hz of [20, 60, 120]) {
    const box = createGearbox(rideEngineKind(model), 0, spec.topKmh, model);
    let p = start;
    const shifts = [];
    for (let i = 0; i < 15 * hz; i++) {
      p = advanceRide(p, gas, 1 / hz, false, true, spec);
      stepGearbox(box, p.speed, 1, false, 1 / hz);
      if (box.upshiftAge === 0) shifts.push(box.gear + 1);
    }
    assert.deepEqual(shifts, [2, 3, 4, 5, 6]);
    assert(Math.abs(p.speed * 3.6 - spec.topKmh) < 0.001);
    for (let i = 0; i < 2 * hz; i++) p = advanceRide(p, gas, 1 / hz, true, true, spec);
    assert(Math.abs(p.speed * 3.6 - spec.nosKmh) < 0.001);
    for (let i = 0; i < 4 * hz; i++)
      p = advanceRide(p, { ...gas, brake: true }, 1 / hz, false, true, spec);
    assert.equal(p.speed, 0);
  }
  for (const other of ["motorcycle", "scooter", "sport-bike"]) {
    assert.equal(vehiclePerformance(other).topKmh, 100);
    assert.equal(vehiclePerformance(other).nosKmh, 100);
  }
});

test("the Spider reaches 330 km/h and brakes safely from both the old and new NOS limits", () => {
  const spec = vehiclePerformance("cung-velocity");
  assert.equal(spec.topKmh, 330);
  assert.equal(spec.nosKmh, 340);
  for (const [kmh, seconds, distance] of [
    [220, 3, 80],
    [spec.nosKmh, 4, 140],
  ]) {
    for (const hz of [20, 60, 120]) {
      let p = { ...start, speed: kmh / 3.6 };
      for (let i = 0; i < seconds * hz; i++)
        p = advanceRide(p, { ...gas, brake: true }, 1 / hz, true, false, spec);
      assert.equal(p.speed, 0);
      assert(p.z > 0 && p.z < distance, String(p.z));
    }
  }
});

test(
  "server and client agree on every model's network speed limit",
  { skip: !process.env.WORLD_QA_BACKEND },
  () => {
    const server = JSON.parse(
      execFileSync(
        "php",
        [
          "-r",
          String.raw`
    require 'app/Services/World/WorldVehicles.php';
    $class = App\Services\World\WorldVehicles::class;
    $limits = ['reverse'=>$class::REVERSE_SPEED];
    foreach (array_keys($class::CAPACITY) as $model) $limits[$model] = $class::maxPoseSpeed($model);
    echo json_encode($limits);
  `,
        ],
        { cwd: process.env.WORLD_QA_BACKEND, encoding: "utf8" },
      ),
    );
    assert.equal(REVERSE_SPEED, server.reverse);
    for (const model of RIDE_MODELS) assert.equal(rideSpeedLimit(model), server[model], model);
  },
);

test("the city edge warning gives more room to brake at high speed", () => {
  const car = { ...start, x: 650, yaw: Math.PI / 2 };
  const half = VEHICLE_DEFINITIONS["cung-velocity"].collision.half;
  assert(!approachingBoundary({ ...car, speed: 20 }, half));
  assert(
    approachingBoundary({ ...car, speed: vehiclePerformance("cung-velocity").nosKmh / 3.6 }, half),
  );
  assert(
    !approachingBoundary(
      { ...car, speed: vehiclePerformance("cung-velocity").nosKmh / 3.6, yaw: -Math.PI / 2 },
      half,
    ),
  );
});

test("published limits and sport classification match Cung Motor", () => {
  const doc = readFileSync(new URL("../docs/kecepatan-kendaraan.md", import.meta.url), "utf8");
  const cars = SHOWROOM_EXHIBITS.filter((v) => !bikeModel(v.model));
  const sport = [],
    ordinary = [];
  for (const v of cars) {
    const spec = vehiclePerformance(v.model);
    assert.equal(spec.sport, v.category === "Mobil sport", v.name);
    let pose = start;
    const times = [];
    for (let frame = 1; frame <= 60 * 17 && times.length < 2; frame++) {
      pose = advanceRide(pose, gas, 1 / 60, false, false, spec);
      if (pose.speed * 3.6 >= (times.length ? 100 : 60) - 1e-6)
        times.push((Math.round(frame / 6) / 10).toFixed(1).replace(".", ",") + " dtk");
    }
    assert.equal(times.length, 2, v.name);
    const label = spec.electric ? "Biasa · Listrik" : spec.sport ? "Sport" : "Biasa";
    assert(
      doc.includes(
        ["", v.name, label, spec.topKmh, spec.sport ? spec.nosKmh : "—", ...times, ""]
          .join(" | ")
          .trim(),
      ),
      v.name,
    );
    (spec.sport ? sport : ordinary).push(spec.acceleration);
  }
  assert(Math.min(...sport) > Math.max(...ordinary));
  assert(rideCurvature(1, 23, false, true) > rideCurvature(1, 23, false));
  assert.equal(rideCurvature(1, 0, false, true), rideCurvature(1, 0, false));
});

// In a working copy, catch asset/audio changes even when no speed or seat
// changed. An exported source tree still runs the data and behavior tests.
test("local car changes include an update to docs/mobil.md", () => {
  const root = new URL("../", import.meta.url);
  if (!existsSync(new URL(".git", root))) return;
  const result = spawnSync(
    "git",
    [
      "status",
      "--porcelain=v1",
      "--no-renames",
      "-z",
      "--untracked-files=all",
      "--",
      "docs/mobil.md",
      "src/game/assets/cars/",
      "src/game/showroom/models.ts",
      "src/game/vehicles/",
      "src/game/traffic/VehicleModel.tsx",
      "src/game/traffic/VehicleExhaust.tsx",
      "src/game/audio/*-engine*.ts",
      "src/game/audio/ride-starter.ts",
      "src/ui/hud/CarControls*",
      "src/ui/hud/car-*",
      "src/ui/hud/workshop-*",
      "src/ui/hud/garasi-*",
      "src/ui/hud/VehicleHud*",
      "src/ui/hud/GarageVehicle*",
      "src/ui/hud/ShowroomVehicle*",
      "src/ui/hud/Workshop*",
      "src/ui/hud/GarasiPanel*",
      "src/ui/hud/VehicleSpecs*",
      "public/assets/vehicles/garage/",
      "public/assets/vehicles/showroom/",
      "public/assets/vehicles/rims/",
      "public/assets/vehicles/brakes/",
      "public/assets/audio/engine/",
    ],
    { cwd: root, encoding: "utf8" },
  );
  if (result.error?.code === "ENOENT") return;
  assert.equal(result.status, 0, result.stderr);
  const files = result.stdout
    .split("\0")
    .filter(Boolean)
    .map((entry) => entry.slice(3));
  const car = files.find(
    (path) => !/\/(?:mobil\.md|motorcycles\.ts|bike-fall\.ts|cung-eclipse\.[^/]+)$/.test(path),
  );
  if (car)
    assert(
      files.includes("docs/mobil.md"),
      "Baca dan perbarui docs/mobil.md untuk perubahan di " + car,
    );
});

test("docs/mobil.md matches every showroom ID, seat count, speed, gear and exhaust outlet", () => {
  const doc = readFileSync(new URL("../docs/mobil.md", import.meta.url), "utf8");
  const rows = doc
    .split("## Mobil di Cung Motor")[1]
    .split("###")[0]
    .split("\n")
    .filter((line) => line.startsWith("| ") && !line.startsWith("| ---"))
    .slice(1)
    .map((line) =>
      line
        .split("|")
        .slice(1, -1)
        .map((cell) => cell.trim().replaceAll("`", "")),
    );
  const cars = SHOWROOM_EXHIBITS.filter((v) => !bikeModel(v.model));
  assert.equal(
    rows.length,
    cars.length,
    "check for missing cars or obsolete entries in docs/mobil.md",
  );
  for (const { id, model, name } of cars) {
    const spec = vehiclePerformance(model);
    const { drive } = createGearbox(rideEngineKind(model), 0, spec.topKmh, model);
    const first = Math.round(drive.up[0] * spec.topKmh * 10) / 10;
    for (const [i, threshold] of drive.up.entries()) {
      assert(threshold > (drive.up[i - 1] ?? 0) && threshold < 1, name);
    }
    const expected = [
      name,
      id,
      model,
      VEHICLE_DEFINITIONS[model].seats.length,
      spec.topKmh,
      spec.sport ? spec.nosKmh : "—",
      spec.electric ? "D" : drive.up.length + 1,
      spec.electric ? "—" : drive.cut * 1000,
      spec.electric ? "—" : String(first).replace(".", ","),
      EXHAUST_TIPS[model]?.length ?? 0,
    ];
    assert.deepEqual(
      rows.find((row) => row[1] === id),
      expected.map(String),
      name,
    );
  }
});

test("all combustion cars shift earlier, once per gear, independent of Web Audio", () => {
  for (const [model, stock] of variants) {
    const perf = vehiclePerformance(model, stock);
    if (perf.electric) continue;
    for (const hz of [20, 60, 120]) {
      const box = createGearbox(rideEngineKind(model), 0, perf.topKmh, model);
      assert(box.drive.cut >= 0.11 && box.drive.cut <= 0.3, model);
      let p = start;
      const pulses = [];
      for (let i = 0; i < hz * 17; i++) {
        p = advanceRide(p, gas, 1 / hz, false, false, perf);
        const { gear, rpm } = box;
        stepGearbox(box, p.speed, 1, false, 1 / hz);
        if (box.upshiftAge === 0) {
          assert.equal(box.gear, gear + 1);
          assert(rpm >= RIDE_REDLINE && box.load === 0, model);
          if (gear === 0) assert(p.speed * 3.6 < 0.275 * perf.topKmh, model);
          pulses.push(box.gear);
        }
      }
      assert(box.drive.up.length >= 3, model);
      assert.deepEqual(
        pulses,
        box.drive.up.map((_, i) => i + 1),
        model,
      );
      const joining = createGearbox(box.kind, p.speed, perf.topKmh, model);
      assert.equal(joining.upshiftAge, Infinity);
      assert.equal(joining.gear, box.drive.up.length);
      for (const speed of [p.speed, 14, 6, 0, -3]) {
        stepGearbox(box, speed, 0, true, 1 / hz);
        assert(box.upshiftAge > 0.19);
      }
      assert.equal(box.gear, 0);
    }
  }
});

test("coasting, braking and reversing never trigger an upshift even at redline", () => {
  for (const [speed, throttle, brake] of [
    [20, 0, false],
    [20, 1, true],
    [-20, 1, false],
  ]) {
    const box = createGearbox("car", 0);
    for (let i = 0; i < 120; i++) stepGearbox(box, speed, throttle, brake, 1 / 60);
    assert.equal(box.gear, 0);
    assert.equal(box.upshiftAge, Infinity);
  }
});

test("the Wuling and Taycan use a silent single-speed drive, including ambient traffic", () => {
  assert.deepEqual(
    RIDE_MODELS.filter((m) => vehiclePerformance(m).electric),
    ["city-car", "cung-taycan"],
  );
  assert.equal(rideEngineKind("baja-ev"), "car");
  for (const model of ["city-car", "cung-taycan"]) {
    assert.equal(rideEngineKind(model), "electric");
    const spec = vehiclePerformance(model);
    const box = createGearbox("electric", 0, spec.topKmh, model);
    for (let speed = 0; speed <= spec.nosKmh / 3.6; speed += 0.25) {
      stepGearbox(box, speed, 1, false, 0.05);
      assert.equal(box.gear, 0);
      assert.equal(box.upshiftAge, Infinity);
      assert.equal(rideEngineParams(box.kind, speed, 1, false, box.rpm).motor, 0);
      assert.equal(vehicleSound(speed, "car", true).motor, 0);
    }
    assert(vehicleSound(10, "car", true).tires > 0);
    assert(rideEngineParams("electric", 15, 0, true, box.rpm).squeal > 0);
  }
});
