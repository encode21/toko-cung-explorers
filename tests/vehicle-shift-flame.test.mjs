import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import {
  BufferAttribute,
  BufferGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
} from "three";
import ts from "typescript";
import { revGtrAtRest } from "../src/game/audio/gtr-engine.ts";
import { spider as spiderEngine, supra, nsx, rx7, gsx } from "../src/game/audio/turbo-engine.ts";
import {
  createGearbox,
  rideEngineKind,
  stepGearbox,
  stepStationaryRev,
} from "../src/game/audio/ride-engine-params.ts";
import { plantWheels, stepSuspension, suspension } from "../src/game/vehicles/bike-feel.ts";
import { VEHICLE_DEFINITIONS, visualDefinition } from "../src/game/vehicles/definitions.ts";
import { EXHAUST_TIPS, exhaustTipsFor } from "../src/game/vehicles/exhaust-tips.ts";
import { hasMotorcycleBody } from "../src/game/vehicles/motorcycles.ts";
import { rideSpeedLimit, vehiclePerformance } from "../src/game/vehicles/performance.ts";

// Execute the production components without WebGL. A gearbox-only test cannot
// catch losing the effect when the body or the garage model is replaced.
const jsx = (type, props) => ({ type, props });
const noop = () => {};
let frame;
let reduced = false;
const renderedVehicleMotion = new Map();
function component(file, bindings) {
  const source = readFileSync(new URL("../src/game/" + file + ".tsx", import.meta.url), "utf8");
  const compiled = ts.transpileModule(source.replace(/^import [\s\S]*?;$/gm, ""), {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
    },
  }).outputText;
  const exports = {};
  vm.runInNewContext(compiled, {
    exports,
    require: () => ({ jsx, jsxs: jsx }),
    useMemo: (fn) => fn(),
    useLayoutEffect: (fn) => fn(),
    useRef: (current) => ({ current }),
    useThree: () => () => ({}),
    useFrame: (fn) => {
      frame = fn;
    },
    ...bindings,
  });
  return exports;
}
const { ShiftFlame } = component("vehicles/ShiftFlame", {
  BufferAttribute,
  BufferGeometry,
  renderedVehicleMotion,
  reducedMotion: () => reduced,
});
const rubicon = new Group();
const wheel = new Group();
const part = (name) =>
  new Mesh(new BufferGeometry(), new MeshStandardMaterial({ name, metalness: 1 }));
rubicon.add(part("paint"), part("trim"), part("headlamp"));
wheel.add(part("rim"), part("tyre"));
const jeepAssets = {
  MOBILE_TABLET: false,
  Mesh,
  useGLTF: (url) => ({ scene: url.endsWith("-wheel.glb") ? wheel : rubicon }),
  rental: (paint) => ({ paint, top: "open" }),
};
const { Hardtop } = component("bromo/Hardtop", {
  ...jeepAssets,
  RoadBeams: noop,
  VehicleLights: noop,
  VEHICLE_DEFINITIONS,
  EXHAUST_TIPS,
  ShiftFlame,
});
const { VehicleModel } = component("traffic/VehicleModel", {
  plantWheels,
  stepSuspension,
  suspension,
  ShiftFlame,
  exhaustTipsFor,
  hasMotorcycleBody,
  visualDefinition,
  rideSpeedLimit,
  Quaternion,
  Vector3,
  useCallback: (fn) => fn,
  useEffect: noop,
  useLayoutEffect: noop,
  useId: noop,
  usePendingCar: () => false,
  useWheelSetupState: (_, tuning) => ({ setup: tuning, status: "ready" }),
  useArrivalAsset: noop,
  useDents: noop,
  useState: (initial) => [initial, noop],
  carBlueprint: noop,
  isGlbCar: () => true,
  vehicleParts: () => [],
  LOW_QUALITY: true,
  MOBILE_TABLET: false,
  useWorkshop: (select) => select({ service: null }),
  RoadBeams: noop,
  OptionalAsset: noop,
  VehicleLights: noop,
});

test("the R34 switches its flame emitters with the installed bumper only", () => {
  for (const bodyKit of [0, 15, 16, 31, 0]) {
    const vehicle = { id: "gtr", tuning: { bodyKit } };
    const shell = VehicleModel({ kind: "sport", vehicle }).props.children.find(
      (child) => child.type === "group",
    );
    const flame = shell.props.children.find((child) => child?.type === ShiftFlame);
    assert.equal(flame.props.tips.length, bodyKit & 16 ? 1 : 2);
    assert.equal(flame.props.tips, exhaustTipsFor("sport", bodyKit));
  }
  assert.equal(exhaustTipsFor("cung-supra", 16), EXHAUST_TIPS["cung-supra"]);
});

test("RX-7 switches between Spirit R twin tips and the Fortune single outlet", () => {
  for (const bodyKit of [0, 1, 0]) {
    const vehicle = { id: "rx7", tuning: { bodyKit } };
    const shell = VehicleModel({ kind: "cung-rx7", vehicle }).props.children.find(
      (child) => child.type === "group",
    );
    const flame = shell.props.children.find((child) => child?.type === ShiftFlame);
    assert.equal(flame.props.tips, exhaustTipsFor("cung-rx7", bodyKit));
    assert.equal(flame.props.tips.length, bodyKit ? 1 : 2);
  }
});

test("rental paint tints a private copy and leaves the cached model alone", () => {
  const jeep = Hardtop({ id: "dusk", color: "#e5ab27" });
  const body = jeep.props.children[0];
  const [paint, trim, lamp] = body.type(body.props).props.children[0].props.object.children;
  assert.equal(paint.material.color.getHexString(), "e5ab27");
  assert.equal(rubicon.children[0].material.color.getHexString(), "ffffff");
  assert.equal(trim.material, rubicon.children[1].material);
  assert.equal(lamp.material, rubicon.children[2].material);
  const wheels = jeep.props.children.find((child) => child?.type === "group");
  const tires = wheels.props.children.map(
    (hub) => hub.props.children.props.children.props.object.children[1].material,
  );
  assert.equal(tires.length, 4);
  assert.deepEqual(new Set(tires), new Set([wheel.children[1].material]));
});

test("the rental jeep turns its front wheels the way it steers", () => {
  const { Hardtop: Jeep } = component("bromo/Hardtop", {
    ...jeepAssets,
    RoadBeams: noop,
    VehicleLights: noop,
    VEHICLE_DEFINITIONS,
    EXHAUST_TIPS,
    ShiftFlame,
    renderedVehicles: new Map([["jeep", { speed: 5 }]]),
    renderedVehicleMotion: new Map([["jeep", { steer: 0.4 }]]),
  });
  const jeep = Jeep({ id: "jeep" });
  const wheels = jeep.props.children.find((child) => child?.type === "group");
  const tire = (z) => ({
    position: { z },
    rotation: { y: 0 },
    children: [{ rotation: { x: 0 } }],
  });
  const [front, rear] = [tire(1.9), tire(-1.4)];
  wheels.props.ref.current = { children: [front, rear] };
  frame({}, 0.1);
  // Steering right lowers yaw, so the wheels must turn the same way as the body.
  assert.equal(front.rotation.y, -0.4);
  assert.equal(rear.rotation.y, 0);
  assert(front.children[0].rotation.x > 0);
});

test("each combustion vehicle mounts its own outlets on the moving body and fires on a real upshift", () => {
  for (const kind of [...Object.keys(EXHAUST_TIPS), "city-car", "cung-taycan"]) {
    const id = "ride-" + kind;
    const body =
      kind === "bromo-jeep"
        ? Hardtop({ id })
        : VehicleModel({ kind, vehicle: { id } }).props.children.find(
            (child) => child.type === "group",
          );
    const flame = body.props.children.find((child) => child?.type === ShiftFlame);
    const spec = vehiclePerformance(kind);
    if (spec.electric) {
      assert.equal(flame, undefined);
      continue;
    }
    assert.equal(flame?.props.id, id, kind);
    assert.equal(flame.props.tips, EXHAUST_TIPS[kind]);
    const { props } = ShiftFlame(flame.props);
    const points = { visible: props.visible, material: props.children.props };
    props.ref.current = points;
    const gearbox = createGearbox(rideEngineKind(kind), 0, spec.topKmh, kind);
    if (
      kind !== "cung-velocity" &&
      kind !== "cung-supra" &&
      kind !== "cung-eclipse-gsx" &&
      kind !== "cung-nsx" &&
      kind !== "cung-rx7"
    )
      assert.equal(gearbox.afterfire, undefined, kind);
    const motion = { gearbox, braking: false };
    const visible = () => {
      frame({ size: { height: 390 }, gl: { getPixelRatio: () => 2 } });
      return points.visible;
    };
    assert(!visible(), "no driver");
    renderedVehicleMotion.set(id, motion);
    assert(!visible(), "idle");
    // Hold second gear so a new upshift cannot mask the end of the first pulse.
    const [first, second] = gearbox.drive.up;
    const speed = (spec.topKmh * (first + second)) / 2 / 3.6;
    for (let i = 0; i < 60 && gearbox.gear === 0; i++)
      stepGearbox(gearbox, speed, 1, false, 1 / 60);
    assert(visible(), kind);
    assert.equal(points.material.uniforms.strength.value, 1, "unchanged upshift strength");
    stepGearbox(gearbox, speed, 1, false, 0.05);
    assert(visible(), "still visible on subsequent frames");
    motion.braking = true;
    assert(!visible(), "braking");
    motion.braking = false;
    reduced = true;
    assert(!visible(), "reduced motion");
    reduced = false;
    stepGearbox(gearbox, speed, 1, false, 0.15);
    assert.equal(gearbox.gear, 1, kind);
    assert(!visible(), "no lingering flame");
    renderedVehicleMotion.delete(id);
    props.geometry.dispose();
  }
});

test("a NOS jet follows the active ride, fades and stops on braking or reduced motion", (t) => {
  for (const model of [
    "cung-velocity",
    "cung-nsx",
    "cung-eclipse-gsx",
    "cung-rx7",
    "cung-m4-csl",
    "cung-supra",
  ]) {
    const { props } = ShiftFlame({ id: model, tips: EXHAUST_TIPS[model] });
    const points = { visible: false, material: props.children.props };
    props.ref.current = points;
    const motion = { nitro: 1, braking: false };
    renderedVehicleMotion.set(model, motion);
    t.after(() => {
      reduced = false;
      renderedVehicleMotion.delete(model);
      props.geometry.dispose();
    });
    const draw = (elapsedTime) => {
      frame({ size: { height: 390 }, gl: { getPixelRatio: () => 2 }, clock: { elapsedTime } });
      return points.visible;
    };
    assert(draw(1));
    assert(draw(1.8), "a sustained jet lasts longer than the shift pulse");
    assert.equal(points.material.uniforms.age.value, 1.8);
    motion.nitro = 0.4;
    assert(draw(2.08));
    assert.equal(points.material.uniforms.boost.value, 0.4);
    motion.braking = true;
    assert(!draw(2.12));
    motion.braking = false;
    reduced = true;
    assert(!draw(2.14));
    reduced = false;
    motion.nitro = 0;
    assert(!draw(2.2));
  }
});

const spider = "cung-velocity";
function accelerate(speed, hz = 60, driverInput = true) {
  const box = createGearbox("sport-car", speed, vehiclePerformance(spider).topKmh, spider);
  for (let i = 0; i < hz / 2; i++) stepGearbox(box, speed, 1, false, 1 / hz, driverInput);
  return box;
}

function watchFlame(t, gearbox, braking = false, model = spider) {
  const id = model;
  const { props } = ShiftFlame({ id, tips: EXHAUST_TIPS[model] });
  const points = { visible: false, material: props.children.props };
  props.ref.current = points;
  renderedVehicleMotion.set(id, { gearbox, braking });
  t.after(() => {
    reduced = false;
    renderedVehicleMotion.delete(id);
    props.geometry.dispose();
  });
  return () => {
    frame({ size: { height: 390 }, gl: { getPixelRatio: () => 2 } });
    return points.visible ? points.material.uniforms.strength.value : 0;
  };
}

for (const [speed, high] of [
  [7, false],
  [10, true],
]) {
  test(`McLaren lift at ${high ? "high" : "medium"} RPM fires one diminishing sequence`, (t) => {
    const box = accelerate(speed);
    const strength = watchFlame(t, box);
    const rpm = box.rpm;
    stepGearbox(box, speed, 0, false, 1 / 60);
    const fire = box.afterfire;
    assert(box.rpm < rpm);
    assert.equal(fire.rpm, rpm);
    assert.equal(fire.age, 0);
    assert.equal(strength(), 0, "delay before the first pop");
    const at = (age) => {
      stepGearbox(box, speed, 0, false, age - fire.age);
      return strength();
    };
    assert.equal(at(0.05), 0.9);
    reduced = true;
    assert.equal(strength(), 0);
    reduced = false;
    assert.equal(at(0.15), 0);
    assert.equal(at(0.2), high ? 0 : 0.68);
    assert.equal(at(0.29), high ? 0.68 : 0);
    assert.equal(at(0.38), 0);
    assert.equal(at(0.42), high ? 0.5 : 0);
    assert.equal(at(0.55), 0);
    assert.equal(fire.serial, 1, "coasting cannot replay the release");
  });
}

test("McLaren fires only on a deliberate forward lift outside the shift window", () => {
  for (const hz of [20, 60, 120]) {
    const dt = 1 / hz;
    const box = accelerate(10, hz);
    stepGearbox(box, 10, 0, false, dt);
    assert.equal(box.afterfire.serial, 1);
    stepGearbox(box, 10, 1, false, dt);
    assert.equal(box.afterfire.age, Infinity);
    stepGearbox(box, 10, 0, false, dt);
    assert.equal(box.afterfire.serial, 1, "no extra burst on a blip");
    for (let i = 0; i < hz; i++) stepGearbox(box, 10, 1, false, dt);
    stepGearbox(box, 10, 0, false, dt);
    assert.equal(box.afterfire.serial, 2, "another sustained pull rearms it");
  }
  for (const [speed, brake] of [
    [16, true],
    [8, false],
    [-2, false],
  ]) {
    const box = accelerate(16);
    stepGearbox(box, speed, 0, brake, 0.02);
    assert.equal(box.afterfire.serial, 0, "brake, downshift or reverse");
    const active = accelerate(16);
    stepGearbox(active, 16, 0, false, 0.02);
    assert.equal(active.afterfire.age, 0);
    stepGearbox(active, speed, 0, brake, 0.02);
    assert.equal(active.afterfire.age, Infinity, "cancel any remaining pulses");
  }
  const low = accelerate(3);
  stepGearbox(low, 3, 0, false, 0.02);
  assert.equal(low.afterfire.serial, 0, "below half revs");
  const rising = accelerate(7);
  stepGearbox(rising, 10, 0, false, 0.02);
  assert.equal(rising.afterfire.serial, 0, "lifting while RPM is still increasing");
  const remote = accelerate(10, 60, false);
  stepGearbox(remote, 10, 0, false, 0.02, false);
  assert.equal(remote.afterfire.serial, 0, "packet gaps are not releases");
  const shifting = accelerate(10);
  stepGearbox(shifting, 12, 1, false, 0.02);
  assert.equal(shifting.upshiftAge, 0);
  stepGearbox(shifting, 12, 0, false, 0.02);
  assert.equal(shifting.afterfire.serial, 0, "no duplicate after an upshift");
});

test("only an explicit stationary McLaren rev release can flash while braking", (t) => {
  const box = accelerate(0);
  const strength = watchFlame(t, box, true);
  stepGearbox(box, 0, 0, true, 0.05);
  assert.equal(strength(), 0);
  Object.assign(box.afterfire, { stationary: true, age: 0, rpm: 0.8, serial: 1 });
  stepGearbox(box, 0, 0, true, 0.05);
  assert.equal(strength(), 0.9);
  stepGearbox(box, 0.3, 0, true, 0.02);
  assert.equal(box.afterfire.age, Infinity);
  assert.equal(strength(), 0);
});

// Run the same pedal, gearbox and visual steps with the audio context muted.
function parkedCar(t, model, hz) {
  const box = createGearbox("sport-car", 0, vehiclePerformance(model).topKmh, model);
  const strength = watchFlame(t, box, true, model);
  const dt = 1 / hz;
  function tick(gas, brake = true) {
    const launch = gas && brake;
    const throttle = gas && !brake ? 1 : 0;
    renderedVehicleMotion.get(model).braking = brake;
    stepGearbox(box, 0, throttle, brake, dt);
    if (model === spider) spiderEngine.stepRev(box, launch, 0, throttle, dt);
    else if (launch) revGtrAtRest(box, dt);
    stepStationaryRev(box, true, launch, throttle, dt);
    return strength();
  }
  return { box, tick };
}

for (const hz of [20, 60, 120]) {
  test(`McLaren flashes on a short lift and repeat blips at 000, ${hz} fps`, (t) => {
    const { box, tick } = parkedCar(t, spider, hz);
    assert.equal(tick(false), 0);
    for (let i = 0; i < hz / 10; i++) assert.equal(tick(true), 0);
    const peak = box.rpm;
    assert(peak > 0.15 && peak < 0.5);
    assert(tick(false) > 0, "immediate flash even with brake held");
    assert(box.rpm < peak);
    assert.equal(box.afterfire.serial, 0, "no extra exhaust cracks on a short blip");
    for (let i = 0; i < hz / 2; i++) assert.equal(tick(true), 0);
    assert(tick(false) > 0);
    assert.equal(box.afterfire.serial, 1);
    assert.equal(tick(true), 0);
    assert(tick(false, false) > 0, "a new lift can flash during the crack cooldown");
    assert.equal(box.afterfire.serial, 1);
    for (let i = 0; i < hz; i++) tick(false);
    assert.equal(tick(false), 0);
  });

  test(`GT-R pulses during the held two-step at 000, ${hz} fps`, (t) => {
    const { box, tick } = parkedCar(t, "sport", hz);
    let pulses = 0;
    for (let i = 0; i < hz; i++) {
      const previous = box.blowOff.limiterPhase;
      const flame = tick(true);
      if (box.rpm < 0.57) assert.equal(flame, 0);
      else {
        assert(flame > 0);
        if (box.blowOff.limiterPhase < previous) pulses++;
      }
    }
    assert(pulses >= 7 && pulses <= 9, "repeated cuts before releasing either pedal");
    reduced = true;
    assert.equal(tick(true), 0);
    reduced = false;
    assert(tick(false) > 0, "one final flash on a strong lift");
    assert.equal(box.blowOff.limiterPhase, Infinity);
    for (let i = 0; i < hz / 5; i++) tick(false);
    assert.equal(tick(false), 0);
    for (let i = 0; i < hz / 2; i++) tick(true);
    assert.equal(tick(true, false), 0, "brake release ends the limiter without a lift");
  });
}

test("McLaren responds to rising RPM at 000 without a brake signal", (t) => {
  const { tick } = parkedCar(t, spider, 60);
  for (let i = 0; i < 12; i++) assert.equal(tick(true, false), 0);
  assert(tick(false, false) > 0);
  reduced = true;
  assert.equal(tick(false, false), 0);
});

for (const [model, engine] of [
  ["cung-supra", supra],
  ["cung-nsx", nsx],
  ["cung-eclipse-gsx", gsx],
  ["cung-rx7", rx7],
])
  test(model + " vents and fires three exhaust pulses, parked or rolling", (t) => {
    const dt = 1 / 60;
    for (const parked of [true, false]) {
      const speed = parked ? 0 : 10;
      const box = createGearbox("sport-car", speed, vehiclePerformance(model).topKmh, model);
      const strength = watchFlame(t, box, parked, model);
      const tick = (gas) => {
        const throttle = gas && !parked ? 1 : 0;
        stepGearbox(box, speed, throttle, parked, dt);
        engine.stepRev(box, parked && gas, speed, throttle, dt);
        stepStationaryRev(box, parked, parked && gas, throttle, dt);
      };
      for (let i = 0; i < 60; i++) tick(true);
      assert.equal(strength(), 0);
      assert.equal(box.gear, 0);
      const peak = box.rpm;
      assert(peak > 0.72);
      tick(false);
      assert(box.rpm < peak);
      assert.equal(box.afterfire.age, 0);
      assert.equal(box.afterfire.stationary, parked);
      if (parked) assert.equal(box.blowOff.age, 0);
      const pulses = [];
      let last = 0;
      for (let i = 0; i < 60; i++) {
        const value = strength();
        if (i === 0) assert.equal(value > 0, parked, "a stationary vent flashes immediately");
        if (value && !last) pulses.push(value);
        last = value;
        tick(false);
      }
      assert.deepEqual(parked ? pulses.slice(1) : pulses, parked ? [0.68, 0.5] : [0.9, 0.68, 0.5]);
      assert.equal(box.afterfire.serial, 1);
    }
  });
