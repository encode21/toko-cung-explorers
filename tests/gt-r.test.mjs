import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { Box3, MeshStandardMaterial, Raycaster, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { makeCar, CAR_ASSETS } from "../src/game/assets/cars/car.ts";
import { VEHICLE_DEFINITIONS } from "../src/game/vehicles/definitions.ts";

const spec = VEHICLE_DEFINITIONS.sport;

const file = await readFile(new URL("../public" + CAR_ASSETS.sport, import.meta.url));
// Node has no bitmap loader. Exercise the actual compressed meshes and material
// slots here. The browser fixture loads the textures as well.
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
for (const name of ["textureSlots", "EXT_texture_webp"])
  loader.register(() => ({ name, loadTexture: async () => null }));
const { scene } = await loader.parseAsync(
  file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength),
  "",
);
const stock = "#1847b8";

test("GT-R R34 keeps its low windshield and headroom above both seats", () => {
  const car = makeCar(scene, "sport", stock);
  car.root.updateMatrixWorld(true);
  const glass = car.root.getObjectByName("gt-body-glass");
  const attr = glass.geometry.attributes.position;
  const points = Array.from({ length: attr.count }, (_, i) =>
    glass.localToWorld(new Vector3().fromBufferAttribute(attr, i)),
  )
    .filter((p) => p.z > 0)
    .sort((a, b) => a.y - b.y);
  const rise = points.at(-1).y - points[0].y;
  const run = new Box3().setFromPoints(points).getSize(new Vector3()).z;
  assert(rise > 0.44 && rise < 0.51 && run > 1.55 * rise);
  const panel = car.root.getObjectByName("gt-body-paint");
  for (const { cushion } of spec.seats) {
    const ray = new Raycaster(new Vector3(...cushion), new Vector3(0, 1, 0));
    const roof = ray.intersectObject(panel)[0];
    // Seated characters with the tallest hat reach 1.6 m.
    assert(roof && roof.point.y > 1.62 && roof.point.y <= spec.roof);
  }
  car.dispose();
});

test("GT-R R34 aligns the doors and tyres with the driving rig", () => {
  const car = makeCar(scene, "sport", stock);
  for (const parts of [car.wheels, car.calipers])
    for (const [i, part] of parts.entries())
      assert(part.position.distanceTo(new Vector3(...spec.wheels[i])) < 1e-6, part.name);
  assert.deepEqual(
    car.doors.map((d) => d.position.toArray()),
    spec.seats.map((s) => s.hinge),
  );
  for (const w of car.wheels) assert(Math.abs(new Box3().setFromObject(w, true).min.y) < 0.002);
  for (const [i, door] of car.doors.entries()) {
    const glass = door.getObjectByName("gt-door-" + i + "-glass");
    door.updateWorldMatrix(true, true);
    const before = new Box3().setFromObject(glass);
    door.rotation.y = -Math.sign(door.position.x) * 1.03;
    door.updateWorldMatrix(true, true);
    const after = new Box3().setFromObject(glass);
    assert(after.getCenter(new Vector3()).distanceTo(before.getCenter(new Vector3())) > 0.65);
    assert.equal(scene.getObjectByName(door.name).rotation.y, 0);
  }
  car.dispose();
});

test("the showroom shares the R34 mesh with player cars but keeps independent paint and lights", () => {
  const front = new MeshStandardMaterial(),
    rear = new MeshStandardMaterial();
  const a = makeCar(scene, "sport", stock, { front, rear }),
    b = makeCar(scene, "sport", "#bd1621");
  let draws = 0,
    triangles = 0;
  a.root.traverse((mesh) => {
    if (!mesh.isMesh) return;
    draws++;
    triangles += mesh.geometry.index.count / 3;
    assert.equal(mesh.geometry, b.root.getObjectByName(mesh.name).geometry);
    for (const attr of Object.values(mesh.geometry.attributes))
      assert(attr.array.every(Number.isFinite));
  });
  assert(draws <= 130 && triangles < 325000 && file.length < 4700000);
  assert(
    !a.root
      .getObjectByName("gt-body-paint")
      .material.color.equals(b.root.getObjectByName("gt-body-paint").material.color),
  );
  assert(
    a.root
      .getObjectByName("gt-body-carbon")
      .material.color.equals(b.root.getObjectByName("gt-body-carbon").material.color),
  );
  assert.equal(a.root.getObjectByName("gt-body-led").material, front);
  assert.equal(a.root.getObjectByName("gt-body-stop").material, rear);
  let disposed = 0;
  for (const m of [front, rear]) m.addEventListener("dispose", () => disposed++);
  a.dispose();
  b.dispose();
  assert.equal(disposed, 0);
  front.dispose();
  rear.dispose();
});
