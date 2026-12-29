import assert from "node:assert/strict";
import test from "node:test";
import { BoxGeometry, Group, Matrix4, Mesh, MeshStandardMaterial, Vector3 } from "three";
import { rearCabView } from "../src/game/player/chase-camera.ts";
import { batchWheels } from "../src/game/assets/cars/wheel-batches.ts";
import { fixedCityBounds, updateVisible } from "../src/game/world/visual-matrices.ts";

test("four wheels share hardware while steering, travel and brake rotation stay independent", () => {
  const car = new Group();
  const geometry = new BoxGeometry();
  const material = new MeshStandardMaterial();
  const pivots = Array.from({ length: 4 }, (_, i) => {
    const pivot = new Group();
    pivot.position.set(i % 2 ? -1 : 1, 0.4, i < 2 ? -1.5 : 1.5);
    pivot.scale.set(1, 1 + i / 10, 1 + i / 10);
    const mount = new Group();
    if (i % 2) mount.rotation.y = Math.PI;
    const rim = new Mesh(geometry, material);
    rim.position.set(0.05, 0.03, 0);
    const tire = new Mesh(geometry, material);
    tire.name = "gt-wheel-" + i + "-rubber";
    mount.add(rim);
    pivot.add(mount, tire);
    car.add(pivot);
    return pivot;
  });
  const brakes = pivots.map((p) => {
    const joint = new Group();
    joint.position.copy(p.position);
    joint.add(new Mesh(geometry, material));
    car.add(joint);
    return joint;
  });
  const batches = batchWheels([...pivots, ...brakes]);
  const meshes = car.children.filter((o) => o.isInstancedMesh);
  assert.equal(meshes.length, 1);
  assert.equal(meshes[0].count, 8);
  pivots[2].rotation.set(1.3, 0.4, 0);
  pivots[2].position.y += 0.15;
  brakes[2].rotation.y = 0.4;
  batches.update();
  car.updateMatrixWorld();
  const instance = new Matrix4();
  const parts = [
    ...pivots.map((p) => p.children[0].children[0]),
    ...brakes.map((b) => b.children[0]),
  ];
  for (const [i, part] of parts.entries()) {
    meshes[0].getMatrixAt(i, instance);
    assert.equal(part.visible, false);
    assert.ok(instance.elements.every((x, j) => Math.abs(x - part.matrixWorld.elements[j]) < 1e-6));
  }
  assert.ok(pivots.every((p) => p.children[1].visible));
  batches.dispose();
  assert.ok(parts.every((part) => part.visible));
  assert.equal(car.children.length, 8);
});

test("fixed collider matrices follow a moved parent and hidden levels refresh on reveal", () => {
  const parent = new Group();
  const body = new Group();
  body.updateMatrixWorld = fixedCityBounds.updateMatrixWorld;
  const child = new Group();
  child.position.x = 2;
  body.add(child);
  parent.add(body);
  let updates = 0;
  child.updateMatrix = () => {
    updates++;
    Group.prototype.updateMatrix.call(child);
  };
  parent.updateMatrixWorld();
  parent.updateMatrixWorld();
  assert.equal(updates, 1);
  // A fixed Rapier body under a rotated station can retain a small local offset.
  body.matrix.makeTranslation(1e-7, 0, 0);
  body.matrixWorldNeedsUpdate = true;
  parent.updateMatrixWorld();
  parent.updateMatrixWorld();
  assert.equal(updates, 2);
  parent.position.x = 4;
  parent.updateMatrixWorld();
  assert.equal(child.matrixWorld.elements[12], 6 + 1e-7);
  const level = new Group();
  level.updateMatrixWorld = updateVisible;
  level.visible = false;
  level.add(child);
  parent.add(level);
  parent.position.x = 7;
  parent.updateMatrixWorld();
  assert.equal(updates, 3);
  level.visible = true;
  parent.updateMatrixWorld();
  assert.equal(child.matrixWorld.elements[12], 9);
});

test("rear chase optimisation excludes low angles, side views, close cameras and open vehicles", () => {
  const pose = { x: -29.8, y: 0, z: 15.13, yaw: Math.PI / 2 };
  const eye = new Vector3(-37.96, 3.42, 15.09);
  assert.ok(rearCabView("cung-raptor", eye, pose));
  for (const model of [
    "convertible",
    "cung-velocity",
    "bromo-jeep",
    "motorcycle",
    "viar",
    "bajaj",
  ]) {
    assert.equal(rearCabView(model, eye, pose), false);
  }
  for (const position of [
    [-25, 4, 15],
    [-38, 2, 15],
    [-33, 4, 15],
    [-30, 4, 25],
  ]) {
    assert.equal(rearCabView("cung-raptor", new Vector3(...position), pose), false);
  }
});
