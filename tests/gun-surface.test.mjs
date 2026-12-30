import test from "node:test";
import assert from "node:assert/strict";
import { BoxGeometry, BufferAttribute, Matrix4, PlaneGeometry } from "three";
import { existsSync, readFileSync } from "node:fs";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { markSurfaces, modelOf, setCover } from "../src/game/arena/surface.ts";
import { arenaMessage, useArena } from "../src/game/arena/store.ts";
import { fields, gunMaps } from "../relay/arena-world.mjs";

function painted(geometry, color) {
  const count = geometry.getAttribute("position").count;
  const data = Float32Array.from({ length: count * 3 }, (_, i) => color[i % 3]);
  return geometry.setAttribute("color", new BufferAttribute(data, 3));
}
const kinds = (geometry) => [...new Set(geometry.getAttribute("surface").array)];

test("a gun map takes its materials from the colliders", () => {
  const bus = fields.downtown.boxes.find((b) => b.kind === "bus");
  const place = new Matrix4().makeTranslation(bus.x, bus.h / 2 + 0.2, bus.z);
  const shape = () => new BoxGeometry(bus.w, bus.h, bus.d);
  const body = painted(shape(), [0.5, 0.1, 0.1]);
  markSurfaces(body, place, "downtown");
  assert.deepEqual(kinds(body), [2], "a bus is metal");
  const window = painted(shape(), [0.013, 0.024, 0.038]);
  markSurfaces(window, place, "downtown");
  assert.deepEqual(kinds(window), [6], "dark blue is glass");
  const road = painted(new PlaneGeometry(4, 4).rotateX(-Math.PI / 2), [0.1, 0.1, 0.1]);
  markSurfaces(road, new Matrix4(), "downtown");
  assert.deepEqual(kinds(road), [1], "the road is asphalt");
});

test("every map a room can pick has a model, at every team size", () => {
  for (const { id } of gunMaps)
    for (const size of [0, 1, 2, 3, 4, 5])
      assert.ok(existsSync("public" + modelOf(id, size).split("?")[0]), id + size);
});

test("Red Rock keeps its static mesh and drops exactly the sections absent from the snapshot", async () => {
  const field = "redrock";
  const file = readFileSync("public" + modelOf(field).split("?")[0]);
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const { scene } = await loader.parseAsync(
    file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength),
    "",
  );
  scene.updateMatrixWorld(true);
  const meshes = [];
  scene.traverse((o) => {
    if (o.isMesh) meshes.push(o);
  });
  assert.equal(meshes.length, 1);
  const [mesh] = meshes,
    g = mesh.geometry;
  const { boxes } = fields[field];
  const ids = boxes.flatMap((b, i) => (["pier", "masonry", "lintel"].includes(b.kind) ? [i] : []));
  const uv = g.attributes.uv;
  const parts = () => {
    const seen = new Set();
    for (let i = 0; i < g.drawRange.count; i += 3)
      seen.add(Math.round(uv.getX(g.index.getX(i)) * 256) - 1);
    return seen;
  };
  markSurfaces(g, mesh.matrixWorld, field);
  assert.equal(g.drawRange.count, g.index.count);
  assert.deepEqual(parts(), new Set([-1, ...ids]));
  function snapshot(broken) {
    const room = { field, gun: true, phase: "play", broken };
    arenaMessage({ room });
    return useArena.getState().data.room.map;
  }
  const broken = ids.slice(0, 3);
  const map = snapshot(broken);
  assert.equal(snapshot([...broken]), map);
  for (const id of broken) assert.ok(!map.boxes.includes(boxes[id]));
  setCover(g, broken);
  assert.deepEqual(parts(), new Set([-1, ...ids.slice(3)]));
  setCover(g, ids);
  assert.deepEqual(parts(), new Set([-1]));
  assert.equal(snapshot(undefined), fields.redrock);
  setCover(g);
  assert.equal(g.drawRange.count, g.index.count);
  assert.deepEqual(parts(), new Set([-1, ...ids]));
  arenaMessage(null);
});
