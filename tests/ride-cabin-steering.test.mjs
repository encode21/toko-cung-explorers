import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  Group,
  MathUtils,
  PerspectiveCamera,
  Quaternion,
  Raycaster,
  Texture,
  Vector3,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { CAR_ASSETS, ENGKEL_BAK, LITE_CAR_ASSETS } from "../src/game/assets/cars/car.ts";
import { DISPLAYS, displaySurface } from "../src/game/assets/cars/cabin-displays.ts";
import { createDriverHands } from "../src/game/assets/cars/driver-hands.ts";
import { attachSteeringWheel, COLUMNS } from "../src/game/assets/cars/steering-wheel.ts";
import { CabinCamera } from "../src/game/player/cabin-camera.ts";
import { LOCK_DEGREES } from "../src/game/vehicles/car-controls.ts";
import { RIDE_MODELS, VEHICLE_DEFINITIONS } from "../src/game/vehicles/definitions.ts";
import { steeringGrips } from "../src/game/vehicles/motorcycle-fit.ts";
import { bikeModel, rideSteering } from "../src/game/vehicles/model.ts";

test("motorcycle hands hold the authored grips and only the throttle wrist rotates", () => {
  const hands = createDriverHands(0, "#ce9860", "#446595");
  const left = hands.root.getObjectByName("left-grip");
  const right = hands.root.getObjectByName("right-grip");
  for (const model of RIDE_MODELS.filter(bikeModel)) {
    const { grips } = VEHICLE_DEFINITIONS[model].seats[0];
    hands.holdBars(grips, 0);
    const relaxed = right.quaternion.clone();
    const fixed = left.quaternion.clone();
    hands.holdBars(grips, 1);
    assert.deepEqual(right.position.toArray(), grips[0]);
    assert.deepEqual(left.position.toArray(), grips[1]);
    assert(right.quaternion.angleTo(relaxed) > 0.25);
    assert(left.quaternion.equals(fixed));
    hands.holdBars(grips, 0);
    assert(right.quaternion.equals(relaxed));
    for (const steer of [-0.4, 0.4]) {
      const fork = new Quaternion();
      const turned = steeringGrips(model, steer, fork);
      hands.holdBars(turned, 0, fork);
      assert.deepEqual(right.position.toArray(), turned[0]);
      assert.deepEqual(left.position.toArray(), turned[1]);
      assert(left.quaternion.angleTo(fixed.clone().premultiply(fork)) < 1e-6);
      assert(right.quaternion.angleTo(relaxed.clone().premultiply(fork)) < 1e-6);
    }
  }
  hands.dispose();
});

test("both grips stay on their rim points through full lock, reversal and release", () => {
  const radius = 0.215;
  const hands = createDriverHands(radius, "#ce9860", "#446595");
  const grips = ["left-grip", "right-grip"].map((name) => hands.root.getObjectByName(name));
  hands.pose(0);
  const neutral = grips.map((hand) => hand.position.clone());
  const z = new Vector3(0, 0, 1);
  let steering = 0;
  for (const target of [1, -1, 0]) {
    for (let frame = 0; frame < 120; frame++) {
      steering = rideSteering(steering, target, 1 / 60, false);
      const rotation = hands.pose(steering);
      assert.equal(rotation, steering * MathUtils.degToRad(LOCK_DEGREES));
      for (const [i, hand] of grips.entries()) {
        assert(hand.position.distanceTo(neutral[i].clone().applyAxisAngle(z, rotation)) < 1e-6);
        assert(Math.abs(hand.quaternion.length() - 1) < 1e-6);
      }
    }
    assert(Math.abs(target - steering) < 1e-4);
    if (target) assert(grips[target > 0 ? 0 : 1].position.y > 0.1, "opposite hand climbs");
  }
  hands.dispose();
});

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
for (const name of ["textureSlots", "EXT_texture_webp"])
  loader.register(() => ({ name, loadTexture: async () => new Texture() }));

for (const [model, column] of Object.entries(COLUMNS)) {
  const paths =
    model === "bromo-jeep"
      ? ["/assets/bromo/rubicon.glb"]
      : [CAR_ASSETS[model], LITE_CAR_ASSETS[model], model === "truck" && ENGKEL_BAK].filter(
          Boolean,
        );
  for (const path of paths)
    test(
      path + " turns the actual rim under both hands without editing the shared body",
      async () => {
        const file = await readFile(new URL("../public" + path, import.meta.url));
        const { scene } = await loader.parseAsync(
          file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength),
          "",
        );
        // Check both LODs from the driver's actual seat, before the wheel is detached.
        if (DISPLAYS[model]) {
          scene.updateMatrixWorld(true);
          const camera = new PerspectiveCamera(60, 844 / 390, 0.04, 600);
          new CabinCamera().apply(camera, scene, model, 0, 0, 0, 1 / 60);
          camera.updateMatrixWorld();
          for (const panel of DISPLAYS[model].filter(Boolean)) {
            const plane = displaySurface(panel);
            const center = new Vector3().fromArray(panel);
            const normal = new Vector3().fromBufferAttribute(plane.getAttribute("normal"), 0);
            assert(normal.dot(camera.position.clone().sub(center)) > 0, "display faces the driver");
            const screen = center.clone().project(camera);
            assert(Math.abs(screen.x) < 1 && screen.y < 0 && screen.y > -1);
            const ray = new Raycaster();
            ray.setFromCamera(screen, camera);
            const hit = ray
              .intersectObject(scene)
              .find((h) => h.object.visible && h.distance > 0.045);
            const gap = hit.distance - center.distanceTo(camera.position);
            assert(
              gap > 0 && gap < 0.065,
              "panel sits in front of its backing, below the windshield",
            );
            plane.dispose();
          }
        }
        const body = scene.clone();
        body.position.set(117, 12, 66);
        body.rotation.set(0.08, -1.3, 0.02);
        const originals = new Map();
        body.traverse((m) => {
          if (m.isMesh) originals.set(m, m.geometry);
        });
        const wheel = new Group();
        const detach = attachSteeringWheel(body, wheel, column);
        const count = (g) => g.index.count;
        const moved = wheel.children.reduce((n, m) => n + count(m.geometry), 0);
        let removed = 0;
        for (const [m, g] of originals)
          if (m.geometry !== g) {
            assert.equal(scene.getObjectByName(m.name).geometry, g);
            removed += count(g) - count(m.geometry);
          }
        assert(moved > 0);
        assert.equal(moved, removed);
        wheel.updateMatrixWorld(true);
        const hands = createDriverHands(column.radius, "#c88a5f", "#314868");
        hands.pose(0);
        const axis = new Group();
        axis.position.set(...column.hub);
        axis.rotation.x = column.tilt;
        axis.updateMatrixWorld();
        for (const name of ["left-grip", "right-grip"]) {
          const grip = hands.root.getObjectByName(name).position;
          const near = grip.clone().multiplyScalar(0.92);
          const far = grip.clone().multiplyScalar(1.08);
          const through = new Vector3(0, 0, 1);
          assert(
            [grip, near, far].some((point) => {
              const start = point.clone().setZ(-0.08);
              return new Raycaster(start, through, 0, 0.145).intersectObject(wheel).length > 0;
            }),
            name + " misses the rim",
          );
          for (const aspect of [844 / 390, 390 / 844]) {
            const camera = new PerspectiveCamera(60, aspect, 0.04, 600);
            new CabinCamera().apply(camera, new Group(), model, 0, 0, 0, 0.016);
            camera.updateMatrixWorld();
            const screen = axis.localToWorld(grip.clone()).project(camera);
            assert(
              Math.abs(screen.x) < 1 && Math.abs(screen.y) < 1,
              name + " out of view " + screen.toArray(),
            );
          }
        }
        hands.dispose();
        detach();
        assert.equal(wheel.children.length, 0);
        for (const [m, g] of originals) assert.equal(m.geometry, g);
      },
    );
}
