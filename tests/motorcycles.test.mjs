import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Box3, Texture } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import {
  MOTORCYCLES,
  hasIntegratedBikeWheels,
  isMotorcycle,
  motorcycleAsset,
  motorThumbnail,
} from "../src/game/vehicles/motorcycles.ts";
import { VEHICLE_DEFINITIONS } from "../src/game/vehicles/definitions.ts";
import { vehicleParts, STAGED_VEHICLES } from "../src/game/assets/vehicles.ts";
import { motorcycleGeometries } from "../src/game/assets/motorcycle-geometry.ts";
import { motorcycleTurn, rideAnimation } from "../src/game/vehicles/model.ts";
import { motorcycleVisual } from "../src/game/vehicles/visual.ts";

test("the Panigale banks progressively, unwinds through centre and stays upright in reverse", () => {
  const step = (speed, steer, roll = 0, dt = 1 / 60) =>
    motorcycleTurn("cung-eclipse", speed, steer, roll, dt).lean;
  const hold = (speed, steer, hz = 60) => {
    let roll = 0;
    for (let i = 0; i < 4 * hz; i++) roll = step(speed, steer, roll, 1 / hz);
    return roll;
  };
  const fast = hold(55, 1);
  assert(fast > Math.PI / 4 && fast < (56 * Math.PI) / 180);
  assert.equal(hold(55, -1), -fast);
  assert(hold(4, 1) < 0.5 && hold(15, 1) < fast);
  assert(hold(55, 0.05) < fast / 2 && hold(55, 0.25) < fast);
  assert(Math.abs(hold(55, 1, 30) - fast) < 1e-6);
  assert(step(55, -1, fast) > 0);
  // The first tenth of a second only starts the lean.
  let entry = 0;
  for (let i = 0; i < 6; i++) entry = step(55, 1, entry);
  assert(entry > 0 && entry < fast / 2);
  let roll = fast;
  for (let i = 0; i < 90; i++) roll = step(55, 0, roll);
  assert(Math.abs(roll) < 0.02);
  assert.equal(step(0, 1, fast), 0);
  assert.equal(step(-4, 1, fast), 0);
});

test("each motorcycle leans in its own way and barely tips at walking pace", () => {
  const lean = (model, kmh, throttle = 0, from = 0, steer = 1, seconds = 4) => {
    let roll = from;
    for (let i = 0; i < seconds * 60; i++)
      roll = motorcycleTurn(model, kmh / 3.6, steer, roll, 1 / 60, 1, false, throttle).lean;
    return (roll * 180) / Math.PI;
  };
  for (const kmh of [30, 50, 80])
    assert(
      lean("motorcycle", kmh) < lean("sport-bike", kmh) &&
        lean("sport-bike", kmh) < lean("cung-eclipse", kmh),
    );
  assert.equal(lean("motorcycle", 80), lean("scooter", 80));
  assert(lean("motorcycle", 100) < 28 && lean("sport-bike", 100) < 35);
  for (const model of Object.keys(MOTORCYCLES)) {
    assert(lean(model, 20) < 10, model);
    // Opening the gas stands the bike up sooner.
    assert(lean(model, 60, 1, 0.4, 0, 0.2) < lean(model, 60, 0, 0.4, 0, 0.2));
  }
});

test("the dealer and actual game models agree, preserving saved tier IDs", () => {
  const backend =
    process.env.WORLD_QA_BACKEND ?? fileURLToPath(new URL("../../toko-cung", import.meta.url));
  const config = JSON.parse(
    execFileSync(
      "php",
      [
        "-r",
        "function env($key,$default=null){return $default;} echo json_encode(require $argv[1]);",
        "config/world-ojek.php",
      ],
      { cwd: backend, encoding: "utf8" },
    ),
  );
  for (const [model, motor] of Object.entries(MOTORCYCLES)) {
    if (model === "cung-eclipse") {
      assert.ok(!config.motors.some((m) => m.id === motor.id));
      continue;
    }
    assert.equal(config.motors.find((m) => m.id === motor.id).name, motor.name);
    assert.equal(config.vehicle_models[motor.id], model);
    assert.equal(config.vehicle_colors[motor.id], motor.color);
    assert.equal(
      motorThumbnail(motor.id),
      `/assets/vehicles/dealer/${{ bebek: "vespa-lx", matic: "matic", touring: "trail-mx" }[motor.id]}.png`,
    );
    assert.equal(VEHICLE_DEFINITIONS[model].seats.length, 2);
    assert.equal(
      rideAnimation(
        { model, occupants: [{ connectionId: "driver", seat: 0, status: "active" }] },
        "driver",
        0,
      ),
      "RideBike",
    );
  }
});

test("Blender shells expose paint and lamp meshes and leave wheels to the game", async () => {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  for (const model of [...Object.keys(MOTORCYCLES), "viar"]) {
    if (hasIntegratedBikeWheels(model)) continue;
    for (const lite of model === "motorcycle" ? [false, true] : [false]) {
      const file = new URL(`../public${motorcycleAsset(model, lite)}`, import.meta.url);
      const bytes = readFileSync(file);
      const { scene } = await loader.parseAsync(
        bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
        "",
      );
      const finishes = scene.children.map((part) => part.material.name);
      for (const finish of [`Paint.${model}`, "Headlight", "TailLight"])
        assert.ok(finishes.includes(finish), `${model} needs ${finish}`);
      assert.ok(scene.children.every((part) => !part.name.includes("_Wheels")));
    }
  }
});

test("Trail MX clears the raised shop parking pad when driving away", () => {
  const { centerY, half } = VEHICLE_DEFINITIONS["sport-bike"].collision;
  assert.ok(centerY - half[1] >= 0.2);
});

for (const model of ["sport-bike", "cung-eclipse"]) {
  test(`${model} keeps paint, working lenses and original wheels grounded on both LODs`, async () => {
    assert(hasIntegratedBikeWheels(model));
    assert.notEqual(motorcycleAsset(model, false), motorcycleAsset(model, true));
    const loader = new GLTFLoader()
      .setMeshoptDecoder(MeshoptDecoder)
      .register(() => ({ name: "textureSlots", loadTexture: async () => new Texture() }));
    const def = VEHICLE_DEFINITIONS[model];
    assert.equal(def.seats.length, 2);
    for (const lite of [false, true]) {
      const file = new URL(`../public${motorcycleAsset(model, lite)}`, import.meta.url);
      const { scene } = await loader.parseAsync(new Uint8Array(readFileSync(file)).buffer, "");
      const materials = scene.children.map((p) => p.material?.name);
      for (const name of [`Paint.${model}`, "Headlight", "TailLight"])
        assert(materials.includes(name), name);
      for (const [index, name] of ["RearWheel", "FrontWheel"].entries()) {
        const hub = scene.children.find((part) => part.name === name);
        assert(hub.children.some((part) => part.material.name === "Wheel"));
        assert(hub.children.some((part) => part.material.name === "Rubber"));
        assert.deepEqual(hub.position.toArray(), def.wheels[index]);
        assert(Math.abs(new Box3().setFromObject(hub, true).min.y) < 0.005);
        for (const steer of [-1, -0.5, 0.5, 1]) {
          const { lean } = motorcycleTurn(model, 88, steer, 0, 1);
          const bank = motorcycleVisual(model, lean, def.wheels[1][2] - def.wheels[0][2]);
          scene.position.y = bank.lift;
          scene.rotation.set(bank.pitch, 0, bank.roll, "YXZ");
          scene.updateMatrixWorld(true);
          assert(Math.abs(new Box3().setFromObject(hub, true).min.y) < 0.006, name);
        }
        scene.position.y = 0;
        scene.rotation.set(0, 0, 0);
        scene.updateMatrixWorld(true);
      }
    }
  });
}

test("bike bodies have animated wheels, no duplicate parked rider, and finite geometry", () => {
  for (const model of Object.keys(MOTORCYCLES)) {
    const parts = vehicleParts(model, "#ffffff");
    assert(!parts.some((p) => p.npc));
    assert.deepEqual(
      [...new Set(parts.filter((p) => p.wheel !== undefined).map((p) => p.wheel))].sort(),
      hasIntegratedBikeWheels(model) ? [] : [0, 1],
    );
    assert(
      parts.every(
        (p) => p.p.every(Number.isFinite) && p.s.every((n) => Number.isFinite(n) && n > 0),
      ),
    );
    assert(vehicleParts(model, "#ffffff", true).some((p) => p.npc));
  }
  for (const geometry of Object.values(motorcycleGeometries))
    assert([...geometry.getAttribute("position").array].every(Number.isFinite));
  assert(
    !STAGED_VEHICLES.some((v) => isMotorcycle(v.kind)),
    "decorative colliders no longer block the two playable shop bikes",
  );
});
