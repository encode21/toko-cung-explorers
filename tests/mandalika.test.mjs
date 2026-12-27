import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import RAPIER from "@dimforge/rapier3d-compat";
import { PlaneGeometry, Vector3 } from "three";
import { meetBays, meetParking } from "../src/game/mandalika/racing.ts";
import {
  MX,
  MZ,
  GRID,
  MANDALIKA_DOCK,
  PIT_BAY,
  offshore,
  onCircuitLand,
  setCoastalGrid,
} from "../src/game/mandalika/model.ts";
import { access, circuit } from "../src/game/mandalika/track.ts";
import { circuitSurface, terrainTiles } from "../src/game/mandalika/surfaces.ts";
import { waterAt } from "../src/game/swimming/model.ts";
import { VEHICLE_DEFINITIONS } from "../src/game/vehicles/definitions.ts";
import { boundaryDepth } from "../src/game/vehicles/boundary.ts";

const data = readFileSync(new URL("../public/assets/mandalika/terrain.bin", import.meta.url));
setCoastalGrid(new Int16Array(data.buffer, data.byteOffset, data.byteLength / 2));

test("terrain tiles share normals and cover every quad once, including partial edges", () => {
  const grid = new PlaneGeometry(161, 87, 161, 87);
  const tiles = terrainTiles(grid);
  assert.ok(tiles.length > 1);
  const visited = new Set();
  const vertex = new Vector3();
  for (const tile of tiles) {
    assert.equal(tile.attributes.normal, grid.attributes.normal);
    assert.equal(tile.attributes.position, grid.attributes.position);
    const indices = tile.index.array;
    for (let i = 0; i < indices.length; i += 6) {
      const first = indices[i];
      const source = (first - Math.floor(first / 162)) * 6;
      assert.ok(!visited.has(source));
      visited.add(source);
      for (let j = 0; j < 6; j++) {
        assert.equal(indices[i + j], grid.index.array[source + j]);
        assert.ok(
          tile.boundingBox.containsPoint(
            vertex.fromBufferAttribute(tile.attributes.position, indices[i + j]),
          ),
        );
      }
    }
  }
  assert.equal(visited.size * 6, grid.index.count);
});

test("the dock crosses the bay waterline and the circuit stays inland", () => {
  assert.equal(data.byteLength, GRID.cols * GRID.rows * 4);
  const [x, , z] = MANDALIKA_DOCK.spawn;
  assert.ok(waterAt(x, z)?.depth > 1);
  assert.ok(!onCircuitLand(x, z));
  assert.ok(Math.abs(offshore(x, MZ + 175)) < 1);
  assert.equal(waterAt(x, MZ + 146), null);
  assert.ok(onCircuitLand(x, MZ + 146));
  const distance = Math.min(...circuit.map((p) => -offshore(MX + p.x, MZ + p.z)));
  assert.ok(distance > 80 && distance < 100);
  assert.equal(waterAt(MX, MZ - 250), null);
});

test("a car fits along the whole lap, the pit lane and the road from the pier", async () => {
  assert.ok(circuit[0].distanceTo(circuit.at(-1)) < 0.01);
  const length = circuit.slice(1).reduce((sum, p, i) => sum + p.distanceTo(circuit[i]), 0);
  assert.ok(length > 4290 && length < 4320);
  assert.ok(circuit.some((p) => p.distanceTo(access.at(-1)) < 3));
  await RAPIER.init();
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  const { walls, road } = circuitSurface();
  world.createCollider(
    RAPIER.ColliderDesc.trimesh(walls.getAttribute("position").array, walls.index.array),
  );
  const parked = VEHICLE_DEFINITIONS["cung-raptor"].collision;
  for (const { x } of meetParking(Array(56).fill({ model: "cung-raptor" }), 0)) {
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(...parked.half)
        .setTranslation(x, parked.centerY + 0.17, meetBays.z)
        .setRotation({ x: 0, y: Math.sin(meetBays.yaw / 2), z: 0, w: Math.cos(meetBays.yaw / 2) }),
    );
  }
  world.step();
  const { half, centerY } = VEHICLE_DEFINITIONS["cung-supra"].collision;
  const car = new RAPIER.Cuboid(...half);
  function hits(x, z, yaw) {
    return world.intersectionWithShape(
      { x, y: centerY, z },
      { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) },
      car,
    );
  }
  assert.ok(hits(0, -11, Math.PI / 2));
  const pit = Array.from({ length: 121 }, (_, i) => ({ x: -240 + i * 4, z: -20 }));
  const [bayX, , bayZ] = PIT_BAY.position;
  const workshop = [
    { x: bayX - MX, z: -20 },
    { x: bayX - MX, z: bayZ - MZ },
  ];
  for (const path of [circuit, access, pit, workshop]) {
    path.forEach(({ x, z }, i) => {
      const a = path[i - 1] ?? path[0],
        b = path[i + 1] ?? path.at(-1);
      const yaw = Math.atan2(b.x - a.x, b.z - a.z);
      assert.equal(hits(x, z, yaw), null, `wall at ${x},${z}`);
      assert.ok(
        boundaryDepth({ x: MX + x, z: MZ + z, yaw }, half, onCircuitLand) < 0,
        `off road at ${x},${z}`,
      );
    });
  }
  world.free();
  walls.dispose();
  road.dispose();
});
