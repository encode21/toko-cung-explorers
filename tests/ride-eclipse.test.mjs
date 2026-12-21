import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { Box3, Group, MeshStandardMaterial, Raycaster, Texture, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { carPath, makeCar } from "../src/game/assets/cars/car.ts";
import { attachSteeringWheel, COLUMNS } from "../src/game/assets/cars/steering-wheel.ts";
import { SHOWROOM_MODELS } from "../src/game/showroom/models.ts";
import { visualDefinition, VEHICLE_DEFINITIONS } from "../src/game/vehicles/definitions.ts";
import { bodyPartsFor, rimPath, GSX_ROBOCAR, STOCK_TUNING } from "../src/game/vehicles/tuning.ts";
import { crumple } from "../src/game/vehicles/crumple.ts";
import { thumbnailKey } from "../src/game/vehicles/thumbnails.ts";

const model = "cung-eclipse-gsx";
const stock = SHOWROOM_MODELS[model].color;
const bodyKit = GSX_ROBOCAR.bit;
const bounds = (object) => new Box3().setFromObject(object, true);
async function load(path) {
  const bytes = await readFile(new URL("../public" + path, import.meta.url));
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  loader.register(() => ({ name: "textureSlots", loadTexture: async () => new Texture() }));
  return (
    await loader.parseAsync(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
      "",
    )
  ).scene;
}

test("Robocar replaces only the Eclipse GSX shell and keeps both seat definitions", () => {
  assert.deepEqual(bodyPartsFor(model), [GSX_ROBOCAR]);
  assert.equal(bodyKit, 1);
  assert.deepEqual(bodyPartsFor("cung-eclipse"), []);
  assert.equal(carPath("sport", false, bodyKit), carPath("sport", false));
  assert.equal(carPath(model, false, 0), carPath(model, false));
  assert.equal(carPath(model, false, 2), carPath(model, false));
  const appearance = { model, color: stock };
  assert.notEqual(
    thumbnailKey(appearance),
    thumbnailKey({ ...appearance, tuning: { ...STOCK_TUNING, bodyKit } }),
  );
  assert.equal(visualDefinition(model, 0), VEHICLE_DEFINITIONS[model]);
  assert.equal(visualDefinition(model, 1).seats, VEHICLE_DEFINITIONS[model].seats);
});

for (const lite of [false, true]) {
  test(
    "GSX and Robocar share the donor cabin and accept the same wheels " +
      (lite ? "(lite)" : "(full)"),
    async (t) => {
      const source = await load(rimPath("work-meister"));
      const stockParts = new Map();
      for (const bodyKit of [0, GSX_ROBOCAR.bit]) {
        const path = carPath(model, lite, bodyKit);
        assert.ok(
          path
            .split("?")[0]
            .endsWith(
              "mitsubishi-eclipse-" + (bodyKit ? "robocar" : "gsx") + (lite ? "-lite.glb" : ".glb"),
            ),
        );
        const scene = await load(path);
        const spec = visualDefinition(model, bodyKit);
        const lamps = { front: new MeshStandardMaterial(), rear: new MeshStandardMaterial() };
        const car = makeCar(scene, model, stock, lamps, stock, { model, bodyKit });
        t.after(() => {
          car.dispose();
          lamps.front.dispose();
          lamps.rear.dispose();
        });
        car.root.updateMatrixWorld(true);
        const get = (name) => car.root.getObjectByName("gt-body-" + name);
        const size = bounds(car.root).getSize(new Vector3());
        assert(size.distanceTo(new Vector3(...spec.size)) < 0.008, String(size.toArray()));
        assert.equal(!!get("paint").material.map, !!bodyKit);
        assert.equal(get("led").material, lamps.front);
        assert.equal(get("stop").material, lamps.rear);
        function verifyStockPart(mesh) {
          const name = mesh.name;
          assert(mesh?.geometry.index.count > 0, name);
          if (!bodyKit) stockParts.set(name, mesh.geometry);
          else {
            const original = stockParts.get(name);
            assert.equal(mesh.geometry.index.count, original.index.count);
            const positions = mesh.geometry.attributes.position,
              base = original.attributes.position;
            assert.equal(positions.count, base.count);
            for (let i = 0; i < positions.count; i++) {
              assert(
                Math.abs(positions.getX(i) - base.getX(i)) < 0.001 &&
                  Math.abs(positions.getY(i) - base.getY(i)) < 0.001 &&
                  Math.abs(positions.getZ(i) - base.getZ(i)) < 0.001,
                name,
              );
            }
          }
        }
        for (const name of ["interior", "grips", "carbon", "display", "nos"])
          verifyStockPart(get("gsx-" + name));
        const wheel = new Group();
        const detach = attachSteeringWheel(car.root, wheel, COLUMNS[model]);
        assert(wheel.children.some((m) => m.material.name === "gsx-grips"));
        detach();
        // Both Robocar foot plates must cover the GSX transmission tunnel.
        for (const side of [-1, 1])
          for (const z of [0.32, 0.47, 0.54, 0.65]) {
            const down = new Raycaster(
              new Vector3(side * 0.35, 0.33, z),
              new Vector3(0, -1, 0),
              0,
              0.24,
            );
            assert.equal(down.intersectObject(car.root)[0]?.object.name, "gt-body-grille7");
          }
        assert.equal(car.doors.length, 2);
        for (const [i, door] of car.doors.entries()) {
          const side = Math.sign(door.position.x);
          assert.deepEqual(door.position.toArray(), spec.seats[i].hinge);
          for (const part of ["gsx-interior", "paint", "glass"])
            assert(door.getObjectByName(door.name + "-" + part), part);
          // Each original shell, bezel and glass still pivot with their own door.
          for (const part of ["mirror-shell", "mirror-trim", "mirror"])
            verifyStockPart(door.getObjectByName(door.name + "-" + part));
          const housing = door.getObjectByName(door.name + "-mirror-shell");
          assert.equal(
            "#" + housing.material.color.getHexString(),
            bodyKit ? GSX_ROBOCAR.color : stock,
          );
          assert.equal(housing.material.map, null);
          if (bodyKit) {
            assert(!door.getObjectByName(door.name + "-mirror-gasket"));
            const seal = door.getObjectByName(door.name + "-mirror-return");
            assert.equal(seal.material, housing.material);
            // The corner behind the GSX mount must be window glass, clear of the Robocar plate.
            const corner = new Raycaster(
              new Vector3(side * 0.897, 1.08, 0.54),
              new Vector3(-side, 0, 0),
              0,
              0.097,
            );
            assert.equal(corner.intersectObject(door)[0]?.object.name, door.name + "-glass");
            assert(bounds(seal).intersectsBox(bounds(housing)));
            assert(
              bounds(seal).intersectsBox(bounds(door.getObjectByName(door.name + "-gsx-colour"))),
            );
            assert(!door.getObjectByName(door.name + "-carbon"));
          }
          const probe = new Raycaster(
            new Vector3(side * 1.4, 0.72, -0.175),
            new Vector3(-side, 0, 0),
            0,
            0.71,
          );
          assert(probe.intersectObject(car.root).length > 0);
          door.rotation.y = -side * 1.05;
          door.updateMatrixWorld(true);
          assert.deepEqual(
            probe.intersectObject(car.root).map((h) => h.object.name),
            [],
          );
        }
        const mod = makeCar(scene, model, "#1276bf", undefined, stock, { model, bodyKit, source });
        t.after(() => mod.dispose());
        assert.equal(
          mod.root.getObjectByName("gt-body-paint").material.color.getHexString(),
          "1276bf",
        );
        for (const door of mod.doors)
          assert.equal(
            door.getObjectByName(door.name + "-mirror-shell").material.color.getHexString(),
            "1276bf",
          );
        if (bodyKit) {
          const panel = mod.root.getObjectByName("gt-body-paint");
          const finish = panel.material;
          assert.equal(finish.map, get("paint").material.map);
          const restore = crumple(mod.root, spec, { x: 0, z: 1, power: 0.1 });
          const shader = {
            uniforms: {},
            fragmentShader: "#include <map_fragment>\n#include <opaque_fragment>",
            vertexShader: "#include <project_vertex>",
          };
          panel.material.onBeforeCompile(shader);
          assert.match(shader.fragmentShader, /paintMask/);
          assert.match(shader.fragmentShader, /scratch/);
          restore();
          assert.equal(panel.material, finish);
        }
        assert.equal(mod.wheels.length, 4);
        for (const [i, w] of mod.wheels.entries()) {
          assert.deepEqual(w.position.toArray(), spec.wheels[i]);
          assert(w.position.equals(mod.calipers[i].position));
          assert(!w.getObjectByName(w.name + "-rim"));
          assert(w.getObjectByName("workshop-rim"));
          const tire = bounds(w.getObjectByName(w.name + "-rubber"));
          assert(Math.abs(tire.min.y) < 0.002);
          assert(tire.getCenter(new Vector3()).distanceTo(w.position) < 0.004);
          assert(car.wheels[i].getObjectByName(w.name + "-rim"));
        }
      }
    },
  );
}
