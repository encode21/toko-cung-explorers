import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import RAPIER from "@dimforge/rapier3d-compat";
import { Matrix4, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { waterAt } from "../src/game/swimming/model.ts";
import { islets, seaAt, SEA_LIMIT, SEA_Y } from "../src/game/touring/coast.ts";
import { paths, tourFootRecovery, tourRegion, touringAmbience } from "../src/game/touring/model.ts";
import { growFoliage, inFoliage } from "../src/game/world/foliage-contact.ts";

const FEET = 0.83;
const toward = (s, d) => [s.x + s.u * d, s.z + s.v * d];

test("swimmers cross from the beach to every islet without being sent back", () => {
  for (const s of islets) {
    let swam = 0;
    for (let d = s.distance - 20; d > s.edge; d -= 1) {
      const [x, z] = toward(s, d);
      const sea = seaAt(x, z),
        water = waterAt(x, z);
      assert.ok(tourRegion(x, z) && touringAmbience(x, z) === "coast");
      if (sea)
        assert.equal(tourFootRecovery(x, (water ? SEA_Y - 1 : sea.floor) + FEET, z), undefined);
      if (water) {
        assert.equal(water.surface, SEA_Y);
        swam++;
      }
    }
    assert.ok(swam > 40, `${s.id} is surrounded by water`);
  }
});

test("the sandbank climbs gently from the water onto each islet's rock", async () => {
  await RAPIER.init();
  const file = readFileSync(new URL("../public/assets/touring/daerah.glb", import.meta.url));
  const { scene } = await new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength), "");
  const world = new RAPIER.World({ x: 0, y: 0, z: 0 });
  const v = new Vector3();
  for (const s of islets) {
    const mesh = scene.getObjectByName(`GEO-Pulau${s.id}`);
    const at = new Matrix4().makeTranslation(s.x, SEA_Y, s.z).multiply(mesh.matrix);
    const from = mesh.geometry.getAttribute("position");
    const points = new Float32Array(from.count * 3);
    for (let i = 0; i < from.count; i++)
      v.fromBufferAttribute(from, i)
        .applyMatrix4(at)
        .toArray(points, i * 3);
    world.createCollider(
      RAPIER.ColliderDesc.trimesh(points, new Uint32Array(mesh.geometry.index.array)),
    );
  }
  world.step();
  // The terrain mesh samples the sand every 4 m.
  const sand = (x, z) => {
    const u = Math.floor(x / 4) * 4,
      w = Math.floor(z / 4) * 4,
      a = (x - u) / 4,
      b = (z - w) / 4;
    const h = (p, q) => seaAt(p, q)?.floor ?? -Infinity;
    return (
      (h(u, w) * (1 - a) + h(u + 4, w) * a) * (1 - b) +
      (h(u, w + 4) * (1 - a) + h(u + 4, w + 4) * a) * b
    );
  };
  for (const s of islets) {
    let last;
    for (let d = s.edge + 14; d > s.edge - 10; d -= 0.5) {
      const [x, z] = toward(s, d);
      const hit = world.castRay(new RAPIER.Ray({ x, y: 60, z }, { x: 0, y: -1, z: 0 }), 60, true);
      const ground = Math.max(sand(x, z), hit ? 60 - hit.timeOfImpact : -Infinity);
      if (last !== undefined)
        assert.ok(ground - last < 0.42, `${s.id} step ${(ground - last).toFixed(2)} at ${d}`);
      last = ground;
    }
    assert.ok(last > SEA_Y + 3.5, "ends on top");
  }
  world.free();
});

test("the edge of the sea turns swimmers back one metre and never to the road", () => {
  const s = islets[2];
  let edge;
  for (let d = 0; !edge; d -= 1) {
    const [x, z] = toward(s, d);
    edge = tourFootRecovery(x, SEA_Y - 1 + FEET, z) && [x, z];
    assert.ok(d > -SEA_LIMIT);
  }
  const back = tourFootRecovery(edge[0], SEA_Y - 1 + FEET, edge[1]);
  assert.ok(Math.abs(Math.hypot(back[0] - edge[0], back[2] - edge[1]) - 1) < 1e-6);
  assert.ok(Math.abs(back[1] - (SEA_Y - 1)) < 1e-6);
  // Walkers may explore the land side too. Only a fall through the ground recovers.
  const [x, y, z] = paths.coast[600];
  const [u, , w] = paths.coast[601];
  const l = Math.hypot(u - x, w - z);
  const inland = [x + (44 * (w - z)) / l, z - (44 * (u - x)) / l];
  assert.equal(seaAt(...inland), undefined);
  assert.equal(waterAt(...inland), null);
  assert.equal(tourFootRecovery(inland[0], y + FEET, inland[1]), undefined);
  assert.ok(tourFootRecovery(inland[0], y - 8, inland[1]));
});

test("plants rustle only at walking height and within their leaves", () => {
  const plant = { p: [10, 5, 10], s: [2, 1, 2], color: "#fff" };
  const clear = growFoliage([[plant]], 0.5);
  assert.ok(inFoliage(10.6, 5.2, 10));
  assert.ok(!inFoliage(11.4, 5.2, 10));
  assert.ok(!inFoliage(10, 12, 10));
  clear();
  assert.ok(!inFoliage(10, 5, 10));
});
