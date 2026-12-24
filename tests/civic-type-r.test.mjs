import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { Box3, Texture, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { CAR_ASSETS, CIVIC_LITE, makeCar } from "../src/game/assets/cars/car.ts";
import { VEHICLE_DEFINITIONS } from "../src/game/vehicles/definitions.ts";

const spec = VEHICLE_DEFINITIONS.sedan;
const loader = new GLTFLoader()
  .setMeshoptDecoder(MeshoptDecoder)
  .register(() => ({ name: "textureSlots", loadTexture: async () => new Texture() }));
const center = (obj) => new Box3().setFromObject(obj, true).getCenter(new Vector3());

for (const url of [CAR_ASSETS.sedan, CIVIC_LITE]) {
  const file = await readFile(new URL("../public" + url, import.meta.url));
  const { scene } = await loader.parseAsync(
    file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength),
    "",
  );
  test(url + " preserves the source proportions, including the mirrors and wing", () => {
    const { x, y, z } = new Box3().setFromObject(scene, true).getSize(new Vector3());
    assert(Math.abs(z - spec.size[2]) < 0.001);
    assert(Math.abs(x / z - 2.076338 / 4.511354) < 0.001);
    assert(Math.abs(y / z - 1.428788 / 4.511354) < 0.001);
    let draws = 0,
      triangles = 0;
    scene.traverse((mesh) => {
      if (!mesh.isMesh) return;
      draws++;
      triangles += mesh.geometry.index.count / 3;
    });
    assert(draws <= 46); // Four wheel caps and the badges.
    if (url === CIVIC_LITE) assert(triangles < 180000);
    else assert.equal(triangles, 937041); // All original faces except exact duplicates and the lettering.
  });

  test(url + " aligns four wheels and opens each passenger's own door", () => {
    const car = makeCar(scene, "sedan", "#1f2c47");
    assert.equal(car.root.getObjectByName("gt-body-paint").material.color.getHexString(), "a10000");
    assert.equal(car.doors.length, 4);
    assert.equal(car.wheels.length, 4);
    car.root.updateMatrixWorld(true);
    for (const [i, wheel] of car.wheels.entries()) {
      assert.deepEqual(wheel.position.toArray(), spec.wheels[i]);
      assert.deepEqual(car.calipers[i].position.toArray(), spec.wheels[i]);
      assert(Math.abs(new Box3().setFromObject(wheel, true).min.y) < 0.0025);
    }
    const windows = car.doors.map((door, i) => door.getObjectByName("gt-door-" + i + "-glass"));
    const closed = windows.map(center);
    for (const [i, door] of car.doors.entries()) {
      assert.deepEqual(door.position.toArray(), spec.seats[i].hinge);
      assert.ok(door.getObjectByName("gt-door-" + i + "-paint"));
      door.rotation.y = -Math.sign(door.position.x) * 1.05;
      car.root.updateMatrixWorld(true);
      for (const [j, glass] of windows.entries()) {
        const movement = center(glass).distanceTo(closed[j]);
        assert(j === i ? movement > 0.4 : movement < 0.0001);
      }
      door.rotation.y = 0;
    }
    car.dispose();
  });
}
