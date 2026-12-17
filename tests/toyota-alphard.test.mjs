import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { Box3, Line3, MeshStandardMaterial, Texture, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { carPath, makeCar } from "../src/game/assets/cars/car.ts";
import { VEHICLE_DEFINITIONS } from "../src/game/vehicles/definitions.ts";
import { doorAngle, rideSeatPose, slideDoor } from "../src/game/vehicles/model.ts";

const model = "luxury-van";
const spec = VEHICLE_DEFINITIONS[model];
const stock = "#14171b"; // Existing Ningrat saves.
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
    "/assets/vehicles/garage/toyota-alphard-2025" + (lowQuality ? "-lite" : "") + ".glb",
  );
  const bytes = await readFile(new URL("../public" + path, import.meta.url));
  const { scene } = await loader.parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    "",
  );
  const bounds = (object) => new Box3().setFromObject(object, true);

  test(path + " aligns all four tyres, brakes, door pivots and passenger seats", () => {
    const car = makeCar(scene, model, stock);
    car.root.updateMatrixWorld(true);
    const size = bounds(car.root).getSize(new Vector3());
    assert(Math.abs(size.z - spec.size[2]) < 0.01);
    assert(Math.abs(size.y - spec.size[1]) < 0.01);
    assert.equal(car.wheels.length, 4);
    const plates = bounds(car.root.getObjectByName("gt-body-plate"));
    assert(plates.max.z > 2.3 && plates.min.z < -2.3);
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
      assert.deepEqual(car.doors[i].position.toArray(), seat.hinge);
      assert.equal(Math.sign(seat.door[0]), Math.sign(seat.cushion[0]));
      assert.equal(Math.sign(seat.hinge[0]), Math.sign(seat.cushion[0]));
      assert.equal(Boolean(seat.slide), i >= 2);
      const pose = { x: 0, y: 0, z: 0, yaw: 0, speed: 0 };
      const occupant = { seat: i, connectionId: "rider", status: "active" };
      const ride = { model, pose, occupants: [occupant] };
      const seated = rideSeatPose(ride, pose, "rider");
      const raised = rideSeatPose({ ...ride, tuning: { height: 8 } }, pose, "rider");
      assert.equal(seated.x, seat.cushion[0]);
      assert.equal(seated.z, seat.cushion[2]);
      assert(Math.abs(raised.y - seated.y - 0.08) < 1e-6);
    }
    car.dispose();
  });

  test(path + " keeps windows attached as front doors swing and rear doors slide", () => {
    const car = makeCar(scene, model, stock);
    car.root.updateMatrixWorld(true);
    const glass = car.doors.map((d, i) =>
      d.getObjectByName(d.name + (i < 2 ? "-glass" : "-privacy")),
    );
    const center = (m) => bounds(m).getCenter(new Vector3());
    const closed = glass.map(center);
    for (const [i, door] of car.doors.entries()) {
      const seat = spec.seats[i];
      const side = Math.sign(seat.hinge[0]);
      const occupant = {
        seat: i,
        transition: { phase: "entering", startedAt: 0, durationMs: 1000 },
      };
      if (seat.slide) {
        slideDoor(door.position, seat.slide, occupant, 80);
        assert(side * (door.position.x - seat.hinge[0]) > 0);
        assert.equal(door.position.z, seat.hinge[2]);
        door.position.set(...seat.hinge);
        slideDoor(door.position, seat.slide, occupant, 500);
        assert(door.position.z < seat.door[2] - 0.34);
        assert.equal(door.rotation.y, 0);
      } else {
        door.rotation.y = -side * doorAngle(occupant, 500);
      }
      car.root.updateMatrixWorld(true);
      checkBoardingSpace(door, seat);
      for (const [j, pane] of glass.entries()) {
        const delta = center(pane).sub(closed[j]);
        if (i !== j) assert(delta.length() < 1e-5);
        else if (seat.slide) assert(delta.z < -1 && side * delta.x > 0.2);
        else assert(delta.x * side > 0.35);
      }
      door.position.set(...seat.hinge);
      door.rotation.y = 0;
      occupant.transition.phase = "exiting";
      if (seat.slide) slideDoor(door.position, seat.slide, occupant, 1000);
      assert.deepEqual(door.position.toArray(), seat.hinge);
      car.root.updateMatrixWorld(true);
    }
    car.dispose();
  });

  test(path + " maps old saves to pearl and keeps lamp controls when repainted", () => {
    const car = makeCar(scene, model, stock);
    const lamps = { front: new MeshStandardMaterial(), rear: new MeshStandardMaterial() };
    const blue = makeCar(scene, model, "#3176c9", lamps);
    for (const prefix of ["gt-body", ...car.doors.map((d) => d.name)]) {
      const name = prefix + "-paint";
      assert.equal(car.root.getObjectByName(name).material.color.getHexString(), "f4f3ee");
      assert.equal(blue.root.getObjectByName(name).material.color.getHexString(), "3176c9");
    }
    assert.equal(blue.root.getObjectByName("gt-body-led").material, lamps.front);
    assert.equal(blue.root.getObjectByName("gt-body-stop").material, lamps.rear);
    blue.dispose();
    car.dispose();
    lamps.front.dispose();
    lamps.rear.dispose();
  });
}
