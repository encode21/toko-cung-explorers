import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Box3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import {
  MOTORCYCLES,
  isMotorcycle,
  motorcycleAsset,
  motorThumbnail,
} from "../src/game/vehicles/motorcycles.ts";
import { VEHICLE_DEFINITIONS } from "../src/game/vehicles/definitions.ts";
import { vehicleParts, STAGED_VEHICLES } from "../src/game/assets/vehicles.ts";
import { motorcycleGeometries } from "../src/game/assets/motorcycle-geometry.ts";
import { rideAnimation } from "../src/game/vehicles/model.ts";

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
      `/assets/vehicles/dealer/${model === "motorcycle" ? "vespa-lx" : motor.id}.png`,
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
    if (model === "cung-eclipse") continue;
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

test("both Panigale meshes keep paint, working lenses and original wheels grounded on their axles", async () => {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const def = VEHICLE_DEFINITIONS["cung-eclipse"];
  assert.equal(def.seats.length, 2);
  for (const suffix of ["", "-lite"]) {
    const file = new URL(
      `../public/assets/vehicles/motorcycles/ducati-v4r${suffix}.glb`,
      import.meta.url,
    );
    const { scene } = await loader.parseAsync(new Uint8Array(readFileSync(file)).buffer, "");
    const materials = scene.children.map((p) => p.material?.name);
    for (const name of ["Paint.cung-eclipse", "Headlight", "TailLight"])
      assert(materials.includes(name), name);
    for (const [index, name] of ["RearWheel", "FrontWheel"].entries()) {
      const hub = scene.getObjectByName(name);
      assert(hub.children.some((part) => part.material.name === "Rubber"));
      assert.deepEqual(hub.position.toArray(), def.wheels[index]);
      assert(Math.abs(new Box3().setFromObject(hub, true).min.y) < 0.005);
    }
  }
});

test("bike bodies have animated wheels, no duplicate parked rider, and finite geometry", () => {
  for (const model of Object.keys(MOTORCYCLES)) {
    const parts = vehicleParts(model, "#ffffff");
    assert(!parts.some((p) => p.npc));
    assert.deepEqual(
      [...new Set(parts.filter((p) => p.wheel !== undefined).map((p) => p.wheel))].sort(),
      model === "cung-eclipse" ? [] : [0, 1],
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
