import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";
import { create } from "zustand";
import { inBromo } from "../src/game/bromo/model.ts";
import * as model from "../src/game/vehicles/model.ts";
import { rideSpeedLimit, vehiclePerformance } from "../src/game/vehicles/performance.ts";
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

test("analog drive respects ignition and pedals can override throttle without losing steering", () => {
  const reverse = { held: 0 };
  const stick = { steer: -0.4, throttle: 0.6 };
  const drive = (speed, engineOn = true, held = keys) =>
    carDriveInput(controls(), held, speed, engineOn, reverse, 0.1, stick);
  setCarIgnition(null);
  assert.deepEqual(drive(0, false), { ...idle, steer: stick.steer });
  setCarIgnition("test");
  assert.deepEqual(drive(0), { ...stick, brake: false });
  controls().setGas(true);
  assert.deepEqual(drive(1), { ...stick, throttle: 1, brake: false });
  controls().setBrake(true);
  assert.deepEqual(drive(1), { ...stick, throttle: 0, brake: true });
  controls().setGas(false);
  assert.equal(drive(1).brake, true);
  controls().release();
  assert.equal(drive(1, true, { ...keys, jump: true }).brake, true);
  stick.throttle = -0.6;
  assert.equal(drive(1).brake, true);
  for (let i = 0; i < 3; i++) assert.equal(drive(0).brake, true);
  assert.equal(drive(0).throttle, -0.6);
  assert.equal(drive(-1).throttle, -0.6);
  assert.equal(drive(0, true, { ...keys, forward: true }).throttle, 1);
  assert.equal(reverse.held, 0);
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
  const ignition = [];
  const exports = {};
  let now = 1000;
  vm.runInNewContext(runtime, {
    exports,
    create,
    ...model,
    inBromo,
    useCarControls,
    setCarIgnition,
    cueRideStarter: (id) => ignition.push(id),
    rideSpeedLimit,
    vehiclePerformance,
    connectionId: "me",
    document: { hidden: false },
    performance: { now: () => now },
    useMobility: { getState: () => ({ vehicles: [car] }) },
    useChannels: { getState: () => ({ playing: true, lease: { channel: "test" } }) },
    useGame: { getState: () => ({ overlay: "none" }) },
    gameUiBlocked: () => false,
    followVehicleGang: () => {},
    getActiveChannel: () => ({ send: ({ payload }) => packets.push(payload) }),
  });
  return {
    api: exports,
    ignition,
    car,
    packets,
    tick: () => {
      now += 1001;
    },
  };
}

test("only the local seated car driver can toggle the cabin, including with the engine off", () => {
  const { api, car, ignition } = setup();
  const seat = car.occupants[0];
  const cabin = () => api.useVehicleInput.getState().cabinVehicleId;
  for (const model of ["motorcycle", "cung-eclipse", "bajaj", "viar"]) {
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
