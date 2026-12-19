import assert from "node:assert/strict";
import test from "node:test";
import { execFileSync } from "node:child_process";
import rapier from "@dimforge/rapier3d-compat";
import { VEHICLE_DEFINITIONS } from "../src/game/vehicles/definitions.ts";
import { findSummonYaw } from "../src/game/vehicles/summon.ts";
import { SHOWROOM_EXHIBITS } from "../src/game/showroom/models.ts";
import { isMotorcycle } from "../src/game/vehicles/motorcycles.ts";

const road = [0, 0.83, 12];
const city = () => false;
const cars = [
  ...SHOWROOM_EXHIBITS.map((car) => car.model).filter((model) => !isMotorcycle(model)),
  "truck",
  "pickup",
  "viar",
];

async function physics(t) {
  await rapier.init();
  const world = new rapier.World({ x: 0, y: 0, z: 0 });
  t.after(() => world.free());
  const player = world.createRigidBody(rapier.RigidBodyDesc.dynamic().setTranslation(...road));
  world.createCollider(rapier.ColliderDesc.capsule(0.45, 0.38), player);
  world.createCollider(rapier.ColliderDesc.cuboid(100, 0.1, 100).setTranslation(0, -0.1, 0));
  world.step();
  return { world, rapier };
}

test("each garage vehicle fits with its driver door at the player in an open space", async (t) => {
  const scene = await physics(t);
  for (const model of cars) {
    for (const angle of [0, Math.PI / 2, -Math.PI / 3, Math.PI, 7.8]) {
      const yaw = findSummonYaw(scene, model, road, angle, undefined, city);
      assert.notEqual(yaw, null, model);
      assert(Math.abs(yaw) <= Math.PI);
      assert(Math.cos(yaw - angle) > 0.99999, model);
    }
  }
});

test("a blocked driver-side space rotates the car, excluding only the replaced vehicle", async (t) => {
  const scene = await physics(t);
  const { world } = scene;
  const yaw = (id) => findSummonYaw(scene, "sedan", road, 0, id, city);
  const other = world.createRigidBody(
    rapier.RigidBodyDesc.fixed().setTranslation(-2, 1, 12).setUserData({ rideId: "old" }),
  );
  world.createCollider(rapier.ColliderDesc.cuboid(0.8, 1, 2.5), other);
  world.step();
  assert.equal(yaw("old"), 0);
  assert.equal(yaw("another"), Math.PI);
  world.createCollider(rapier.ColliderDesc.cuboid(1, 1, 4).setTranslation(2, 1, 12));
  world.step();
  assert.equal(yaw(), null, "no safe space between the other vehicle and a wall");
});

test("summoning stays within the city edge and respects the kampung play area", async (t) => {
  const scene = await physics(t);
  const yaw = findSummonYaw(scene, "city-car", [720, 0.83, 0], Math.PI, undefined, city);
  assert(yaw !== null && Math.abs(yaw) < 1e-8);
  const kampung = [6000, 0.83, 2997];
  assert.equal(findSummonYaw(scene, "sedan", kampung, 0, undefined, city), null);
  assert.equal(
    findSummonYaw(scene, "sedan", kampung, 0, undefined, (x, z) => x > 5900 && z > 2900),
    0,
  );
});

test(
  "server offsets match every summonable driver's actual door",
  { skip: !process.env.WORLD_QA_BACKEND },
  () => {
    const offsets = JSON.parse(
      execFileSync(
        "php",
        [
          "-r",
          String.raw`require 'app/Services/World/WorldVehicles.php'; echo json_encode((new ReflectionClass(App\Services\World\WorldVehicles::class))->getConstant("DRIVER_DOORS"));`,
        ],
        { cwd: process.env.WORLD_QA_BACKEND, encoding: "utf8" },
      ),
    );
    for (const model of cars) {
      const [x, , z] = VEHICLE_DEFINITIONS[model].seats[0].door;
      assert(offsets[model], model);
      assert(Math.hypot(x - offsets[model][0], z - offsets[model][1]) < 0.001, model);
    }
  },
);

test("the mountain terrain itself does not block a called Raptor, but a wall does", async (t) => {
  const scene = await physics(t);
  const { world } = scene;
  const at = [-4930, 635.83, -6410];
  const ground = () => 635;
  const open = () => true;
  const terrain = world.createRigidBody(
    rapier.RigidBodyDesc.fixed().setTranslation(-4930, 635, -6410).setUserData({ rampDeck: true }),
  );
  world.createCollider(rapier.ColliderDesc.cuboid(50, 0.6, 50), terrain);
  world.step();
  assert.equal(findSummonYaw(scene, "cung-raptor", at, 0, undefined, open, ground), 0);
  world.createCollider(rapier.ColliderDesc.cuboid(20, 3, 20).setTranslation(-4930, 636, -6410));
  world.step();
  assert.equal(findSummonYaw(scene, "cung-raptor", at, 0, undefined, open, ground), null);
});
