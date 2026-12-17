import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { Box3, Line3, MeshStandardMaterial, Texture, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { carPath, makeCar } from "../src/game/assets/cars/car.ts";
import { VEHICLE_DEFINITIONS } from "../src/game/vehicles/definitions.ts";
import { doorAngle } from "../src/game/vehicles/model.ts";

const model = "baja-ev";
const spec = VEHICLE_DEFINITIONS[model];
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
loader.register(() => ({ name: "textureSlots", loadTexture: async () => new Texture() }));
const bounds = (node) => new Box3().setFromObject(node, true);

for (const lite of [false, true]) {
  const path = carPath(model, lite);
  test(
    path + " mounts the Mazda wheels, lamps and four hinged doors for a Baja EV owner",
    async () => {
      assert.equal(
        path,
        "/assets/vehicles/garage/mazda-3-hatchback-2020" + (lite ? "-lite" : "") + ".glb",
      );
      const bytes = await readFile(new URL("../public" + path, import.meta.url));
      const { scene } = await loader.parseAsync(
        bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
        "",
      );
      const lamps = { front: new MeshStandardMaterial(), rear: new MeshStandardMaterial() };
      const car = makeCar(scene, model, "#b1b5b8", lamps);
      const find = (name) => car.root.getObjectByName("gt-body-" + name);
      car.root.updateMatrixWorld(true);
      const size = bounds(car.root).getSize(new Vector3());
      assert(Math.abs(size.z - spec.size[2]) < 0.01);
      assert(Math.abs(size.y - spec.size[1]) < 0.01);
      assert.equal(find("paint").material.color.getHexString(), "bf0c02");
      assert.equal(find("led").material, lamps.front);
      assert.equal(find("stop").material, lamps.rear);
      assert(bounds(find("led")).min.z > 2);
      assert(bounds(find("stop")).max.z < -1.8);
      assert.equal(car.wheels.length, 4);
      assert.equal(car.doors.length, 4);
      assert(Math.abs(spec.wheels[0][0]) < Math.abs(spec.wheels[1][0]));
      assert(spec.seats[0].cushion[0] > 0);
      for (const [i, wheel] of car.wheels.entries()) {
        const tyre = bounds(wheel.getObjectByName(wheel.name + "-rubber"));
        assert(Math.abs(tyre.min.y) < 0.003);
        assert(tyre.getCenter(new Vector3()).distanceTo(new Vector3(...spec.wheels[i])) < 0.003);
        assert(car.calipers[i].position.equals(wheel.position));
        const seat = spec.seats[i],
          door = car.doors[i];
        assert.deepEqual(door.position.toArray(), seat.hinge);
        const glass = door.getObjectByName(door.name + (i < 2 ? "-glass" : "-privacy"));
        const closed = bounds(glass).getCenter(new Vector3());
        const side = Math.sign(seat.cushion[0]);
        door.rotation.y =
          -side *
          doorAngle(
            { seat: i, transition: { phase: "entering", startedAt: 0, durationMs: 1000 } },
            500,
          );
        car.root.updateMatrixWorld(true);
        assert((bounds(glass).getCenter(new Vector3()).x - closed.x) * side > 0.35);
        // Check the path to the cushion against both the door skin and the interior armrest.
        const path = new Line3(
          new Vector3(...seat.door).setY(0),
          new Vector3(...seat.cushion).setY(0),
        );
        const vertex = new Vector3(),
          near = new Vector3();
        let clearance = Infinity;
        door.traverse((part) => {
          if (!part.isMesh) return;
          const positions = part.geometry.attributes.position;
          for (let j = 0; j < positions.count; j++) {
            vertex.fromBufferAttribute(positions, j).applyMatrix4(part.matrixWorld).setY(0);
            path.closestPointToPoint(vertex, true, near);
            clearance = Math.min(clearance, vertex.distanceTo(near));
          }
        });
        assert(clearance > 0.34, door.name + " boarding clearance " + clearance);
        door.rotation.y = 0;
      }
      car.dispose();
      lamps.front.dispose();
      lamps.rear.dispose();
    },
  );
}
