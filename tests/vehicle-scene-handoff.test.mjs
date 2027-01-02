import * as panorama from "../src/game/touring/panorama.ts";
import { inMandalika, onCircuitLand } from "../src/game/mandalika/model.ts";
import { raise } from "../src/game/touring/raised.ts";
import { lifting, liftProgress } from "../src/game/vehicles/boarding.ts";
import * as pakis from "../src/game/touring/pakis.ts";
import * as pakisWorld from "../src/game/touring/pakis-world.ts";
import * as tour from "../src/game/touring/model.ts";
import * as land from "../src/game/touring/land.ts";
import { gravelContact, potholeContact } from "../src/game/touring/gravel.ts";
import * as bikeFeel from "../src/game/vehicles/bike-feel.ts";
import { bend, offset } from "../src/game/touring/curve.ts";
import * as bromo from "../src/game/bromo/model.ts";
import * as airtime from "../src/game/vehicles/airtime.ts";
import * as offroad from "../src/game/bromo/offroad.ts";
import { rockContact } from "../src/game/bromo/rock-contact.ts";
import { boundaryDepth, bromoWarning } from "../src/game/vehicles/boundary.ts";
import * as toll from "../src/game/bromo/toll.ts";
import * as track from "../src/game/bromo/track.ts";
import { rideSpeedLimit, vehiclePerformance } from "../src/game/vehicles/performance.ts";
import { supportFoot } from "../src/game/vehicles/motorcycle-fit.ts";
import { motorcycleVisual } from "../src/game/vehicles/visual.ts";
import { wetness } from "../src/game/time/atmosphere.ts";
import {
  createGearbox,
  rideEngineKind,
  stepGearbox,
} from "../src/game/audio/ride-engine-params.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import { Quaternion } from "three";
import rapier from "@dimforge/rapier3d-compat";
import { interactionGroups } from "@react-three/rapier";
import { buildSemanggi } from "../src/game/world/semanggi-mesh.ts";
import { create } from "zustand";
import { isPatrol } from "../src/game/traffic/city-routes.ts";
import * as roadside from "../src/game/world/roadside.ts";
import * as npcImpact from "../src/game/traffic/npc-impact.ts";
import * as bikeCrash from "../src/game/vehicles/bike-fall.ts";
import * as collision from "../src/game/vehicles/collision.ts";
import * as renderPose from "../src/game/mobility/render-pose.ts";
import { isFlightAnimation } from "../src/game/avatar/flight-clips.ts";
import { servicePose, useWorkshop, workshopObserver } from "../src/game/vehicles/workshop.ts";
import * as model from "../src/game/vehicles/model.ts";
import { VEHICLE_DEFINITIONS } from "../src/game/vehicles/definitions.ts";
import {
  BRIDGE_HALF_LENGTH,
  BRIDGE_HEIGHT,
  GATSU_Z,
  SEMANGGI_BRIDGE,
  SEMANGGI_FLYOVERS,
  SEMANGGI_RAMPS,
  SUDIRMAN_X,
  rampHeightAt,
} from "../src/game/world/semanggi.ts";

import * as plunge from "../src/game/vehicles/plunge.ts";
import * as airport from "../src/game/airport/model.ts";

const source = readFileSync(
  new URL("../src/game/vehicles/PlayerVehicles.tsx", import.meta.url),
  "utf8",
);
const compiled = ts.transpileModule(
  source
    .replace(/^import [\s\S]*?;$/gm, "")
    .replace("function ParkedVehicle", "export function ParkedVehicle"),
  {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
    },
  },
).outputText;

// Run the production frame callback with a stub scene or the real Rapier road colliders.
function setup(inside, world = { castShape: () => null, intersectionWithShape: () => null }) {
  const useGang = create(() => ({ inside }));
  const useHud = create(() => ({ sheet: null, parkingPhoto: false }));
  const useLoader = create(() => ({ loader: null }));
  let engineOn = true;
  let reduced = false;
  const useVehicleInput = create(() => ({
    throttle: 0,
    steer: 0,
    brake: false,
    boundaryWarning: false,
  }));
  const maps = Object.fromEntries(
    [
      "renderedVehicles",
      "renderedVehicleMotion",
      "vehicleAccess",
      "vehicleWalkClear",
      "vehicleExits",
      "vehicleJumps",
      "trafficVehicles",
      "npcKnocks",
      "shoves",
    ].map((name) => [name, new Map()]),
  );
  let current,
    crossing = null;
  const driverPoses = new Map();
  const remoteStates = new Map();
  const reactions = [];
  const rides = [];
  const playerPos = [0, 0, 0];
  const jsx = (type, props) => {
    if (type === "body")
      props.ref.current = {
        enabled: true,
        sensor: false,
        isEnabled() {
          return this.enabled;
        },
        collider() {
          return { setSensor: (sensor) => (this.sensor = sensor) };
        },
        setEnabled(enabled) {
          this.enabled = enabled;
        },
        setTranslation() {},
        setNextKinematicTranslation() {},
        setNextKinematicRotation() {},
      };
    if (type === "group") props.ref.current = { position: { set() {} }, rotation: { set() {} } };
    return { type, props };
  };
  const effects = [];
  const contacts = [];
  let held = false;
  let now = 1000;
  // Other tests only ask whether the bike falls. Their shared ids must not stay down.
  let slides = false;
  const exports = {};
  vm.runInNewContext(compiled, {
    exports,
    require: () => ({ jsx, jsxs: jsx, Fragment: "fragment" }),
    ...model,
    ...bromo,
    ...tour,
    ...pakis,
    ...pakisWorld,
    ...land,
    gravelContact,
    potholeContact,
    raise,
    lifting,
    liftProgress,
    ...bikeFeel,
    touchingSand: () => false,
    rideHazard: () => world.hazard?.(),
    ...panorama,
    ...offroad,
    ...airtime,
    rideLanding() {},
    startRollover: (v, side, turns) => effects.push({ rollover: turns, side }),
    ...plunge,
    ...airport,
    crypto,
    emitSurfaceSplash: () => effects.push("splash"),
    rockContact,
    bromoWarning,
    wetness,
    inMandalika,
    onCircuitLand,
    ...toll,
    ...track,
    Hardtop: "hardtop",
    createGearbox,
    rideEngineKind,
    stepGearbox,
    vehiclePerformance,
    rideSpeedLimit,
    useWorkshop,
    servicePose,
    ...collision,
    ...renderPose,
    remoteStates,
    isFlightAnimation,
    setRemoteSocialAnim: (id, anim) => reactions.push({ id, anim }),
    useDents: { getState: () => ({}) },
    ...bikeCrash,
    ...npcImpact,
    interactionGroups,
    queueSocialHit: (vx, vz, vy, source) => effects.push({ vx, vz, vy, source }),
    ...roadside,
    isPatrol,
    rideJolt: { level: 0 },
    playScrapeSfx: () => effects.push("scrape"),
    playNpcHitSfx: () => effects.push("pedestrian"),
    spawnImpactBurst: (...args) => effects.push(args[7] ? "sparks" : "debris"),
    spawnCrashParts: () => effects.push("glass"),
    publishImpact: (v, speed, at, dents, npc, fall, patrol, shove) =>
      effects.push({ speed, dents, npc, patrol, shove }),
    busted: () => held,
    witnessContact: (id, vehicle) => contacts.push([id, vehicle]),
    mobilityNow: () => now,
    ...maps,
    VEHICLE_DEFINITIONS,
    rampHeightAt,
    Quaternion,
    LOW_QUALITY: true,
    arrivalPosition: () => playerPos,
    useState: (initial) => {
      const state = (current.refs[current.index++] ??= { value: initial() });
      return [state.value, (value) => (state.value = value)];
    },
    useRef: (value) => (current.refs[current.index++] ??= { current: value }),
    useMemo: (fn) => fn(),
    useEffect: (fn) => {
      if (current.mounting) current.cleanups.push(fn());
    },
    useFrame: (fn) => {
      current.frame = fn;
    },
    useRapier: () => ({ world, rapier }),
    startBikeFall: (v, p, speed, exits, slide) => {
      effects.push({ ejected: true, speed, exits });
      if (slide === undefined || !slides) p.speed = 0;
      else
        bikeCrash.bikeFalls.set(v.id, {
          ...{ id: v.id, driver: "me", revision: v.revision, at: now, speed, exits, slide },
          origin: [p.x, p.y, p.z],
        });
    },
    endBikeSlide: (v, p, exits) => effects.push({ rested: { ...p }, exits }),
    rideCrash: () => {
      if (!world.expectCrash) assert.fail("unexpected vehicle crash");
      effects.push("crash");
    },
    RigidBody: "body",
    CuboidCollider: "collider",
    VehicleModel: "vehicle",
    vehicleEngineOn: () => engineOn,
    cancelVehicleBoost: () => useVehicleInput.setState({ boostVehicleId: null, boostUntil: 0 }),
    useGang,
    useLoader,
    useHud,
    useVehicleInput,
    connectionId: "me",
    performance: { now: () => 0 },
    document: { hidden: false },
    useGame: { getState: () => ({ playerPos, setToast: (msg) => effects.push(msg) }) },
    useMobility: { getState: () => ({ vehicleLeaving: false, vehicles: rides }) },
    ROADS: [],
    waterAt: () => null,
    boundaryDepth: (p, half, allowed) =>
      bromo.inBromo(p.x, p.z) || tour.tourRegion(p.x, p.z) ? boundaryDepth(p, half, allowed) : 0,
    approachingBoundary: () => false,
    isGangPosition: () => false,
    ojekTripTarget: () => null,
    useOjek: { getState: () => ({ picked: null }) },
    driveThroughGate: () => {
      const destination = crossing;
      crossing = null;
      if (destination) useGang.setState({ inside: destination.gang });
      return destination;
    },
    publishVehiclePose() {},
    remoteRideSample: (v) => driverPoses.get(v.id),
    hiddenAtWorkshop: (v) => workshopObserver(v, "me"),
    ownVehicle: () => model.vehicleFor(rides, "me"),
    remoteEngineRpm: () => undefined,
    remoteVehiclePose: (v) => driverPoses.get(v.id) ?? v.pose,
    rideVisual: () => ({ lift: 0, roll: 0 }),
    supportFoot,
    motorcycleVisual,
    reducedMotion: () => reduced,
  });
  return {
    ...maps,
    effects,
    contacts,
    setNow: (ms) => {
      slides = true;
      now = ms;
    },
    setHeld: (on) => {
      held = on;
    },
    remoteStates,
    reactions,
    driverPoses,
    playerPos,
    setEngine: (on) => {
      engineOn = on;
    },
    setReduced: (on) => {
      reduced = on;
    },
    useGang,
    useLoader,
    useHud,
    useVehicleInput,
    cross: (pose) => {
      crossing = pose;
    },
    mount(vehicle) {
      rides.push(vehicle);
      const instance = { refs: [], cleanups: [], index: 0, mounting: true };
      const render = () => {
        current = instance;
        instance.index = 0;
        const tree = exports.ParkedVehicle({
          vehicle,
          bromo: bromo.inBromo(vehicle.pose.x, vehicle.pose.z),
        });
        instance.mounting = false;
        return tree;
      };
      const tree = render();
      return {
        tree,
        render,
        frame: (dt = 1 / 60) => instance.frame({ clock: { elapsedTime: 1 } }, dt),
        unmount: () => instance.cleanups.forEach((cleanup) => cleanup?.()),
      };
    },
  };
}

const city = { x: -34.4, y: 0, z: 18, yaw: 0, speed: 0, gang: null };
const gang = { x: 6000, y: 0, z: 2997, yaw: 0, speed: 0, gang: 1 };

test("mobile loads remote bodies ahead of visibility and keeps the live pose while distant", () => {
  const s = setup(null);
  const v = driver({ ...city, x: 0, z: 240 }, "sport");
  v.occupants[0].connectionId = "peer";
  const scene = s.mount(v);
  const bodyLoaded = () => !!scene.render().props.children[1].props.children[0];
  assert.equal(bodyLoaded(), false);
  function move(z) {
    s.driverPoses.set(v.id, { ...v.pose, z });
    scene.frame();
    assert.equal(s.renderedVehicles.get(v.id).z, z);
    return bodyLoaded();
  }
  assert.equal(move(95), true);
  assert.equal(move(120), true);
  assert.equal(move(200), false);
  assert.equal(move(30), true);
  assert.equal(move(230), false);
  v.occupants.push({ seat: 1, connectionId: "me", status: "active" });
  assert.equal(bodyLoaded(), true, "passengers keep their own ride during scene transfers");
  scene.unmount();
});

test("a private workshop releases the street, including physics, traffic and door access", () => {
  for (const parked of [false, true]) {
    const s = setup(null);
    const v = driver({ ...city, x: -24, z: -20 }, "sport");
    v.personal = true;
    v.occupants[0].connectionId = "owner";
    if (parked) v.occupants = [];
    const scene = s.mount(v);
    const [body, visual] = scene.tree.props.children.map((c) => c.props.ref.current);
    function check(visible) {
      scene.frame();
      assert.equal(visual.visible, visible);
      assert.equal(body.enabled, visible);
      assert.equal(body.sensor, !visible, "vehicle sweeps exclude the service collider");
      assert.equal(s.trafficVehicles.has("ride-" + v.id), visible);
      for (const map of [
        s.renderedVehicles,
        s.renderedVehicleMotion,
        s.vehicleAccess,
        s.vehicleWalkClear,
        s.vehicleExits,
      ])
        assert.equal(map.has(v.id), visible);
    }
    check(true);
    v.workshopBy = "owner";
    check(false);
    check(false);
    v.mine = true;
    check(true);
    v.mine = false;
    check(false);
    delete v.workshopBy;
    check(true);
    scene.unmount();
  }
});

test("visitors reversing to the same workshop stop can separate without a crash", () => {
  const s = setup(null);
  const me = driver({ ...city, x: -24, z: -20 }, "sedan");
  s.mount(me).frame();
  const v = driver({ ...me.pose }, "sport");
  v.id = "other";
  v.personal = true;
  v.occupants[0].connectionId = v.workshopBy = "owner";
  const scene = s.mount(v);
  scene.frame();
  delete v.workshopBy;
  scene.frame();
  assert(!s.renderedVehicles.has(v.id));
  assert(!s.trafficVehicles.has("ride-" + v.id));
  s.renderedVehicles.set(me.id, { ...me.pose, z: -27 });
  scene.frame();
  assert(s.renderedVehicles.has(v.id));
  assert.equal(scene.tree.props.children[0].props.ref.current.sensor, false);
  s.renderedVehicles.set(me.id, me.pose);
  scene.frame();
  assert(s.renderedVehicles.has(v.id), "normal collisions resume after separating");
});

test("vehicle lights follow the seated driver, independently of passengers and ownership", () => {
  for (const kind of ["car", "cung-rx7", "city-car", "bromo-jeep", "motorcycle", "sport-bike"]) {
    const s = setup(null);
    const driver = { seat: 0, connectionId: kind === "car" ? "me" : "other", status: "active" };
    const passenger = { seat: 1, connectionId: "guest", status: "active" };
    const v = { id: kind, model: kind, pose: { ...city }, revision: 1, occupants: [] };
    const scene = s.mount(v);
    const lights = () => {
      const parts = scene.render().props.children[1].props.children;
      const model = kind === "bromo-jeep" ? "hardtop" : "vehicle";
      return parts.find((part) => part?.type === model).props.lightsEnabled;
    };
    assert.equal(lights(), false, "parked");
    v.occupants = [{ ...driver, transition: { phase: "entering" } }];
    assert.equal(lights(), false, "boarding");
    v.occupants = [driver, { ...passenger, transition: { phase: "exiting" } }];
    assert.equal(lights(), true, "passenger leaving");
    v.occupants = [passenger, { ...driver, transition: { phase: "exiting" } }];
    assert.equal(lights(), false, "driver leaving");
    v.occupants = [passenger];
    assert.equal(lights(), false, "passenger only");
    v.occupants = [{ ...driver, status: "pending" }];
    assert.equal(lights(), false, "reserved");
    v.occupants = [{ ...driver, transition: { phase: "seated" } }];
    assert.equal(lights(), true, "driver returns");
    scene.unmount();
  }
});

test("parking panorama holds the driver for a picture and releases on close", () => {
  for (const kind of ["sedan", "motorcycle"]) {
    const s = setup(null);
    const { spawn, yaw } = tour.restAreas.find((s) => s.id === "mas");
    const [x, y, z] = spawn;
    const v = { ...driver({ x, y: y - 0.83, z, yaw, speed: 0 }, kind), personal: true };
    const scene = s.mount(v);
    s.useHud.setState({ sheet: "camera", parkingPhoto: true });
    s.useVehicleInput.setState({ throttle: 1, steer: 0.6 });
    for (let i = 0; i < 25; i++) scene.frame();
    const pose = () => s.renderedVehicles.get(v.id);
    assert.equal(pose().speed, 0);
    assert.equal(pose().z, v.pose.z);
    s.useHud.setState({ sheet: null, parkingPhoto: false });
    for (let i = 0; i < 15; i++) scene.frame();
    assert.ok(pose().speed > 0);
    scene.unmount();
  }
});

test("parking at home holds the chassis during loading and releases it after rejection", () => {
  const s = setup(1);
  const v = driver({ x: 5987.2, y: 0, z: 3019.65, gang: 1, yaw: -Math.PI / 2, speed: 8 }, "sedan");
  const scene = s.mount(v);
  s.useVehicleInput.setState({ throttle: 1, boostVehicleId: v.id, boostUntil: 5000 });
  s.useLoader.setState({ loader: { art: "garasi" } });
  for (let i = 0; i < 50; i++) scene.frame();
  const pose = () => s.renderedVehicles.get(v.id);
  assert.equal(pose().x, v.pose.x);
  assert.equal(pose().z, v.pose.z);
  assert.equal(pose().speed, 0);
  assert.equal(s.useVehicleInput.getState().boostVehicleId, null);
  s.useLoader.setState({ loader: null });
  for (let i = 0; i < 20; i++) scene.frame();
  assert(pose().x < v.pose.x);
  scene.unmount();
});

test("the simulator rejects stale gas and NOS while off but still coasts and brakes", () => {
  const s = setup(null);
  const v = {
    id: "mine",
    model: "sedan",
    pose: city,
    revision: 1,
    occupants: [{ seat: 0, connectionId: "me", status: "active" }],
  };
  const scene = s.mount(v);
  s.setEngine(false);
  s.useVehicleInput.setState({ throttle: 1, boostVehicleId: v.id, boostUntil: 5000 });
  scene.frame();
  const speed = () => s.renderedVehicles.get(v.id).speed;
  assert.equal(speed(), 0);
  assert.equal(s.renderedVehicleMotion.get(v.id).gearbox, undefined);
  assert.equal(s.trafficVehicles.get("ride-mine").engineOn, false);
  assert.equal(s.useVehicleInput.getState().boostVehicleId, null);
  s.setEngine(true);
  for (let i = 0; i < 60; i++) scene.frame();
  const running = speed();
  assert(running > 1);
  assert.ok(s.renderedVehicleMotion.get(v.id).gearbox);
  assert.equal(s.trafficVehicles.get("ride-mine").engineOn, true);
  s.setEngine(false);
  scene.frame();
  assert(speed() > 0 && speed() < running);
  assert.equal(s.renderedVehicleMotion.get(v.id).gearbox, undefined);
  s.useVehicleInput.setState({ throttle: -1, brake: true });
  for (let i = 0; i < 90; i++) scene.frame();
  assert.equal(speed(), 0);
  scene.unmount();
});

test("remote two-wheelers settle on the left foot at rest and lift it on departure", () => {
  for (const kind of ["motorcycle", "scooter", "sport-bike", "cung-eclipse", "viar"]) {
    const s = setup(null);
    const v = driver({ ...city, speed: 0 }, kind);
    v.occupants[0].connectionId = "remote";
    const scene = s.mount(v);
    const motion = () => s.renderedVehicleMotion.get(v.id);
    for (let i = 0; i < 30; i++) scene.frame();
    if (kind === "viar") assert.equal(motion().footDown, undefined);
    else {
      assert.equal(motion().footDown, 1);
      assert(motion().roll < 0);
      s.driverPoses.set(v.id, { ...city, speed: 4 });
      for (let i = 0; i < 35; i++) scene.frame();
      assert.equal(motion().footDown, 0);
      assert(Math.abs(motion().roll) < 0.001);
    }
    scene.unmount();
  }
});

test("a remote Ducati and both riders lean into a bend and straighten on exit", () => {
  const s = setup(null);
  const v = driver({ ...city, speed: 38 }, "cung-eclipse");
  v.occupants = ["driver", "passenger"].map((connectionId, seat) => ({
    connectionId,
    seat,
    status: "active",
  }));
  const scene = s.mount(v);
  const motion = () => s.renderedVehicleMotion.get(v.id);
  for (let i = 0; i < 48; i++) {
    if (i % 6 === 0) s.driverPoses.set(v.id, { ...v.pose, yaw: -0.02 * i });
    scene.frame();
  }
  assert(motion().roll > 0.5);
  for (const seat of v.occupants) {
    const anchor = model.rideSeatPose(
      v,
      s.renderedVehicles.get(v.id),
      seat.connectionId,
      1000,
      motion(),
    );
    assert.equal(anchor.rz, motion().roll);
    assert.equal(anchor.rx, motion().pitch);
  }
  for (let i = 0; i < 120; i++) scene.frame();
  assert(Math.abs(motion().roll) < 0.01);
  scene.unmount();
});

test("an observer sees braking across pose packets and no skid after a jump", () => {
  const s = setup(null);
  const vehicle = {
    id: "other",
    model: "car",
    pose: { ...city, speed: 21 },
    revision: 1,
    occupants: [{ seat: 0, connectionId: "remote", status: "active" }],
  };
  const scene = s.mount(vehicle);
  const motion = () => s.renderedVehicleMotion.get(vehicle.id);
  scene.frame();
  s.driverPoses.set(vehicle.id, { ...city, speed: 19.2 });
  scene.frame();
  assert(motion().braking && motion().slip > 0);
  scene.frame();
  assert(motion().braking);
  for (let i = 0; i < 12; i++) scene.frame();
  assert.equal(motion().slip, 0);
  s.driverPoses.set(vehicle.id, { ...city, x: city.x + 35, speed: 17.4 });
  scene.frame();
  assert.equal(motion().braking, false);
});

for (const kind of ["motorcycle", "car"]) {
  test(`${kind}: passenger remounts at the driver's latest position in both directions`, () => {
    const s = setup(null);
    const vehicle = {
      id: "ride",
      model: kind,
      pose: city,
      revision: 1,
      occupants: [
        { seat: 0, connectionId: "driver", status: "active" },
        { seat: 1, connectionId: "me", status: "active" },
      ],
    };
    let scene = s.mount(vehicle);
    for (const target of [gang, city]) {
      scene.frame();
      const before = { ...s.renderedVehicles.get(vehicle.id) };
      s.driverPoses.set(vehicle.id, target);
      scene.frame();
      assert.deepEqual(
        { ...s.renderedVehicles.get(vehicle.id) },
        before,
        "passenger stays in loaded scenery while destination data is pending",
      );
      scene.unmount();
      s.useGang.setState({ inside: target.gang });
      scene = s.mount(vehicle);
      const [body, visual] = scene.tree.props.children;
      for (const node of [body, visual])
        assert.deepEqual(Array.from(node.props.position), [target.x, target.y, target.z]);
      scene.frame();
      assert.deepEqual({ ...s.renderedVehicles.get(vehicle.id) }, target);
      assert.equal(vehicle.occupants[1].status, "active");
      vehicle.pose = target; // Next transfer begins with the previous scene's server snapshot.
    }
    scene.unmount();
  });
}

for (const kind of ["motorcycle", "car"]) {
  for (const [from, to] of [
    [city, gang],
    [gang, city],
  ]) {
    for (const delay of [0, 4]) {
      test(`${kind}: ${from.gang === null ? "city to kampung" : "kampung to city"}, ${delay} old-scene frames`, () => {
        const s = setup(from.gang);
        const vehicle = {
          id: "ride",
          model: kind,
          pose: { ...from },
          revision: 1,
          occupants: [{ seat: 0, connectionId: "me", status: "active" }],
        };
        const oldScene = s.mount(vehicle);
        s.cross(to);
        oldScene.frame();
        oldScene.render(); // The global destination already changed; this instance still belongs to the old scene.
        for (let i = 0; i < delay; i++) oldScene.frame();
        assert.deepEqual(
          s.vehicleJumps.get(vehicle.id),
          to,
          "old scene must not consume the handoff",
        );
        oldScene.unmount();

        // The server heartbeat has not caught up yet; mount with the same stale snapshot.
        const nextScene = s.mount(vehicle);
        const [body, visual] = nextScene.tree.props.children;
        assert.deepEqual(
          Array.from(body.props.position),
          [to.x, to.y, to.z],
          "physics starts at the destination",
        );
        assert.deepEqual(
          Array.from(visual.props.position),
          [to.x, to.y, to.z],
          "visual starts at the destination",
        );
        nextScene.frame();
        assert.deepEqual({ ...s.renderedVehicles.get(vehicle.id) }, to);
        assert.equal(
          s.vehicleJumps.has(vehicle.id),
          false,
          "destination consumes the handoff once",
        );
        assert.deepEqual(vehicle.pose, from, "server snapshot is untouched");
        s.useVehicleInput.setState({ throttle: 1 });
        nextScene.frame();
        assert(s.renderedVehicles.get(vehicle.id).z > to.z, "vehicle can drive after arrival");
        nextScene.unmount();
      });
    }
  }
}

test("a jump without a scene still works inside kampung", () => {
  const s = setup(1);
  const vehicle = {
    id: "ride",
    model: "car",
    pose: gang,
    revision: 1,
    occupants: [{ seat: 0, connectionId: "me", status: "active" }],
  };
  const scene = s.mount(vehicle);
  s.vehicleJumps.set(vehicle.id, { x: 6010, y: 0, z: 3010, yaw: 0, speed: 0 });
  scene.frame();
  assert.equal(s.renderedVehicles.get(vehicle.id).x, 6010);
  assert.equal(s.renderedVehicles.get(vehicle.id).gang, 1);
  assert.equal(s.vehicleJumps.size, 0);
  scene.unmount();
});

function driver(pose, kind = "car") {
  return {
    id: "ride",
    model: kind,
    pose,
    revision: 1,
    occupants: [{ seat: 0, connectionId: "me", status: "active" }],
  };
}

for (const kind of ["car", "motorcycle"]) {
  test(`${kind}: driving off the city edge splashes once and returns to the road`, () => {
    const walls = [];
    const s = setup(null, {
      intersectionWithShape: () => null,
      castShape: (...args) => {
        const wall = { parent: () => ({ userData: { worldBounds: true } }) };
        walls.push(args.at(-1)(wall));
        return null;
      },
    });
    const v = driver({ x: 660, y: 0, z: 18, yaw: Math.PI / 2, speed: 20, gang: null }, kind);
    const scene = s.mount(v);
    s.useVehicleInput.setState({ throttle: 1 });
    const pose = () => s.renderedVehicles.get(v.id);
    let deepest = 0,
      frames = 0;
    do {
      scene.frame();
      deepest = Math.min(deepest, pose().y);
      assert(++frames < 900, "returns within 15 seconds");
    } while (!s.effects.some((e) => /kembali ke jalan/.test(e)));
    assert(walls.length && walls.every((stops) => !stops), "the walkers' wall lets vehicles pass");
    assert(deepest < -2.5 && deepest >= -4);
    assert.equal(s.effects.filter((e) => e === "splash").length, 3);
    assert.equal(s.effects.length, 4, "no crash or damage");
    assert(pose().x < 724 - 12 && pose().y === 0 && pose().speed === 0);
    assert.equal(s.useVehicleInput.getState().submerged, false);
    scene.unmount();
  });
}

for (const kind of ["family-mpv", "motorcycle"]) {
  test(`${kind}: leaves the touring road, climbs the verge and only stops at a real house`, () => {
    const s0 = tour.segments.find((s) => s.route === "main" && s.i === 150);
    const [x, y, z] = tour.pointAt(s0, 0, 0.5);
    const height = (u, w) => y - 0.3 + 0.3 * Math.max(0, (tour.nearest(u, w)?.distance ?? 48) - 9);
    const releases = [];
    for (const i of [-1, 0, 1])
      for (const j of [-1, 0, 1]) {
        const cx = Math.round(x / 96) + i,
          cz = Math.round(z / 96) + j;
        const points = [];
        for (let v = 0; v <= 24; v++)
          for (let u = 0; u <= 24; u++) {
            const a = cx * 96 - 48 + u * 4,
              b = cz * 96 - 48 + v * 4;
            points.push(a, height(a, b), b);
          }
        releases.push(land.registerLand(cx * 96, cz * 96, points));
      }
    let house = false;
    const s = setup(null, {
      expectCrash: true,
      intersectionWithShape: () => null,
      // The house stands ahead of the bumper. Riders may still land beside it.
      castShape: (from, _, direction, shape) =>
        house && !(shape instanceof rapier.Capsule)
          ? {
              time_of_impact: 0,
              normal1: { x: -direction.x, y: 0, z: -direction.z },
              witness1: from,
              collider: { parent: () => ({ userData: {} }) },
            }
          : null,
    });
    const yaw = Math.atan2(s0.dz, -s0.dx);
    const v = { ...driver({ x, y, z, yaw, speed: 9, gang: null }, kind), personal: true };
    const scene = s.mount(v);
    s.useVehicleInput.setState({ throttle: 1 });
    const pose = () => s.renderedVehicles.get(v.id);
    const away = () => tour.nearest(pose().x, pose().z)?.distance ?? 48;
    scene.frame();
    for (let i = 0; i < 60 * 12 && away() < 35; i++) {
      scene.frame();
      if (away() > 10)
        assert(Math.abs(pose().y - height(pose().x, pose().z)) < 0.7, "wheels stay on the ground");
    }
    assert(away() >= 35, `stopped ${away()} m from the road`);
    assert.equal(s.useVehicleInput.getState().boundaryWarning, false);
    const speed = pose().speed;
    assert(speed >= 7, `too slow for the crash: ${speed}`);
    assert(!s.effects.includes("crash"), "nothing invisible on the way");
    house = true;
    for (let i = 0; i < 3; i++) scene.frame();
    assert(pose().speed < 1, "a house is solid");
    assert.equal(
      s.effects.some((e) => e.ejected),
      kind === "motorcycle",
      "the rider falls",
    );
    scene.unmount();
    for (const release of releases) release();
  });
}

for (const direction of [-1, 1]) {
  test(`Semanggi: Gatot Subroto ${direction === 1 ? "east" : "west"} at 100 km/h`, () => {
    let uphill = false;
    let downhill = false;
    const s = setup(null, {
      intersectionWithShape: () => null,
      castShape: (...args) => {
        const filter = args.at(-1);
        const collider = (userData) => ({ parent: () => ({ userData }) });
        assert.equal(filter(collider({ rampDeck: true })), false);
        assert.equal(filter(collider({})), true, "rails and supports remain solid");
        if (args[2].y > 0.05) uphill = true;
        if (args[2].y < -0.05) downhill = true;
        return null;
      },
    });
    const v = driver(
      {
        x: SUDIRMAN_X - direction * (BRIDGE_HALF_LENGTH + 3),
        y: 0,
        z: GATSU_Z - direction * 4.8,
        yaw: (direction * Math.PI) / 2,
        speed: model.RIDE_TOP_SPEED,
      },
      "cung-imperial",
    );
    const scene = s.mount(v);
    s.useVehicleInput.setState({ throttle: 100 / vehiclePerformance(v.model).topKmh });
    let peak = 0;
    for (let i = 0; i < 220; i++) {
      scene.frame(0.05);
      const p = s.renderedVehicles.get(v.id);
      const motion = s.renderedVehicleMotion.get(v.id);
      assert.equal(p.y, rampHeightAt(p.x, p.z, p.y) ?? 0);
      peak = Math.max(peak, p.y);
      if (p.y > 1 && p.y < BRIDGE_HEIGHT - 1)
        assert.ok(motion.pitch * direction * (p.x - SUDIRMAN_X) > 0, "chassis follows grade");
      const seat = model.rideSeatPose(v, p, "me", Infinity, motion);
      assert.equal(seat.rx, motion.pitch);
      if (Math.abs(p.x - SUDIRMAN_X) < 1) {
        const door = s.vehicleAccess.get(v.id)(0);
        const exit = s.vehicleExits.get(v.id)();
        assert.equal(door[1], BRIDGE_HEIGHT + 0.93);
        assert.equal(exit[1], BRIDGE_HEIGHT + 0.93);
        assert.equal(s.vehicleWalkClear.get(v.id)([door[0], 0.93, door[2]], door), false);
      }
    }
    assert.ok(uphill && downhill);
    assert.equal(peak, BRIDGE_HEIGHT);
    assert.equal(s.renderedVehicles.get(v.id).y, 0);
    scene.unmount();
  });
}

test("Semanggi: southbound Sudirman stays at ground level below Gatot Subroto", () => {
  const s = setup(null);
  const v = driver(
    { x: SUDIRMAN_X + 4.8, y: 0, z: GATSU_Z - 150, yaw: 0, speed: 20 },
    "motorcycle",
  );
  const scene = s.mount(v);
  s.useVehicleInput.setState({ throttle: 1 });
  for (let i = 0; i < 260; i++) {
    scene.frame(0.05);
    assert.equal(s.renderedVehicles.get(v.id).y, 0);
    // The road is level: only the squat of the rear spring tips the bike.
    const { pitch, dive } = s.renderedVehicleMotion.get(v.id);
    assert.equal(pitch, dive ?? 0);
    assert.ok(Math.abs(pitch) < 0.06);
  }
  assert.ok(s.renderedVehicles.get(v.id).z > GATSU_Z + 150);
  scene.unmount();
});

test("Semanggi: a railing opening cannot drop a car through a merge", () => {
  const s = setup(null);
  const x = SUDIRMAN_X + 42;
  const z = GATSU_Z + 9.57;
  const y = rampHeightAt(x, z, BRIDGE_HEIGHT);
  const v = driver({ x, y, z, yaw: 0, speed: 2 });
  const scene = s.mount(v);
  scene.frame(0.05);
  assert.equal(s.renderedVehicles.get(v.id).z, z);
  assert.equal(s.renderedVehicles.get(v.id).y, y);
  scene.unmount();
});

test("Semanggi: ride through all ramps and both roads with real Rapier railings and piers", async (t) => {
  await rapier.init();
  const world = new rapier.World({ x: 0, y: -9.81, z: 0 });
  t.after(() => world.free());
  const { deck, rails, piers } = buildSemanggi();
  const body = world.createRigidBody(rapier.RigidBodyDesc.fixed().setUserData({ rampDeck: true }));
  world.createCollider(rapier.ColliderDesc.trimesh(deck.vertices, deck.indices), body);
  world.createCollider(rapier.ColliderDesc.trimesh(rails.vertices, rails.indices));
  for (const { x, z, h } of piers)
    world.createCollider(
      rapier.ColliderDesc.cuboid(0.875, h / 2, 0.875).setTranslation(x, h / 2, z),
    );
  world.step();

  const bends = [...SEMANGGI_RAMPS.filter((r) => r.kind !== "ring"), ...SEMANGGI_FLYOVERS];
  const routes = [...bends];
  const { points, heights } = SEMANGGI_BRIDGE;
  for (const lane of [-8, -4.8, -1.6, 1.6, 4.8, 8]) {
    const along = (x) => (x - SUDIRMAN_X) * Math.sign(lane);
    routes.push({
      points: points.map(([x, z]) => [SUDIRMAN_X + along(x), z - lane]),
      heights,
    });
    routes.push({
      points: points.map(([x]) => [SUDIRMAN_X + lane, GATSU_Z + along(x)]),
      heights: heights.map(() => 0),
    });
  }
  const s = setup(null, world);
  // Approach an intact rail slowly. This must stop before the fallback edge check could run.
  const rail = GATSU_Z + 9.6 - 0.34;
  const start = rail - VEHICLE_DEFINITIONS.car.collision.half[2] - 0.12;
  const parked = s.mount(driver({ x: SUDIRMAN_X, y: BRIDGE_HEIGHT, z: start, yaw: 0, speed: 2 }));
  parked.frame(0.05);
  assert.equal(s.renderedVehicles.get("ride").speed, 0);
  assert.equal(s.renderedVehicles.get("ride").z, start);
  parked.unmount();

  // Look farther ahead above 100 km/h so the simulated driver steers before the bend.
  for (const kind of ["motorcycle", "car", "truck", "cung-velocity"]) {
    const top = vehiclePerformance(kind).topKmh / 3.6;
    for (const route of routes) {
      const { points, heights } = route;
      // Test the full straight-line top speed on every lane. Slow down for tight ramps.
      const limit = bends.includes(route)
        ? Math.min(top, (kind === "cung-velocity" ? 115 : 100) / 3.6)
        : top;
      const speeds = new Set([15, Math.min(27, limit), limit]);
      if (kind === "cung-velocity" && !bends.includes(route))
        speeds.add(vehiclePerformance("cung-velocity").nosKmh / 3.6);
      for (const speed of speeds) {
        const lookAhead = speed > 100 / 3.6 ? 5 : 3;
        const [x, z] = points[0];
        const yaw = Math.atan2(points[1][0] - x, points[1][1] - z);
        const v = driver({ x, y: heights[0], z, yaw, speed }, kind);
        const scene = s.mount(v);
        s.useVehicleInput.setState({ boostVehicleId: speed > top ? v.id : null, boostUntil: 2200 });
        let index = 0;
        for (let frame = 0; frame < 850; frame++) {
          const p = s.renderedVehicles.get(v.id) ?? v.pose;
          const distance = ([tx, tz]) => Math.hypot(tx - p.x, tz - p.z);
          while (index < points.length - 1 && distance(points[index + 1]) < distance(points[index]))
            index++;
          assert.ok(
            // Over the crown of a ramp it may fly for a moment, but never sink.
            p.y - heights[index] > -0.2 && p.y - heights[index] < 3,
            `stays on grade ${JSON.stringify({ kind, speed, points: points[0], frame, index, p, y: heights[index] })}`,
          );
          if (index === points.length - 1) break;
          const [tx, tz] = points[Math.min(index + lookAhead, points.length - 1)];
          const turn = Math.atan2(tx - p.x, tz - p.z) - p.yaw;
          s.useVehicleInput.setState({
            // Full gas at full lock throws a motorcycle, so its rider rolls off in the bends.
            throttle:
              kind === "motorcycle" && Math.abs(Math.sin(turn)) > 0.06
                ? 0.3
                : Math.min(1, speed / top),
            steer: -Math.atan2(Math.sin(turn), Math.cos(turn)) / 0.12,
          });
          scene.frame(0.05);
        }
        assert.equal(
          index,
          points.length - 1,
          JSON.stringify({ kind, speed, pts: points[0], index, pos: s.renderedVehicles.get(v.id) }),
        );
        scene.unmount();
      }
    }
  }
});

test("a Spider at maximum NOS speed stops on the near side of a thin barrier at 20 fps", async (t) => {
  await rapier.init();
  const world = new rapier.World({ x: 0, y: 0, z: 0 });
  t.after(() => world.free());
  world.expectCrash = true;
  const wall = world.createRigidBody(rapier.RigidBodyDesc.fixed().setTranslation(0, 1, 0));
  world.createCollider(rapier.ColliderDesc.cuboid(10, 1, 0.05), wall);
  world.step();
  const s = setup(null, world);
  const model = "cung-velocity";
  const front = VEHICLE_DEFINITIONS[model].collision.half[2];
  const v = driver(
    {
      x: 0,
      y: 0,
      z: -front - 2.9,
      yaw: 0,
      speed: vehiclePerformance("cung-velocity").nosKmh / 3.6,
    },
    model,
  );
  const scene = s.mount(v);
  s.useVehicleInput.setState({ throttle: 1, boostVehicleId: v.id, boostUntil: 2200 });
  scene.frame(0.05);
  const p = s.renderedVehicles.get(v.id);
  assert.equal(s.effects[0], "crash");
  assert(p.z + front <= -0.05 && p.z > -front - 2.9);
  assert(p.speed <= 0 && p.speed >= -4);
  scene.unmount();
});

test("a gentle tap on a patrol car sends a pursuit contact even below dent speed", async (t) => {
  await rapier.init();
  const world = new rapier.World({ x: 0, y: 0, z: 0 });
  t.after(() => world.free());
  const car = world.createRigidBody(
    rapier.RigidBodyDesc.kinematicPositionBased().setTranslation(0, 1, 0),
  );
  world.createCollider(rapier.ColliderDesc.cuboid(1, 0.7, 2.25), car);
  world.step();
  for (const id of ["jakarta-scbd-1", "jakarta-scbd-0", "jakarta-senayan-0"]) {
    car.userData = { trafficId: id };
    const s = setup(null, world);
    const kind = id === "jakarta-senayan-0" ? "motorcycle" : "car";
    const z = -2.25 - VEHICLE_DEFINITIONS[kind].collision.half[2] - 0.1;
    const vehicle = s.mount(driver({ x: 0, y: 0, z, yaw: 0, speed: 1.4 }, kind));
    vehicle.frame(0.05);
    assert.equal(s.effects.length, id.endsWith("-0") ? 1 : 0);
    // The same contact is the evidence for the fine.
    assert.deepEqual(s.contacts, id.endsWith("-0") ? [[id, "ride"]] : []);
    if (s.effects.length) {
      assert.equal(s.effects[0].patrol, id);
      assert.equal(s.effects[0].dents.length, 0);
    }
    vehicle.unmount();
  }
});

test("a car held by the police ignores the pedals and a push from another player", () => {
  const s = setup();
  const v = driver({ x: 0, y: 0, z: 0, yaw: 0, speed: 0 });
  const scene = s.mount(v);
  const pose = () => s.renderedVehicles.get(v.id);
  s.setHeld(true);
  for (const throttle of [1, -1]) {
    s.useVehicleInput.setState({ throttle });
    s.shoves.set(v.id, { x: 6, z: 6 });
    for (let i = 0; i < 20; i++) scene.frame(0.05);
    assert.deepEqual([pose().x, pose().z, pose().speed], [0, 0, 0]);
  }
  s.setHeld(false);
  s.useVehicleInput.setState({ throttle: 1 });
  for (let i = 0; i < 20; i++) scene.frame(0.05);
  assert(pose().z > 0.5);
  scene.unmount();
});

test("light and moderate impacts do not scatter debris or crush the body", () => {
  for (const [kmh, stage] of [
    [16, null],
    [28, "lecet"],
    [65, "penyok"],
    [92, "remuk"],
  ]) {
    const s = setup(null, {
      expectCrash: true,
      castShape: () => ({
        collider: { parent: () => ({ userData: {} }) },
        time_of_impact: 0.01,
        normal1: { x: 0, z: -1 },
        witness1: { x: 0, z: 2.3 },
      }),
    });
    const scene = s.mount(driver({ x: 0, y: 0, z: 0, yaw: 0, speed: kmh / 3.6 }));
    scene.frame();
    assert.equal(s.effects.includes("debris"), stage === "remuk");
    const hit = s.effects.find((item) => item.dents);
    if (!stage) assert.equal(hit, undefined);
    else assert.equal(collision.damageStage(hit.dents[0].power), stage);
    scene.unmount();
  }
});

test("a sideswipe between drivers keeps both cars moving and pushes them apart through the film", async (t) => {
  await rapier.init();
  const world = new rapier.World({ x: 0, y: 0, z: 0 });
  t.after(() => world.free());
  const body = world.createRigidBody(
    rapier.RigidBodyDesc.kinematicPositionBased().setTranslation(0, 1, 0),
  );
  body.userData = { rideId: "peer" };
  const [w, h, d] = VEHICLE_DEFINITIONS.car.collision.half;
  world.createCollider(rapier.ColliderDesc.cuboid(w, h, d), body);
  world.step();
  for (const peerSpeed of [20, 11]) {
    const s = setup(null, world);
    const peerPose = { x: 0, y: 0, z: 0, yaw: 0, speed: peerSpeed };
    const peer = s.mount({
      ...driver(peerPose),
      id: "peer",
      occupants: [{ seat: 0, status: "active", connectionId: "other" }],
    });
    peer.frame();
    const yaw = 0.09;
    const x = -w * (1 + Math.cos(yaw)) - d * Math.sin(yaw) - 0.1;
    const scene = s.mount({ ...driver({ x, y: 0, z: -1, yaw, speed: 20 }), armor: true });
    scene.frame(0.05);
    const hit = s.effects.find((item) => item.shove);
    assert.equal(hit?.shove.id, "peer");
    assert.equal(hit.dents.length, 0);
    assert.ok(hit.shove.x > 0.5 && hit.shove.x < 3 && Math.abs(hit.shove.z) < 0.01);
    const p = s.renderedVehicles.get("ride");
    assert.ok(p.speed > 18 && p.z > -0.1 && p.x < x);
    scene.frame(0.05);
    assert.equal(s.effects.filter((item) => item.shove).length, 1);
    const receiver = setup(null);
    const second = receiver.mount(driver(peerPose));
    receiver.shoves.set("ride", hit.shove);
    for (let i = 0; i < 15; i++) second.frame();
    const moved = receiver.renderedVehicles.get("ride");
    assert.ok(moved.x > 0.1 && moved.z > 2);
    assert.equal(receiver.shoves.size, 0);
    second.unmount();
    scene.unmount();
    peer.unmount();
  }
});

test("an occupied car receives a bumper push even below the damage threshold", () => {
  for (const [speed, occupied] of [
    [2, true],
    [4, true],
    [16, true],
    [2, false],
  ]) {
    const s = setup(null, {
      expectCrash: true,
      castShape: () => ({
        collider: { parent: () => ({ userData: { rideId: "peer" } }) },
        time_of_impact: 0.01,
        normal1: { x: 0, z: -1 },
        witness1: { x: 0, z: 2.3 },
      }),
    });
    const peer = s.mount({
      ...driver({ x: 0, y: 0, z: 4.6, yaw: 0, speed: 0 }),
      id: "peer",
      occupants: occupied ? [{ seat: 0, status: "active", connectionId: "other" }] : [],
    });
    peer.frame();
    const scene = s.mount(driver({ x: 0, y: 0, z: 0, yaw: 0, speed }));
    scene.frame();
    const hit = s.effects.find((item) => item.shove);
    if (occupied) {
      assert.equal(hit?.shove.id, "peer");
      assert.ok(Math.abs(hit.shove.z - speed * 0.6) < 0.01);
      assert.equal(hit.dents.length, speed < collision.MIN_IMPACT ? 0 : 2);
      assert.ok(s.renderedVehicles.get("ride").speed < speed);
    } else assert.equal(hit, undefined);
    scene.unmount();
    peer.unmount();
  }
});

test("a glancing hit slides along a Rapier wall, a frontal one crumples both cars", async (t) => {
  await rapier.init();
  const world = new rapier.World({ x: 0, y: 0, z: 0 });
  t.after(() => world.free());
  const wall = world.createRigidBody(rapier.RigidBodyDesc.fixed().setTranslation(0, 1, 0));
  world.createCollider(rapier.ColliderDesc.cuboid(0.1, 1, 10), wall);
  world.step();
  const s = setup(null, world);
  const yaw = 0.16;
  const half = VEHICLE_DEFINITIONS.car.collision.half;
  const x = -0.1 - half[0] * Math.cos(yaw) - half[2] * Math.sin(yaw) - 0.12;
  const scene = s.mount(driver({ x, y: 0, z: 0, yaw, speed: 22 }));
  scene.frame(0.05);
  assert.deepEqual(s.effects.slice(0, 2), ["scrape", "sparks"]);
  assert.equal(collision.damageStage(s.effects[2].dents[0].power), "lecet");
  s.effects.length = 0;
  const p = s.renderedVehicles.get("ride");
  assert.ok(p.speed > 19 && p.z > 0.9 && p.x <= x);
  scene.unmount();
  const protectedCar = s.mount({
    ...driver({ x, y: 0, z: 0, yaw, speed: 22 }),
    armor: true,
  });
  protectedCar.frame(0.05);
  assert.deepEqual(s.effects, ["scrape", "sparks"], "film prevents only the mark");
  assert.ok(s.renderedVehicles.get("ride").speed > 19, "film does not alter the slide");
  protectedCar.unmount();
  s.effects.length = 0;
  world.expectCrash = true;
  wall.userData = { trafficId: "city-loop" };
  s.trafficVehicles.set("city-loop", {
    // Align the front bumper with the collider at x = -0.1.
    x: VEHICLE_DEFINITIONS["city-car"].collision.half[2] - 0.1,
    z: 0,
    dx: -1,
    dz: 0,
    speed: 5,
    visualKind: "city-car",
  });
  const frontal = s.mount(driver({ x: -half[2] - 0.5, y: 0, z: 0, yaw: Math.PI / 2, speed: 27 }));
  frontal.frame(0.05);
  assert.deepEqual(s.effects.slice(0, 2), ["crash", "debris"]);
  const result = s.effects.at(-1);
  assert.ok(Math.abs(result.speed - 32) < 0.0001);
  assert.deepEqual(
    Array.from(result.dents, (d) => d.id),
    ["ride-ride", "city-loop"],
  );
  assert.ok(result.dents.every((d) => d.z > 0.98 && d.power > 0.7));
  assert.ok(s.renderedVehicles.get("ride").speed < 0);
  frontal.unmount();
});

test("the driver sees the pedestrian clear the car before a network update, without damage or shielding walls", async (t) => {
  await rapier.init();
  const world = new rapier.World({ x: 0, y: 0, z: 0 });
  t.after(() => world.free());
  const front = VEHICLE_DEFINITIONS.car.collision.half[2];
  const peer = world.createRigidBody(
    rapier.RigidBodyDesc.kinematicPositionBased().setTranslation(0, 0.83, front + 0.6),
  );
  peer.userData = { playerConnection: "peer" };
  world.createCollider(rapier.ColliderDesc.capsule(0.42, 0.34), peer);
  world.step();
  const s = setup(null, world);
  renderPose.pruneRenderPoses([]);
  t.after(() => renderPose.pruneRenderPoses([]));
  const pose = { x: 0, y: 0.83, z: front + 0.6, ry: 0 };
  s.remoteStates.set("peer", pose);
  renderPose.remoteRenderPose("peer", pose, 0.95, 0.05);
  const scene = s.mount(driver({ x: 0, y: 0, z: 0, yaw: 0, speed: 30 }));
  scene.frame(0.05);
  assert.deepEqual(s.effects, []);
  assert.ok(s.renderedVehicles.get("ride").z > 1);
  assert.deepEqual(s.reactions, [{ id: "peer", anim: "Fall" }]);
  const first = renderPose.remoteRenderPose("peer", pose, 1, 0.05);
  assert.ok(first.x > 0 && first.z > pose.z && first.y > pose.y);
  const airborne = renderPose.remoteRenderPose("peer", pose, 1.2, 0.05);
  assert.ok(airborne.x > VEHICLE_DEFINITIONS.car.collision.half[0] + 0.38);
  assert.equal(pose.x, 0, "prediction never edits the network state");
  world.expectCrash = true;
  const wall = world.createRigidBody(rapier.RigidBodyDesc.fixed().setTranslation(0, 1, front + 2));
  world.createCollider(rapier.ColliderDesc.cuboid(4, 1, 0.05), wall);
  world.step();
  scene.frame(0.05);
  assert.equal(s.effects[0], "crash");
  assert.ok(s.effects.at(-1).dents[0].power > 0);
  assert.equal(s.reactions.length, 1, "no repeated hit while overlapping");
  const landed = { ...pose, x: 3, z: pose.z + 2 };
  for (let frame = 73; frame <= 120; frame++) {
    const current = renderPose.remoteRenderPose("peer", landed, frame / 60, 1 / 60);
    assert.ok(current.x > VEHICLE_DEFINITIONS.car.collision.half[0] + 0.38 && current.x < 3.2);
  }
  const end = renderPose.remoteRenderPose("peer", landed, 2, 1 / 60);
  assert.ok(Math.abs(end.x - landed.x) < 0.01 && Math.abs(end.z - landed.z) < 0.01);
  scene.unmount();
});

test("a bystander sees both flanks hit in a single step, without shielding their own capsule or hitting riders", async (t) => {
  await rapier.init();
  const world = new rapier.World({ x: 0, y: 0, z: 0 });
  const s = setup(null, world);
  renderPose.pruneRenderPoses([]);
  t.after(() => {
    renderPose.pruneRenderPoses([]);
    world.free();
  });
  const front = VEHICLE_DEFINITIONS.car.collision.half[2];
  const v = driver({ x: 0, y: 0, z: 0, yaw: Math.PI / 2, speed: 30 });
  v.occupants[0].connectionId = "driver";
  v.occupants.push({ seat: 1, connectionId: "rider", status: "active" });
  for (const [id, z] of [
    ["left", 0.8],
    ["right", -0.8],
    ["rider", 0],
    ["flying", 0],
    ["me", 0],
  ]) {
    const pose = { x: front + (id === "me" ? 1.5 : 0.3), y: 0.83, z, ry: 0 };
    const person = world.createRigidBody(
      rapier.RigidBodyDesc.kinematicPositionBased().setTranslation(pose.x, pose.y, pose.z),
    );
    person.userData = { playerConnection: id };
    world.createCollider(rapier.ColliderDesc.capsule(0.45, 0.38), person);
    if (id === "me") continue;
    s.remoteStates.set(id, { ...pose, anim: id === "flying" ? "FlightHover" : undefined });
    renderPose.remoteRenderPose(id, pose, 0.95, 0.05);
  }
  world.step();
  const scene = s.mount(v);
  s.driverPoses.set(v.id, { ...v.pose, x: 3 });
  scene.frame(0.05);
  assert.deepEqual(s.reactions.map((r) => r.id).sort(), ["left", "right"]);
  assert.equal(s.effects.length, 1);
  assert.ok(s.effects[0].source === "ride" && s.effects[0].vx > 0);
  for (const id of ["left", "right"]) {
    const target = s.remoteStates.get(id);
    const pose = renderPose.remoteRenderPose(id, target, 1.1, 0.05);
    assert.ok(pose.x > target.x && (pose.z - target.z) * target.z > 0);
    const warp = { ...target, x: 100 };
    assert.equal(renderPose.remoteRenderPose(id, warp, 1.2, 0.05).x, 100);
  }
  scene.unmount();
});

test("the pedestrian's client detects forward and reverse impacts, but not other levels or teleports", async (t) => {
  await rapier.init();
  const world = new rapier.World({ x: 0, y: 0, z: 0 });
  t.after(() => world.free());
  const player = world.createRigidBody(rapier.RigidBodyDesc.dynamic().setTranslation(0, 0.83, 0));
  player.userData = { playerConnection: "me" };
  world.createCollider(rapier.ColliderDesc.capsule(0.45, 0.38), player);
  world.step();
  const front = VEHICLE_DEFINITIONS.car.collision.half[2];
  for (const [speed, y, step, hits, z = -Math.sign(speed || step) * (front + 0.48), side = 0] of [
    [30, 0, 3, true],
    [-3, 0, -0.3, true],
    [30, 5, 3, false],
    [30, 0, 40, false],
    [0, 0, 3, false],
    [1.5, 0, 1, false],
    [12, 0, 1, true, -front - 0.25, -0.7],
    [12, 0, 0, false, -front - 0.25, -0.7],
    [-3, 0, -0.3, false, -front - 0.25],
  ]) {
    const s = setup(null, world);
    const v = driver({ x: -side, y, z, yaw: 0, speed });
    v.occupants[0].connectionId = "peer";
    const scene = s.mount(v);
    s.driverPoses.set(v.id, { ...v.pose, z: z + step });
    scene.frame(0.05);
    const hit = s.effects.find((e) => e.source === "ride");
    assert.equal(!!hit, hits, JSON.stringify({ speed, y, step }));
    if (hit) {
      assert.ok(hit.vz * speed > 0 && hit.vy > 0);
      assert.ok(side < 0 ? hit.vx < 0 : hit.vx > 0, "even a centre hit clears the path of the car");
      assert.ok(Math.hypot(hit.vx, hit.vz) <= 14);
    }
    scene.unmount();
  }
});

test("a pedestrian hit uses the pedestrian reaction and carries speed to the driver's camera", () => {
  const s = setup(null, {
    castShape: () => ({
      collider: { parent: () => ({ userData: { npcId: "crossing" } }) },
      normal1: { x: 0, z: -1 },
      witness1: { x: 0, z: 2.3 },
    }),
  });
  s.npcKnocks.set("crossing", () => true);
  const scene = s.mount(driver({ x: 0, y: 0, z: 0, yaw: 0, speed: 26 }));
  scene.frame();
  assert.equal(s.effects[0], "pedestrian");
  const hit = s.effects[1];
  assert.equal(hit.npc.id, "crossing");
  assert.equal(hit.dents[0].power, 0.05);
  assert.ok(hit.speed >= collision.HARD_IMPACT);
  assert.equal(hit.dents.length, 1);
  assert.equal(s.renderedVehicles.get("ride").speed, 13);
  assert.equal(hit.npc.vz, 26 * 0.8);
  scene.unmount();

  const fast = s.mount(
    driver(
      { ...city, yaw: 0.8, speed: vehiclePerformance("cung-velocity").nosKmh / 3.6 },
      "cung-velocity",
    ),
  );
  fast.frame();
  const { vx, vz } = s.effects.at(-1).npc;
  assert(Math.hypot(vx, vz) <= 30, "impact must pass the remote impulse check");
  assert(Math.abs(Math.atan2(vx, vz) - 0.8) < 0.001);
  fast.unmount();
});

test("motorcycles cross a sidewalk without impact and still detect solid obstacles", () => {
  for (const kind of ["motorcycle", "scooter", "sport-bike", "cung-eclipse", "car"]) {
    let swept = false;
    const s = setup(null, {
      castShape: (...args) => {
        swept = true;
        const filter = args.at(-1);
        const collider = (userData) => ({ parent: () => ({ userData }) });
        assert.equal(filter(collider({ sidewalk: true })), kind === "car");
        for (const obstacle of [
          {},
          { trafficId: "traffic" },
          { rideId: "other" },
          { npcId: "person" },
        ])
          assert.equal(filter(collider(obstacle)), true);
        return null;
      },
    });
    const scene = s.mount(driver({ x: 0, y: 0, z: 0, yaw: 0, speed: 16 }, kind));
    scene.frame(0.05);
    assert.ok(swept);
    assert.ok(s.renderedVehicles.get("ride").z > 0);
    assert.deepEqual(s.effects, []);
    scene.unmount();
  }
});

test("Rapier keeps the wall behind a low sidewalk in the Ducati sweep", async (t) => {
  await rapier.init();
  const world = new rapier.World({ x: 0, y: 0, z: 0 });
  t.after(() => world.free());
  world.expectCrash = true;
  const paving = world.createRigidBody(rapier.RigidBodyDesc.fixed().setTranslation(0, 0, 1));
  paving.userData = { sidewalk: true };
  world.createCollider(rapier.ColliderDesc.cuboid(4, 0.085, 1), paving);
  const wall = world.createRigidBody(rapier.RigidBodyDesc.fixed().setTranslation(0, 1, 1.1));
  world.createCollider(rapier.ColliderDesc.cuboid(4, 1, 0.05), wall);
  world.step();
  const s = setup(null, world);
  const v = driver({ x: 0, y: 0, z: -1.5, yaw: 0, speed: 17 }, "cung-eclipse");
  const scene = s.mount(v);
  scene.frame(0.05);
  assert.deepEqual(s.effects, []);
  assert.ok(s.renderedVehicles.get(v.id).z > -1);
  scene.frame(0.05);
  assert.equal(s.effects[0], "crash");
  scene.unmount();
});

test("a bike hitting a wall throws the driver and any pillion onto clear ground on this side", async (t) => {
  await rapier.init();
  const world = new rapier.World({ x: 0, y: 0, z: 0 });
  t.after(() => world.free());
  world.expectCrash = true;
  const wall = world.createRigidBody(rapier.RigidBodyDesc.fixed().setTranslation(0, 1, 0));
  world.createCollider(rapier.ColliderDesc.cuboid(10, 1, 0.1), wall);
  world.step();
  for (const [speed, seats] of [
    [4, 1],
    [15, 1],
    [15, 2],
  ]) {
    const s = setup(null, world);
    const v = driver({ x: 0, y: 0, z: -1.32, yaw: 0, speed }, "motorcycle");
    if (seats === 2) v.occupants.push({ seat: 1, connectionId: "passenger", status: "active" });
    const scene = s.mount(v);
    scene.frame(0.05);
    const fall = s.effects.find((e) => e.ejected);
    if (speed < bikeCrash.THROW_SPEED) assert.equal(fall, undefined);
    else {
      assert.equal(s.renderedVehicles.get(v.id).speed, 0);
      assert.equal(Object.keys(fall.exits).length, seats);
      for (const [x, y, z] of Object.values(fall.exits)) {
        assert.ok(Math.abs(x) > 1 && z < -0.45 && y === 0.83);
      }
    }
    scene.unmount();
  }
});

test("an empty crashed bike stays on its side until someone mounts it", (t) => {
  const s = setup(null);
  const v = driver({ ...city, speed: 0 }, "sport-bike");
  const scene = s.mount(v);
  t.after(() => {
    scene.unmount();
    bikeCrash.bikeFalls.delete(v.id);
  });
  let roll;
  scene.tree.props.children[1].props.ref.current.rotation.set = (x, y, z) => {
    roll = z;
  };
  bikeCrash.bikeFalls.set(v.id, {
    id: v.id,
    revision: v.revision,
    driver: "me",
    at: 0,
    speed: 15,
    exits: bikeCrash.bikeLandings(v.pose, false, () => 0.83, 15),
  });
  scene.frame();
  assert(roll > 1.3);
  v.occupants = [];
  v.revision += 2;
  scene.frame();
  assert(!bikeCrash.bikeFalls.has(v.id));
  assert(roll > 1.3);
  const seat = { seat: 0, connectionId: "me", status: "active" };
  v.occupants = [{ ...seat, transition: { phase: "entering", startedAt: 800, durationMs: 2000 } }];
  v.revision++;
  scene.frame();
  assert(roll > 0 && roll < 1.3);
  v.occupants = [seat];
  v.revision++;
  scene.frame();
  assert.equal(roll, 0);
});

test("the mounted driver's physics and gearbox follow the model and factory trim", () => {
  for (const [kind, stockColor, expectedShifts] of [
    ["cung-velocity", undefined, [2, 3, 4, 5, 6, 7]],
    ["city-car", undefined, []],
    ["sedan", undefined, [2, 3, 4, 5, 6]],
    ["truck", "#d6c471", [2, 3, 4, 5]],
    ["pickup", "#d9dee0", [2, 3, 4, 5]],
  ]) {
    const spec = vehiclePerformance(kind, stockColor);
    const s = setup(null);
    // Long enough for the fastest car to reach top speed before the southern shore.
    const v = { ...driver({ ...city, x: 500, z: -1550 }, kind), color: "#ff0000", stockColor };
    const scene = s.mount(v);
    s.useVehicleInput.setState({ throttle: 1 });
    const speed = () => s.renderedVehicles.get(v.id).speed * 3.6;
    const shifts = [];
    for (let i = 0; i < 300; i++) {
      scene.frame(0.05);
      const box = s.renderedVehicleMotion.get(v.id).gearbox;
      if (box.upshiftAge === 0) shifts.push(box.gear + 1);
    }
    assert(Math.abs(speed() - spec.topKmh) < 0.001, kind);
    assert.deepEqual(shifts, expectedShifts, kind);
    s.useVehicleInput.setState({ boostVehicleId: v.id, boostUntil: 2200 });
    for (let i = 0; i < 44; i++) scene.frame(0.05);
    assert(Math.abs(speed() - spec.nosKmh) < 0.001, kind);
    assert.equal(s.renderedVehicleMotion.get(v.id).nitro > 0, spec.sport, kind);
    if (!spec.sport) assert.equal(s.useVehicleInput.getState().boostVehicleId, null);
    s.useVehicleInput.setState({ brake: true });
    scene.frame(0.05);
    assert.equal(s.renderedVehicleMotion.get(v.id).nitro, 0, kind);
    scene.unmount();
  }
});

test("remote sport shifts follow rising packets without a burst on join or teleport", () => {
  const s = setup(null);
  const top = vehiclePerformance("sport").topKmh / 3.6;
  const initial = 43.2 / 3.6 - 3; // 3 m/s below the GT-R’s first upshift.
  const v = driver({ ...city, speed: initial }, "sport");
  v.occupants[0].connectionId = "remote";
  const scene = s.mount(v);
  const box = () => s.renderedVehicleMotion.get(v.id).gearbox;
  scene.frame();
  assert.equal(box().upshiftAge, Infinity);
  let shifts = 0;
  for (let i = 0; i < 42; i++) {
    s.driverPoses.set(v.id, { ...city, speed: initial + Math.floor(i / 6) });
    scene.frame();
    if (box().upshiftAge === 0) shifts++;
  }
  assert.equal(shifts, 1);
  s.driverPoses.set(v.id, { ...city, x: city.x + 55, speed: top });
  scene.frame();
  assert.equal(box().upshiftAge, Infinity);
  assert.equal(box().gear, 5);
  scene.unmount();
});

test("two packets of NOS travel are smoothed while a real teleport snaps", () => {
  const s = setup(null);
  const v = driver(
    { ...city, speed: vehiclePerformance("cung-velocity").nosKmh / 3.6 },
    "cung-velocity",
  );
  v.occupants[0].connectionId = "remote";
  const scene = s.mount(v);
  scene.frame();
  const travel = v.pose.speed * 0.2;
  s.driverPoses.set(v.id, { ...v.pose, z: city.z + travel });
  scene.frame();
  const { z } = s.renderedVehicles.get(v.id);
  assert(z > city.z && z < city.z + travel);
  // Let the remaining frames of the 10 Hz interval elapse before the next packet.
  for (let i = 1; i < 6; i++) scene.frame();
  let pose = { ...v.pose, z: city.z + travel };
  for (let i = 0; i < 2; i++) {
    pose = model.advanceRide(pose, { throttle: 0, brake: true, steer: 0 }, 0.05);
  }
  s.driverPoses.set(v.id, pose);
  scene.frame();
  assert(s.renderedVehicleMotion.get(v.id).braking, "remote brake lights at full NOS speed");
  s.driverPoses.set(v.id, { ...v.pose, z: city.z + 55 });
  scene.frame();
  assert.equal(s.renderedVehicles.get(v.id).z, city.z + 55);
  scene.unmount();
});

function bromoDrive(x, z, yaw, kind = "bromo-jeep", speed = 17) {
  bromo.setHeightData(
    readFileSync(new URL("../public/assets/bromo/height.bin", import.meta.url)).buffer,
  );
  const s = setup(null);
  const car = {
    id: "trail",
    model: kind,
    personal: kind === "cung-raptor" || kind === "sport-bike",
    pose: { x, z, y: bromo.elevation(x, z), yaw, speed },
    revision: 1,
    occupants: [{ seat: 0, connectionId: "me", status: "active" }],
  };
  const scene = s.mount(car);
  s.useVehicleInput.setState({ throttle: (speed * 3.6) / vehiclePerformance(kind).topKmh });
  return {
    s,
    car,
    frame(dt = 1 / 30) {
      scene.frame(dt);
      return { p: s.renderedVehicles.get(car.id), motion: s.renderedVehicleMotion.get(car.id) };
    },
  };
}

test("Bromo: Trail MX loses grip only in deep turns and recovers on a banked road", () => {
  for (const steer of [-1, 1]) {
    const { s, frame } = bromoDrive(-8236, 997.6, Math.PI, "sport-bike", 24);
    s.useVehicleInput.setState({ steer });
    assert.equal(frame().motion.slip, 0);
    for (let i = 0; i < 16; i++) frame();
    const { motion, p } = frame();
    assert(motion.roll * steer > 0.4);
    assert(motion.slip > 0.4);
    const next = frame().p;
    // Measure outward drift relative to the heading halfway through this frame.
    const mid = (p.yaw + next.yaw) / 2;
    const sideways = (next.x - p.x) * Math.cos(mid) - (next.z - p.z) * Math.sin(mid);
    assert(sideways * steer > 0.01);
    s.useVehicleInput.setState({ steer: 0 });
    for (let i = 0; i < 10; i++) frame();
    assert.equal(frame().motion.slip, 0);
  }
});

test("Bromo: a Jeep can clear an open shoulder, land and keep driving away from the road", () => {
  for (const fps of [20, 30, 60]) {
    const { s, car, frame } = bromoDrive(-5151.7, -6881.9, 1.4077);
    let height = 0,
      last;
    for (let i = 0; i < fps * 3; i++) {
      const { p } = frame(1 / fps);
      height = Math.max(height, p.y - bromo.elevation(p.x, p.z));
      last = p;
    }
    assert.ok(height > 1);
    assert.ok(last.x - car.pose.x > 38);
    assert.ok(last.speed > 8);
    assert.equal(last.y, bromo.elevation(last.x, last.z));
    assert.deepEqual(s.effects, []);
  }
});

test("Bromo: a hazardous landing returns a stopped vehicle to the verge, facing along the last road", () => {
  const { s, car, frame } = bromoDrive(-7671.9, -7031.3, -3.15409);
  let highest = 0,
    last;
  for (let i = 0; i < 200 && !s.effects.length; i++) {
    const { p } = frame();
    highest = Math.max(highest, p.y - bromo.elevation(p.x, p.z));
    last = p;
  }
  assert.ok(highest > 1);
  assert.equal(s.effects.length, 1);
  assert.match(s.effects[0], /tepi jalan/);
  assert.equal(last.speed, 0);
  assert.ok(bromo.nearRoad(last.x, last.z, 7) && !bromo.nearRoad(last.x, last.z, 4));
  assert.ok(Math.hypot(last.x - car.pose.x, last.z - car.pose.z) < 12);
  assert.ok(Math.abs(last.yaw) <= Math.PI);
  assert.ok(bromo.drivable(last.x, last.z, car));
  assert.equal(frame().p.speed, 0);
});

test("Bromo: each off-road model rolls across the marked boulder on its suspension without a crash", () => {
  const o = track.obstacles.find((o) => o.kind === "rocks" && o.z < -4500);
  for (const kind of ["bromo-jeep", "cung-raptor"]) {
    const side = 4.6 - VEHICLE_DEFINITIONS[kind].wheels[3][0];
    const { s, car, frame } = bromoDrive(
      o.x + side * Math.cos(o.yaw),
      o.z - side * Math.sin(o.yaw),
      o.yaw,
      kind,
      4,
    );
    let tilt = 0,
      clearance = 0,
      last;
    for (let i = 0; i < 65; i++) {
      const { p, motion } = frame();
      if (motion.wheelOffsets) {
        assert.equal(motion.wheelOffsets.length, 4);
        tilt = Math.max(tilt, Math.abs(motion.roll));
        clearance = Math.max(clearance, p.y - bromo.elevation(p.x, p.z));
      }
      last = p;
    }
    assert.ok(tilt > 0.05 && clearance > 0.1);
    assert.ok(Math.hypot(last.x - car.pose.x, last.z - car.pose.z) > 8);
    assert.deepEqual(s.effects, []);
  }
});

test("Bromo: passenger sees rock travel, the driver's airborne height, and the landing", () => {
  const { s, car, frame } = bromoDrive(
    -3847.81,
    -5186.89,
    track.obstacles.find((o) => o.kind === "rocks" && o.z < -4500).yaw,
  );
  car.occupants = [
    { seat: 0, connectionId: "driver", status: "active" },
    { seat: 1, connectionId: "me", status: "active" },
  ];
  s.playerPos.splice(0, 3, car.pose.x, car.pose.y, car.pose.z);
  const stone = rockContact(car.model, car.pose);
  s.driverPoses.set(car.id, { ...car.pose, y: stone.y });
  const ride = frame();
  assert.equal(ride.p.y, stone.y);
  assert.deepEqual(ride.motion.wheelOffsets, stone.wheelOffsets);
  const takeoff = { ...car.pose, x: -3830, z: -5140, y: bromo.elevation(-3830, -5140) };
  s.driverPoses.set(car.id, { ...takeoff, y: takeoff.y + 2 });
  assert.equal(frame().p.y, takeoff.y + 2);
  s.driverPoses.set(car.id, takeoff);
  for (let i = 0; i < 24; i++) frame();
  assert.equal(frame().p.y, takeoff.y);
  assert.deepEqual(s.effects, []);
});

test("Bromo: recovery ignores air time, clears a brief skid, and selects a free road segment", () => {
  const state = { unsafe: 0 };
  const pose = { x: -5400, z: -5400, y: 670, speed: 5, yaw: 0 };
  const air = { air: 1, vy: -3 };
  assert.equal(offroad.needsRecovery(state, pose, air, 1), false);
  air.air = 0;
  assert.equal(offroad.needsRecovery(state, pose, air, 0.3), false);
  assert.equal(offroad.needsRecovery(state, { ...pose, x: -4958, z: -6352 }, air, 0.2), false);
  assert.equal(state.unsafe, 0);
  assert.equal(offroad.needsRecovery(state, pose, air, 0.5), true);
  const jeep = { model: "bromo-jeep" };
  let occupied;
  const safe = offroad.recoverOnRoad(pose, jeep, (candidate) => {
    occupied ??= candidate;
    return Math.hypot(candidate.x - occupied.x, candidate.z - occupied.z) > 5;
  });
  assert.ok(safe && bromo.drivable(safe.x, safe.z, jeep));
  assert.notEqual(safe, occupied);
});

test("touring gravel moves the suspension and seats without changing the driving pose", () => {
  const road = bend("coast", 508, 0.5);
  const yaw = Math.atan2(-road.nz, road.nx);
  for (const kind of ["sport-bike", "family-mpv"]) {
    const bike = kind === "sport-bike";
    const [x, y, z] = offset(road, bike ? 5.8 : 5.05);
    const start = { x, y, z, yaw, speed: 10 };
    function drive(reduced) {
      const s = setup(null);
      s.setReduced(reduced);
      const v = driver({ ...start }, kind);
      v.personal = true;
      const scene = s.mount(v);
      const heights = [];
      for (let i = 0; i < 18; i++) {
        scene.frame();
        const p = s.renderedVehicles.get(v.id);
        const m = s.renderedVehicleMotion.get(v.id);
        assert.ok(m.gravel?.strength > 0);
        const seat = model.rideSeatPose(v, p, "me", Infinity, m);
        assert.equal(seat.rx, m.pitch);
        assert.equal(seat.rz, m.roll);
        if (reduced) {
          assert.equal(m.wheelOffsets, undefined);
          assert.equal(m.lift, 0);
        } else {
          assert.equal(m.wheelOffsets.length, bike ? 2 : 4);
          assert.ok(m.wheelOffsets.some((dy) => Math.abs(dy) > 0.0001));
          if (!bike) assert.ok(m.roll > 0);
          heights.push(m.lift);
        }
      }
      if (!reduced) assert.ok(Math.max(...heights) - Math.min(...heights) > 0.002);
      const end = s.renderedVehicles.get(v.id);
      scene.unmount();
      return end;
    }
    assert.deepEqual({ ...drive(false) }, { ...drive(true) });
  }
});

test("the same personal bike and car keep driving both ways across Cilandak and Pakis", () => {
  for (const model of ["sport-bike", "family-mpv"]) {
    for (const [x, z, yaw] of [
      [-158, 870, 0],
      [-158, 920, Math.PI],
      [7930, 7284, Math.PI / 2],
      [-9075, 2180, -Math.PI / 2],
    ]) {
      const world = new rapier.World({ x: 0, y: -9.81, z: 0 });
      const s = setup(null, world);
      pakisWorld.junction.ready = true;
      const level = (x, z) => tour.roadLevel(x, z);
      const car = {
        id: "tour",
        model,
        personal: true,
        pose: { x, z, y: level(x, z), yaw, speed: 14 },
        revision: 1,
        occupants: [{ seat: 0, connectionId: "me", status: "active" }],
      };
      const scene = s.mount(car);
      s.useVehicleInput.setState({ throttle: 0.78 });
      for (let i = 0; i < 90; i++) scene.frame(1 / 30);
      const p = s.renderedVehicles.get(car.id);
      if (x !== -158) assert.notEqual(Math.sign(p.x), Math.sign(x));
      assert.ok(
        Math.hypot(
          pakis.toTourX(p.x) - pakis.toTourX(x),
          p.z - z + (x === -158 ? 0 : x < 0 ? -5104 : 5104),
        ) > 30,
        `${model} stopped near ${x}, ${z}`,
      );
      assert.ok(p.speed > 10);
      assert.ok(Math.abs(p.y - (level(p.x, p.z) ?? 0)) < 0.25);
      scene.unmount();
      world.free();
      pakisWorld.junction.ready = false;
    }
  }
});

test("only the filming driver gets assisted input and brake or steer restores control", () => {
  for (const input of [{ brake: true }, { steer: -1 }]) {
    const s = setup(null);
    const road = tour.segments[370];
    const [x, y, z] = tour.pointAt(road, 2.4);
    const v = driver({ x, y, z, yaw: Math.atan2(road.dx, road.dz), speed: 0 }, "sport-bike");
    v.personal = true;
    const scene = s.mount(v);
    scene.frame();
    assert.equal(s.renderedVehicles.get(v.id).speed, 0);
    assert.equal(panorama.startShot(v.id, v.pose), undefined);
    scene.frame();
    assert.ok(s.renderedVehicles.get(v.id).speed > 0);
    s.useVehicleInput.setState(input);
    scene.frame();
    assert.equal(panorama.usePanorama.getState().shot, null);
    scene.unmount();
  }
});

test("a bike against a guardrail on sloping ground can be boarded from its free side", async (t) => {
  await rapier.init();
  const world = new rapier.World({ x: 0, y: -9.81, z: 0 });
  t.after(() => world.free());
  const add = (desc, userData) =>
    world.createCollider(
      desc,
      world.createRigidBody(rapier.RigidBodyDesc.fixed().setUserData(userData)),
    );
  // The shoulder rises above the road height used for the boarding point.
  add(rapier.ColliderDesc.cuboid(6, 0.3, 6).setTranslation(0, 0.1, 0), { rampDeck: true });
  add(rapier.ColliderDesc.cuboid(0.1, 0.6, 6).setTranslation(0.85, 0.6, 0));
  world.step();
  const s = setup(null, world);
  const pose = { x: 0, y: 0, z: 0, yaw: 0, speed: 0 };
  const v = { ...driver(pose, "cung-eclipse"), occupants: [] };
  const scene = s.mount(v);
  scene.frame(0.05);
  const access = s.vehicleAccess.get(v.id);
  assert.equal(access(0), null, "the rail covers the usual side");
  const free = access(0, -1);
  assert(free[0] < -0.5);
  assert.equal(s.vehicleWalkClear.get(v.id)([-1.6, 0.93, free[2]], free), true);
  scene.unmount();
});

test("a motorcycle falls when its tyres stay overloaded, sooner in the rain", (t) => {
  t.after(() => (wetness.value = 0));
  const ride = (wet, steer, seconds, speed = 14, input = { throttle: 0.5 }) => {
    wetness.value = wet;
    const s = setup(null);
    const v = driver({ ...city, speed }, "motorcycle");
    const scene = s.mount(v);
    s.useVehicleInput.setState({ ...input, steer });
    let fell = false;
    for (let i = 0; i < seconds * 30 && !fell; i++) {
      scene.frame(1 / 30);
      fell = s.effects.some((e) => e.ejected && e.exits[0]);
    }
    scene.unmount();
    return fell;
  };
  assert.equal(ride(1, 1, 0.4), false, "a short slide can be saved");
  assert.equal(ride(1, 1, 2), true);
  assert.equal(ride(0, 1, 2), false, "the same corner holds on a dry road");
  assert.equal(ride(0, 1, 2, 24, { throttle: 1 }), true, "too fast on full gas, dry");
  assert.equal(ride(0, 1, 2, 24, { throttle: 0, brake: true }), true, "hard braking at full lean");
  assert.equal(ride(0, 0, 2, 24, { throttle: 0, brake: true }), false, "upright braking");
  assert.equal(ride(0, 0.5, 2, 24, { throttle: 1 }), false, "a normal bend at speed");
  assert.equal(ride(1, 0.3, 2), false, "gentle riding stays up in the rain");
});

test("a pothole throws a fast rider, and only jolts a slow bike or a car", () => {
  const cross = (kind, speed) => {
    let hazard = "lubang";
    const world = {
      castShape: () => null,
      intersectionWithShape: () => null,
      hazard: () => [hazard, (hazard = undefined)][0],
    };
    const s = setup(null, world);
    const v = driver({ ...city, speed }, kind);
    const scene = s.mount(v);
    scene.frame();
    const fell = s.effects.some((e) => e.ejected);
    const left = s.renderedVehicles.get(v.id).speed;
    scene.unmount();
    return fell ? "fell" : left < speed * 0.9 ? "slowed" : "nothing";
  };
  assert.equal(cross("motorcycle", 20), "fell");
  assert.equal(cross("motorcycle", 8), "slowed");
  assert.equal(cross("sedan", 20), "slowed");
});

test("a driver who stopped for a picture stays put until the camera closes", () => {
  const s = setup(null);
  const v = driver({ ...city, speed: 0 }, "motorcycle");
  const scene = s.mount(v);
  s.useHud.setState({ sheet: "camera" });
  s.useVehicleInput.setState({ throttle: 1 });
  for (let i = 0; i < 25; i++) scene.frame();
  assert.equal(s.renderedVehicles.get(v.id).speed, 0);
  s.useHud.setState({ sheet: null });
  for (let i = 0; i < 15; i++) scene.frame();
  assert.ok(s.renderedVehicles.get(v.id).speed > 0);
  scene.unmount();
});

test("a low-side slides to rest with its rider instead of stopping in one frame", (t) => {
  const s = setup(null);
  const v = driver({ ...city, speed: 20 }, "motorcycle");
  const scene = s.mount(v);
  t.after(() => {
    scene.unmount();
    bikeCrash.bikeFalls.delete(v.id);
  });
  s.useVehicleInput.setState({ throttle: 1, steer: 1 });
  const dt = 1 / 60;
  let now = 1000,
    bike,
    rider;
  for (let i = 0; i < 400 && !s.effects.some((e) => e.rested); i++) {
    s.setNow((now += dt * 1000));
    scene.frame(dt);
    const p = { ...s.renderedVehicles.get(v.id) };
    const seat = model.rideSeatPose(v, p, "me", now);
    if (bike && bikeCrash.bikeFalls.has(v.id)) {
      const step = Math.hypot(p.x - bike.x, p.z - bike.z) / dt;
      assert.ok(Math.abs(step - bike.step) < 1.5, `bike ${bike.step} to ${step}`);
      const moved = Math.hypot(seat.x - rider.x, seat.z - rider.z) / dt;
      assert.ok(Math.abs(moved - rider.moved) < 7, `rider ${rider.moved} to ${moved}`);
      p.step = step;
      seat.moved = moved;
    } else {
      p.step = bike ? Math.hypot(p.x - bike.x, p.z - bike.z) / dt : 20;
      seat.moved = rider ? Math.hypot(seat.x - rider.x, seat.z - rider.z) / dt : 20;
    }
    bike = p;
    rider = seat;
  }
  const fall = bikeCrash.bikeFalls.get(v.id);
  const { rested, exits } = s.effects.find((e) => e.rested);
  const slid = Math.hypot(rested.x - fall.origin[0], rested.z - fall.origin[2]);
  assert.ok(slid > 8, `slid ${slid} m`);
  // The server only accepts exits within 4 m of the resting bike.
  assert.ok(Math.hypot(exits[0][0] - rested.x, exits[0][2] - rested.z) <= 4);
  assert.ok(Math.hypot(rider.x - rested.x, rider.z - rested.z) <= 4);
  assert.equal(model.rideAnimation(v, "me", now), "Fall");
});

test("a seated passenger follows a Pakis driver across both seams on the same mount", () => {
  const world = new rapier.World({ x: 0, y: -9.81, z: 0 });
  const s = setup(null, world);
  const pose = (x, speed) => {
    const z = x < 0 ? 2180 : 7284;
    return { x, y: tour.roadLevel(x, z), z, yaw: Math.PI / 2, speed, gang: null };
  };
  const v = {
    id: "pakis-guest",
    model: "family-mpv",
    personal: true,
    revision: 1,
    pose: pose(7949, 14),
    occupants: [
      { seat: 0, connectionId: "driver", status: "active" },
      { seat: 1, connectionId: "me", status: "active" },
    ],
  };
  const scene = s.mount(v);
  const shifts = [];
  const off = pakisWorld.onPakisShift((delta) => shifts.push(delta.x));
  try {
    pakisWorld.junction.ready = true;
    for (const [x, speed] of [
      [-8994, 14],
      [-8994, 0],
      [-9094, -4],
      [7849, -4],
      [7849, 0],
    ]) {
      s.driverPoses.set(v.id, pose(x, speed));
      for (let i = 0; i < 30; i++) scene.frame(1 / 30);
      const p = s.renderedVehicles.get(v.id);
      assert.ok(Math.abs(p.x - x) < 0.01);
      assert.equal(p.z, x < 0 ? 2180 : 7284);
    }
    assert.deepEqual(shifts, [-16945, 16945]);
  } finally {
    off();
    scene.unmount();
    world.free();
    pakisWorld.junction.ready = false;
  }
});

test("two personal vehicles and a passenger stay together from Cilandak to Bromo and back on either branch", () => {
  for (const branch of ["high", "coast"]) {
    const world = new rapier.World({ x: 0, y: -9.81, z: 0 });
    const s = setup(null, world);
    const road = [
      ...tour.paths.main,
      ...tour.paths[branch].slice(1),
      ...tour.paths.town.slice(1),
      ...tour.paths.pakis.slice(1),
    ];
    const car = (id, guest) => ({
      id,
      model: "family-mpv",
      personal: true,
      revision: 1,
      pose: { x: -158, y: 0, z: 850, yaw: 0, speed: 12, gang: null },
      occupants: [
        { seat: 0, connectionId: id, status: "active" },
        { seat: 1, connectionId: guest, status: "active" },
      ],
    });
    const leader = car("one", "me"),
      other = car("two", "guest");
    const seat = s.mount(leader),
      convoy = s.mount(other);
    const shifts = [];
    const off = pakisWorld.onPakisShift((delta) => shifts.push(delta.x));
    const pose = ([x, y, z], east) => {
      const p = { x, y, z, yaw: east ? Math.PI / 2 : -Math.PI / 2, speed: 12, gang: null };
      if (pakis.onPakis(p) && x >= (east ? 7950 : 7850)) pakis.translate(p, pakis.intoBromo);
      return p;
    };
    pakisWorld.junction.ready = true;
    try {
      for (const east of [true, false]) {
        const line = east ? road : road.slice().reverse();
        for (let i = 0; i < line.length; i += 3) {
          const a = pose(line[i], east),
            b = pose(line[Math.max(i - 3, 0)], east);
          s.driverPoses.set(leader.id, a);
          s.driverPoses.set(other.id, b);
          seat.frame();
          const p = s.renderedVehicles.get(leader.id);
          s.playerPos.splice(0, 3, p.x, p.y, p.z);
          convoy.frame();
          const q = s.renderedVehicles.get(other.id);
          assert.ok(Math.hypot(p.x - a.x, p.z - a.z) < 8);
          assert.ok(Math.hypot(p.x - q.x, p.z - q.z) < 50);
          assert.equal(s.useLoader.getState().loader, null);
        }
        assert.equal(bromo.inBromo(s.playerPos[0], s.playerPos[2]), east);
      }
      assert.deepEqual(shifts, [-16945, 16945]);
    } finally {
      off();
      seat.unmount();
      convoy.unmount();
      world.free();
      pakisWorld.junction.ready = false;
    }
  }
});

test("scenery loads in steps only when driving on from a prepared Pakis junction", () => {
  const { junction, leavingPakis } = pakisWorld;
  const ready = junction.ready;
  try {
    junction.ready = true;
    assert.equal(leavingPakis([-8600, 850, 1812]), true);
    assert.equal(leavingPakis([-8500, 850, -1800]), false);
    assert.equal(leavingPakis([7950, 850, 7284]), false);
    junction.ready = false;
    assert.equal(leavingPakis([-8600, 850, 1812]), false);
  } finally {
    junction.ready = ready;
  }
});

test("a rider who is hit by another vehicle falls, a light touch or a car does not", () => {
  for (const [kind, force, falls] of [
    ["motorcycle", 9, true],
    ["motorcycle", 2, false],
    ["sedan", 9, false],
  ])
    for (const speed of [0, 12]) {
      const s = setup(null);
      const v = driver({ x: 0, y: 0, z: 0, yaw: 0, speed }, kind);
      const scene = s.mount(v);
      s.shoves.set(v.id, { x: 0, z: force, from: { x: 1, z: -4 } });
      for (let i = 0; i < 10; i++) scene.frame();
      assert.equal(s.effects.filter((e) => e.ejected).length, Number(falls), `${kind} ${force}`);
      const { yaw } = s.renderedVehicles.get(v.id);
      assert.equal(Math.abs(yaw) > 0.05, kind === "sedan");
      scene.unmount();
    }
});
