import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { Box3, Line3, Texture, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { carPath, makeCar } from "../src/game/assets/cars/car.ts";
import { VEHICLE_DEFINITIONS } from "../src/game/vehicles/definitions.ts";
import { doorAngle } from "../src/game/vehicles/model.ts";

const model = "family-mpv";
const spec = VEHICLE_DEFINITIONS[model];
const stock = "#c3c8cc"; // Existing Sahabat saves.
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
loader.register(() => ({ name: "textureSlots", loadTexture: async () => new Texture() }));

// Measure the avatar's horizontal path against the open panel, including its
// inside armrest. A free doorway at the hinge alone can still block boarding.
function checkBoardingSpace(door, seat) {
  const path = new Line3(new Vector3(...seat.door).setY(0), new Vector3(...seat.cushion).setY(0));
  const point = new Vector3(),
    nearest = new Vector3();
  let gap = Infinity;
  door.traverse((part) => {
    if (!part.isMesh) return;
    const vertices = part.geometry.attributes.position;
    for (let i = 0; i < vertices.count; i++) {
      point.fromBufferAttribute(vertices, i).applyMatrix4(part.matrixWorld).setY(0);
      path.closestPointToPoint(point, true, nearest);
      gap = Math.min(gap, point.distanceTo(nearest));
    }
  });
  assert(gap > 0.34, door.name + " blocks boarding at " + gap);
}

for (const lowQuality of [false, true]) {
  const path = carPath(model, lowQuality);
  assert.equal(
    path,
    "/assets/vehicles/garage/toyota-innova-zenix-2023" + (lowQuality ? "-lite" : "") + ".glb",
  );
  const bytes = await readFile(new URL("../public" + path, import.meta.url));
  const { scene } = await loader.parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    "",
  );
  // Casting only: stuck-on badges stand a few millimetres proud of it.
  const bounds = (object) => {
    object.updateWorldMatrix(true, true);
    const box = new Box3();
    object.traverse((part) => {
      if (part.isMesh && !part.name.endsWith("emblem"))
        box.union(
          new Box3()
            .setFromBufferAttribute(part.geometry.attributes.position)
            .applyMatrix4(part.matrixWorld),
        );
    });
    return box;
  };

  test(path + " keeps the factory paint and aligns all four tyres and door openings", () => {
    const car = makeCar(scene, model, stock);
    car.root.updateMatrixWorld(true);
    const size = bounds(car.root).getSize(new Vector3());
    assert(Math.abs(size.z - spec.size[2]) < 0.01);
    assert(Math.abs(size.y - spec.size[1]) < 0.01);
    assert.equal(car.root.getObjectByName("gt-body-paint").material.color.getHexString(), "191e26");
    assert.equal(car.wheels.length, 4);
    assert.equal(car.doors.length, 4);
    assert.deepEqual(
      spec.seats.map((s) => Math.sign(s.cushion[0])),
      [-1, 1, 1, -1],
    );
    for (const [i, wheel] of car.wheels.entries()) {
      assert.deepEqual(wheel.position.toArray(), spec.wheels[i]);
      assert(car.calipers[i].position.equals(wheel.position));
      const tyre = bounds(wheel.getObjectByName(wheel.name + "-rubber"));
      assert(Math.abs(tyre.min.y) < 0.003);
      assert(tyre.getCenter(new Vector3()).distanceTo(wheel.position) < 0.003);
      const seat = spec.seats[i];
      const door = car.doors[i];
      assert.deepEqual(door.position.toArray(), seat.hinge);
      assert(!seat.slide);
      const side = Math.sign(seat.cushion[0]);
      assert.equal(Math.sign(seat.hinge[0]), side);
      const glass = door.getObjectByName(door.name + (i < 2 ? "-glass" : "-privacy"));
      const closed = bounds(glass).getCenter(new Vector3());
      const occupant = {
        seat: i,
        transition: { phase: "entering", startedAt: 0, durationMs: 1000 },
      };
      door.rotation.y = -side * doorAngle(occupant, 500);
      car.root.updateMatrixWorld(true);
      checkBoardingSpace(door, seat);
      assert((bounds(glass).getCenter(new Vector3()).x - closed.x) * side > 0.35);
      door.rotation.y = 0;
    }
    car.dispose();
  });
}
