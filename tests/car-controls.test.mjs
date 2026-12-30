import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";
import { create } from "zustand";
import { inBromo } from "../src/game/bromo/model.ts";
import { tourRegion } from "../src/game/touring/model.ts";
import { hornModel } from "../src/game/audio/vehicle-horns.ts";
import { distanceGain } from "../src/game/audio/world-acoustics.ts";
import * as model from "../src/game/vehicles/model.ts";
import { workshopObserver, workshopStop } from "../src/game/vehicles/workshop.ts";
import {
  REVERSE_SPEED,
  rideSpeedLimit,
  vehiclePerformance,
} from "../src/game/vehicles/performance.ts";
import {
  carDriveInput,
  setCarIgnition,
  useCarControls,
} from "../src/game/vehicles/car-controls.ts";

const keys = {
  forward: false,
  back: false,
  left: false,
  right: false,
  yawLeft: false,
  yawRight: false,
  jump: false,
};
const idle = { throttle: 0, steer: 0, brake: false };
const controls = useCarControls.getState;

test("car and bike sticks steer independently of gas, braking and reverse", () => {
  for (const bike of [true, false]) {
    const reverse = { held: 0 };
    const drive = (speed, steer, held = keys) =>
      carDriveInput(controls(), held, speed, true, reverse, 0.1, steer);
    setCarIgnition(bike ? null : "car");
    for (const steer of [-1, -0.4, 0, 0.6, 1]) {
      assert.deepEqual(drive(0, steer), { ...idle, steer });
      assert.deepEqual(drive(7, steer), { ...idle, steer });
    }
    controls().setGas(true, bike);
    assert.deepEqual(drive(0, -0.4), { throttle: 1, steer: -0.4, brake: false });
    assert.deepEqual(drive(1, 1), { throttle: 1, steer: 1, brake: false });
    controls().setBrake(true);
    assert.deepEqual(drive(1, 0.7), { throttle: 0, steer: 0.7, brake: true });
    controls().setGas(false);
    for (let i = 0; i < 3; i++) assert.equal(drive(0, -1).brake, true);
    assert.equal(drive(0, -1).throttle, -1);
    controls().release();
    assert.deepEqual(drive(0, -1, { ...keys, forward: true }), {
      throttle: 1,
      steer: -1,
      brake: false,
    });
    assert.equal(reverse.held, 0);
  }
  setCarIgnition(null);
});

test("the wheel and pedals are independent and the key discards old input", () => {
  setCarIgnition(null);
  const reverse = { held: 0 };
  const drive = (speed, key = {}) =>
    carDriveInput(
      controls(),
      { ...keys, ...key },
      speed,
      controls().vehicleId === "car",
      reverse,
      1 / 60,
    );
  controls().setGas(true);
  assert.equal(controls().gas, false);
  assert.deepEqual(drive(0, { forward: true }), idle);
  controls().setBrake(true);
  for (let i = 0; i < 60; i++) assert.deepEqual(drive(0), { ...idle, brake: true });
  setCarIgnition("car");
  assert.deepEqual(drive(0), idle);
  controls().setSteer(-0.52);
  assert.deepEqual(drive(0), { ...idle, steer: -0.52 });
  controls().setGas(true);
  assert.deepEqual(drive(0), { throttle: 1, steer: -0.52, brake: false });
  controls().setSteer(2);
  assert.equal(drive(3).steer, 1);
  controls().setBrake(true);
  for (let i = 0; i < 60; i++) assert.deepEqual(drive(0), { throttle: 0, steer: 1, brake: true });
  controls().release();
  assert.deepEqual(drive(0), idle);
  assert.deepEqual(drive(0, { forward: true, left: true }), { ...idle, steer: -1, throttle: 1 });
  assert.equal(drive(1, { yawLeft: true }).steer, -1);
  assert.equal(drive(1, { yawRight: true }).steer, 1);
  assert.equal(drive(1, { yawRight: true, left: true }).steer, 0);
  assert.deepEqual(drive(1, { forward: true, jump: true }), { ...idle, brake: true });
  controls().setGas(true);
  setCarIgnition(null);
  assert.deepEqual(drive(4), idle);
});

test("braking must stop the car before a sustained touch requests reverse", () => {
  setCarIgnition("car");
  for (const fps of [30, 60, 120]) {
    const reverse = { held: 0 };
    const drive = (speed, key = {}) =>
      carDriveInput(controls(), { ...keys, ...key }, speed, true, reverse, 1 / fps);
    controls().setBrake(true);
    for (let i = 0; i < fps; i++) assert.deepEqual(drive(2), { ...idle, brake: true });
    for (let i = 0; i < fps * 0.3; i++) assert.deepEqual(drive(0), { ...idle, brake: true });
    for (let i = 0; i < fps * 0.1; i++) drive(0);
    assert.equal(drive(0).throttle, -1);
    assert.equal(drive(-1).throttle, -1);
    controls().release();
    assert.deepEqual(drive(0), idle);
    assert.deepEqual(drive(1, { back: true }), { ...idle, brake: true });
    assert.equal(drive(0, { back: true }).throttle, -1);
  }
  setCarIgnition(null);
});

// Use the game's actual command handlers with an isolated channel and no WebGL scene.
const runtime = ts.transpileModule(
  readFileSync(new URL("../src/game/vehicles/runtime.ts", import.meta.url), "utf8").replace(
    /^import [\s\S]*?;$/gm,
    "",
  ),
  {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  },
).outputText;
function setup() {
  setCarIgnition(null);
  const car = {
    id: "car",
    model: "sedan",
    revision: 1,
    pose: { x: 0, y: 0, z: 0, speed: 0, yaw: 0 },
    occupants: [{ seat: 0, connectionId: "me", status: "active" }],
  };
  const packets = [];
  const horns = [];
  const gang = { inside: null };
  const gameUi = { traveling: false };
  const workshop = { service: null };
  const ignition = [];
  const exports = {};
  let now = 1000;
  vm.runInNewContext(runtime, {
    exports,
    create,
    ...model,
    workshopObserver,
    workshopStop,
    useWorkshop: { getState: () => workshop },
    inBromo,
    tourRegion,
    useCarControls,
    setCarIgnition,
    cueRideStarter: (id) => ignition.push(id),
    REVERSE_SPEED,
    rideSpeedLimit,
    vehiclePerformance,
    connectionId: "me",
    document: { hidden: false },
    performance: { now: () => now },
    useMobility: { getState: () => ({ vehicles: [car] }) },
    useChannels: { getState: () => ({ playing: true, lease: { channel: "test" } }) },
    useGame: { getState: () => ({ overlay: "none", playerPos: [0, 0, 0] }) },
    useGang: { getState: () => gang },
    useGameUi: { getState: () => gameUi },
    playHornSfx: (model) => horns.push(model),
    hornModel,
    distanceGain,
    gameUiBlocked: () => false,
    followVehicleGang: () => {},
    getActiveChannel: () => ({ send: ({ payload }) => packets.push(payload) }),
  });
  return {
    api: exports,
    horns,
    gang,
    gameUi,
    ignition,
    car,
    packets,
    workshop,
    tick: () => {
      now += 1001;
    },
  };
}

test("local, broadcast and incoming horns are silent in Kampung and during travel", () => {
  const { api, car, horns, packets, gang, gameUi, tick } = setup();
  const play = () => {
    tick();
    api.honk(car);
    api.handleHorn({ room: "test", model: "car", x: 1, z: 0 });
  };
  gameUi.traveling = true;
  play();
  gameUi.traveling = false;
  gang.inside = 1;
  play();
  assert.deepEqual(horns, []);
  assert.equal(packets.length, 0);
  gang.inside = null;
  play();
  assert.deepEqual(horns, ["sedan", "car"]);
  assert.equal(packets.length, 1);
});

test("workshop visibility follows a valid driver's packets, then falls back to the lease", () => {
  const { api, car, workshop, packets, tick } = setup();
  car.personal = true;
  car.pose = { ...car.pose, x: -24, z: -20 };
  workshop.service = { id: car.id };
  api.publishVehiclePose(car, car.pose, false);
  assert.equal(packets[0].inWorkshop, true);
  assert(!("inWorkshop" in packets[0].pose));
  workshop.service = null;
  tick();
  api.publishVehiclePose(car, car.pose, false);
  assert.equal(packets[1].inWorkshop, false);

  car.occupants[0].connectionId = "driver";
  const entry = { ...packets[0], driver: "driver", seq: 1 };
  const hidden = () => api.hiddenAtWorkshop(car);
  for (const bad of [{ room: "wrong" }, { driver: "stranger" }, { revision: 7 }]) {
    api.handleVehiclePose({ ...entry, ...bad });
    assert.equal(hidden(), false);
  }
  api.handleVehiclePose(entry);
  assert(hidden());
  car.occupants.push({ connectionId: "me", seat: 1, status: "active" });
  assert.equal(hidden(), false, "the passenger keeps the vehicle");
  car.occupants.pop();
  tick();
  assert.equal(hidden(), false, "no stale packet can leave a hidden car");
  car.workshopBy = "driver";
  assert(hidden(), "the mobility snapshot covers a late join");
  api.handleVehiclePose({ ...packets[1], driver: "driver", seq: 2 });
  assert.equal(hidden(), false, "exit is immediate, even before the next poll");
  delete car.workshopBy;
  api.handleVehiclePose(entry);
  assert.equal(hidden(), false, "an out-of-order entry cannot hide it again");
  api.handleVehiclePose({ ...entry, seq: 3, pose: { ...car.pose, speed: 10 } });
  assert.equal(hidden(), false);
  api.handleVehiclePose({ ...entry, seq: 4, pose: { ...car.pose, z: 170 } });
  assert.equal(hidden(), false);
});

test("only the local seated driver can switch to a cabin or rider camera", () => {
  const { api, car, ignition } = setup();
  const seat = car.occupants[0];
  const cabin = () => api.useVehicleInput.getState().cabinVehicleId;
  for (const model of ["motorcycle", "scooter", "cung-eclipse", "sport-bike"]) {
    car.model = model;
    api.toggleCabinCamera(car);
    api.syncCarDriver(car);
    assert.equal(cabin(), car.id);
    api.activateVehicleBoost(car);
    assert.equal(api.useVehicleInput.getState().boostVehicleId, null);
    seat.seat = 1;
    api.syncCarDriver(car);
    api.toggleCabinCamera(car);
    assert.equal(cabin(), null);
    seat.seat = 0;
  }
  for (const model of ["bajaj", "viar"]) {
    car.model = model;
    api.toggleCabinCamera(car);
    assert.equal(cabin(), null);
  }
  car.model = "family-mpv";
  seat.seat = 1;
  api.toggleCabinCamera(car);
  assert.equal(cabin(), null);
  seat.seat = 0;
  seat.transition = { phase: "entering" };
  api.toggleCabinCamera(car);
  assert.equal(cabin(), null);
  seat.transition = { phase: "seated" };
  api.toggleCabinCamera(car);
  assert.equal(cabin(), car.id);
  assert.deepEqual(ignition, []);
  api.toggleCarEngine(car);
  controls().setGas(true);
  api.toggleCabinCamera(car);
  assert.equal(cabin(), null);
  assert.equal(controls().gas, true);
  api.toggleCabinCamera(car);
  api.toggleCarEngine(car);
  api.syncCarDriver(car);
  assert.equal(cabin(), car.id);
  seat.transition = { phase: "exiting" };
  api.syncCarDriver(car);
  assert.equal(cabin(), null);
  seat.transition = { phase: "seated" };
  api.toggleCabinCamera(car);
  api.syncCarDriver(undefined);
  assert.equal(cabin(), null);
});

test("an ordinary vehicle cannot consume NOS even with a spoofed Sport input", () => {
  const { api, car } = setup();
  car.model = "family-mpv";
  api.toggleCarEngine(car);
  assert.equal(api.vehicleEngineOn(car), true);
  api.activateVehicleBoost({ ...car, model: "sport" });
  assert.equal(api.useVehicleInput.getState().boostVehicleId, null);
  assert.equal(api.useVehicleInput.getState().boostReadyAt, 0);
  api.toggleCarEngine(car);
});

test("only a seated driver can turn the car on and boost, and exit always removes the key", () => {
  const { api, car, ignition } = setup();
  const driver = car.occupants[0];
  const input = api.useVehicleInput.getState;
  for (const phase of ["entering", "exiting"]) {
    driver.transition = { phase };
    api.toggleCarEngine(car);
    assert.equal(api.vehicleEngineOn(car), false);
  }
  driver.transition = { phase: "seated" };
  driver.seat = 1;
  api.toggleCarEngine(car);
  assert.equal(controls().vehicleId, null);
  driver.seat = 0;
  api.activateVehicleBoost(car);
  assert.equal(input().boostVehicleId, null);
  assert.deepEqual(ignition, [], "boarding, passenger and boost do not turn the key");
  api.toggleCarEngine(car);
  api.activateVehicleBoost(car);
  assert.equal(input().boostVehicleId, car.id);
  car.occupants.push({
    connectionId: "guest",
    seat: 1,
    status: "active",
    transition: { phase: "entering" },
  });
  api.syncCarDriver(car);
  assert.equal(api.vehicleEngineOn(car), true);
  car.occupants.pop();
  assert.deepEqual(ignition, ["car"]);
  api.toggleCarEngine(car);
  assert.deepEqual(ignition, ["car", null], "off cuts the starter immediately");
  assert.equal(input().boostVehicleId, null);
  api.toggleCarEngine(car);
  driver.transition = { phase: "exiting" };
  api.syncCarDriver(car);
  driver.transition = { phase: "seated" };
  assert.equal(api.vehicleEngineOn(car), false);
  api.toggleCarEngine(car);
  api.syncCarDriver(undefined);
  assert.equal(api.vehicleEngineOn(car), false);
  car.model = "motorcycle";
  api.toggleCarEngine(car);
  assert.equal(controls().vehicleId, null);
  assert.equal(api.vehicleEngineOn(car), true);
});

test("passengers receive full reverse but ignore packets beyond the host limit", () => {
  const { api, car, packets } = setup();
  api.publishVehiclePose(car, car.pose, true);
  car.occupants[0].connectionId = "driver";
  const send = (seq, speed) =>
    api.handleVehiclePose({
      ...packets[0],
      driver: "driver",
      seq,
      pose: { ...car.pose, speed },
    });
  send(1, -6);
  assert.equal(api.remoteVehiclePose(car).speed, -6);
  send(2, -6.01);
  assert.equal(api.remoteVehiclePose(car).speed, -6);
});

test("passengers follow fresh validated ignition hints without changing the server pose", () => {
  const { api, car, packets, tick, ignition } = setup();
  api.toggleCarEngine(car);
  api.renderedVehicles.set(car.id, car.pose);
  api.renderedVehicleMotion.set(car.id, { gearbox: { rpm: 0.82 } });
  api.publishVehiclePose(car, car.pose, api.vehicleEngineOn(car));
  assert.equal(packets[0].engineOn, true);
  assert.equal(packets[0].rpm, 0.82);
  assert.equal("rpm" in api.vehicleHeartbeat(), false);
  assert.equal("engineOn" in api.vehicleHeartbeat(), false);
  car.occupants[0].connectionId = "driver";
  api.syncCarDriver(car);
  ignition.length = 0;
  car.occupants.push({ seat: 1, connectionId: "me", status: "active" });
  const packet = { ...packets[0], driver: "driver", seq: 1 };
  api.handleVehiclePose({ ...packet, room: "elsewhere" });
  assert.equal(api.remoteEngineRpm(car), undefined);
  assert.equal(api.vehicleEngineOn(car), false);
  api.handleVehiclePose(packet);
  assert.equal(api.remoteEngineRpm(car), 0.82, "revving at a standstill");
  assert.equal(api.vehicleEngineOn(car), true);
  assert.deepEqual(ignition, [], "joining an already running engine is silent");
  api.handleVehiclePose({ ...packet, seq: 2, engineOn: false, pose: { ...car.pose, speed: 5 } });
  assert.equal(api.remoteEngineRpm(car, 0.4), undefined);
  assert.equal(api.vehicleEngineOn(car), false);
  api.handleVehiclePose({ ...packet, seq: 3, rpm: 99 });
  assert.equal(api.remoteEngineRpm(car), undefined);
  assert.equal(api.remoteEngineRpm(car, 0.4), 0.4, "fallback for missing or invalid peer RPM");
  assert.equal(api.vehicleEngineOn(car), true);
  api.handleVehiclePose({ ...packet, seq: 4 });
  assert.deepEqual(ignition, ["car"], "one crank on a fresh off to on transition");
  api.handleVehiclePose({ ...packet, engineOn: false, seq: 5 });
  tick();
  assert.equal(api.vehicleEngineOn(car), false);
  api.handleVehiclePose({ ...packet, seq: 6 });
  assert.deepEqual(ignition, ["car"], "a reconnect does not replay the key turn");
  tick();
  assert.equal(api.vehicleEngineOn(car), false);
  assert.equal(api.remoteEngineRpm(car), undefined);
});
