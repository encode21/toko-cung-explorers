import { test } from "node:test";
import assert from "node:assert/strict";
import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import { CAR_BLUEPRINTS } from "../src/game/vehicles/blueprints.ts";
import { RIDE_MODELS, VEHICLE_DEFINITIONS } from "../src/game/vehicles/definitions.ts";
import { blueprintGeometries } from "../src/game/assets/blueprint-geometry.ts";
import { vehicleParts } from "../src/game/assets/vehicles.ts";
import { VEHICLE_IDS } from "../src/game/traffic/fleet.ts";

test("eleven reference silhouettes and a small shared fleet including the delivery van", () => {
  assert.equal(Object.keys(CAR_BLUEPRINTS).length, 11);
  assert.equal(new Set(VEHICLE_IDS).size, 9);
  assert.ok(VEHICLE_IDS.includes("delivery"));
  assert.equal(VEHICLE_DEFINITIONS.sport.seats.length, 2);
  assert.equal(VEHICLE_DEFINITIONS["double-cabin"].seats.length, 4);
  assert.equal(VEHICLE_DEFINITIONS["city-car"].seats[2].doorSeat, 0);
  assert.equal(VEHICLE_DEFINITIONS.sedan.seats[3].doorSeat, 1);
});

test("Baja EV has its own ridge, four opening doors and continuous light bars", () => {
  const b = CAR_BLUEPRINTS["baja-ev"];
  assert.deepEqual(CAR_BLUEPRINTS["double-cabin"].cabin, [-0.91, 1.54]);
  assert.deepEqual(CAR_BLUEPRINTS["double-cabin"].roofEnds, [-0.83, 0.94]);
  assert.equal(VEHICLE_DEFINITIONS["baja-ev"].seats.length, 4);
  const parts = vehicleParts("baja-ev", "#b1b5b8");
  assert.deepEqual(
    parts
      .filter((p) => p.shape?.includes("-door"))
      .map((p) => p.door)
      .sort(),
    [0, 1, 2, 3],
  );
  for (const section of ["windshield", "backlight"]) {
    const points = blueprintGeometries["baja-ev-" + section].getAttribute("position");
    const peak = Array.from({ length: points.count }, (_, i) => i).filter(
      (i) => Math.abs(points.getY(i) - b.roof) < 1e-5,
    );
    assert(peak.length >= 2 && peak.every((i) => Math.abs(points.getZ(i) - b.roofEnds[0]) < 1e-5));
  }
  for (const section of ["daylight", "tailLed"]) {
    const lamp = blueprintGeometries["baja-ev-" + section];
    lamp.computeBoundingBox();
    const size = lamp.boundingBox.getSize(new Vector3());
    assert(size.x > 0.94 * b.width && size.y < 0.055);
  }
});

test("the coupe rear deck is continuous with the tail, without a second raised lip", () => {
  const parts = vehicleParts("sedan", "#142344");
  assert(parts.some((p) => p.shape === "sedan-tail"));
  assert(!parts.some((p) => p.shape === "sedan-boot"));
  const b = CAR_BLUEPRINTS.sedan;
  const tail = blueprintGeometries["sedan-tail"];
  tail.computeBoundingBox();
  assert(tail.boundingBox.max.z >= b.cabin[0] && tail.boundingBox.max.y <= b.belt);
});

test("wheel arches are genuine cutouts and every animated panel has a valid hinge", () => {
  const material = new MeshBasicMaterial({ side: DoubleSide });
  for (const [model, b] of Object.entries(CAR_BLUEPRINTS)) {
    const d = VEHICLE_DEFINITIONS[model],
      parts = vehicleParts(model, "#d8e2e8", true, true);
    const body = parts.filter(
      (p) => p.shape?.startsWith(model + "-") && /-(flank|flare|door[01])(-left)?$/.test(p.shape),
    );
    for (const part of parts) {
      assert(
        part.p.every(Number.isFinite) && part.s.every((n) => Number.isFinite(n) && n > 0),
        `${model}: finite dimensions`,
      );
      if (part.door !== undefined)
        assert(d.seats[part.door]?.hinge, `${model}: hinge ${part.door}`);
      if (part.shape?.startsWith(model + "-")) assert(blueprintGeometries[part.shape], part.shape);
    }
    for (const part of body) {
      const mesh = new Mesh(blueprintGeometries[part.shape], material);
      mesh.position.set(...part.p);
      mesh.updateMatrixWorld();
      for (const z of b.axles) {
        const ray = new Raycaster(
          new Vector3(b.width + 1, b.radius + 0.04, z),
          new Vector3(-1, 0, 0),
        );
        assert.equal(ray.intersectObject(mesh).length, 0, `${model}/${part.shape}: wheel opening`);
      }
    }
    assert(!vehicleParts(model, "#fff").some((p) => p.npc), `${model}: no duplicate parked driver`);
    for (const grip of d.seats[0].grips)
      assert(
        parts.some((p) => p.npc && p.shape === "sphere" && p.p.every((n, i) => n === grip[i])),
        `${model}: NPC reaches steering wheel`,
      );
  }
  material.dispose();
});

test("all generated body geometry is finite and the compact EV is shorter than the pickups", () => {
  for (const [name, g] of Object.entries(blueprintGeometries)) {
    const positions = g.getAttribute("position");
    if (!positions) continue;
    assert(Array.from(positions.array).every(Number.isFinite), name);
    g.computeBoundingBox();
    assert(g.boundingBox.max.y < 2.7, name);
  }
  assert(VEHICLE_DEFINITIONS["city-car"].size[2] < VEHICLE_DEFINITIONS.pickup.size[2]);
  assert(VEHICLE_DEFINITIONS.sport.roof < VEHICLE_DEFINITIONS.car.roof);
  assert(VEHICLE_DEFINITIONS["double-cabin"].size[2] > VEHICLE_DEFINITIONS.pickup.size[2]);
});

test("the chassis clears the road and the low floor stays between the wheel arches", () => {
  for (const [model, b] of Object.entries(CAR_BLUEPRINTS)) {
    const body = vehicleParts(model, "#fff").filter((p) => p.wheel === undefined);
    for (const p of body) {
      if (!["box", "bevel", "coach"].includes(p.shape) || p.rx || p.ry || p.rz) continue;
      const bottom = p.p[1] - p.s[1] / 2;
      assert(bottom >= 0.2, `${model}: low bodywork at ${bottom} m`);
      if (bottom >= 0.29) continue;
      assert(p.p[2] - p.s[2] / 2 >= b.axles[0] + b.radius, `${model}: floor behind rear wheel`);
      assert(p.p[2] + p.s[2] / 2 <= b.axles[1] - b.radius, `${model}: floor ahead of front wheel`);
    }
  }
});

test("sport blade stays low and city EV trim fits below the hood edge", () => {
  const blade = blueprintGeometries["sport-spoiler"];
  blade.computeBoundingBox();
  assert(blade.boundingBox.max.y < CAR_BLUEPRINTS.sport.belt + 0.12);
  const ev = CAR_BLUEPRINTS["city-car"];
  const bars = vehicleParts("city-car", "#fff").filter(
    (p) => p.s[0] > 1 && p.p[2] >= ev.length / 2 && p.s[1] < 0.12,
  );
  assert(bars.length >= 2);
  for (const bar of bars) assert(bar.p[1] + bar.s[1] / 2 < ev.belt - 0.16);
});

test("sports brake lights follow both curved back corners below the deck", () => {
  for (const model of ["sport", "sedan", "convertible"]) {
    const car = CAR_BLUEPRINTS[model];
    for (const suffix of ["", "-left"]) {
      const strip = blueprintGeometries[`${model}-tailLed${suffix}`];
      strip.computeBoundingBox();
      const { min, max } = strip.boundingBox;
      assert(suffix ? max.x < 0 : min.x > 0);
      assert(min.y > 0.65 && max.y < car.belt, model);
      assert(max.z < -car.length / 2 + 0.3, model);
    }
  }
});

test("every rideable door clears its own body for the 0.3 m boarding capsule", () => {
  for (const model of RIDE_MODELS) {
    const { seats, collision } = VEHICLE_DEFINITIONS[model];
    for (const seat of seats)
      assert(Math.abs(seat.door[0]) - collision.half[0] >= 0.4, `${model} door too close to body`);
  }
});
