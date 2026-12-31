import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import RAPIER from "@dimforge/rapier3d-compat";
import { tollRails } from "../src/game/bromo/guardrail.ts";
import { pakisLink } from "../src/game/touring/model.ts";
import { atPost, canTraverse, elevation, routes, setHeightData } from "../src/game/bromo/model.ts";
import { VEHICLE_DEFINITIONS } from "../src/game/vehicles/definitions.ts";

setHeightData(readFileSync(new URL("../public/assets/bromo/height.bin", import.meta.url)).buffer);

test("every vehicle meets a visible rail on the toll road before the invisible limit", async () => {
  await RAPIER.init();
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  for (const { beam, vertices, indices } of tollRails()) {
    world.createCollider(RAPIER.ColliderDesc.trimesh(vertices, indices));
    beam.dispose();
  }
  world.step();
  const road = routes.malang;
  const openings = new Set();
  for (const model of ["car", "cung-raptor", "sport-bike"]) {
    const { half, centerY } = VEHICLE_DEFINITIONS[model].collision;
    const shape = new RAPIER.Cuboid(...half);
    for (let i = 12; i < road.length - 1; i++) {
      const [x, z] = road[i],
        [a, b] = road[i - 1],
        [p, q] = road[i + 1];
      if (atPost(x, z)) break;
      const yaw = Math.atan2(p - a, q - b);
      const rotation = { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) };
      for (const side of [-1, 1]) {
        const nx = side * Math.cos(yaw),
          nz = -side * Math.sin(yaw);
        const lane = z > 2300 ? 7 : 2.4;
        const at = { x: x + lane * nx, z: z + lane * nz };
        at.y = elevation(at.x, at.z) + centerY;
        assert.equal(
          world.intersectionWithShape(at, rotation, shape),
          null,
          `${model}: lane ${side} blocked at ${i}`,
        );
        const hit = world.castShape(at, rotation, { x: nx, y: 0, z: nz }, shape, 0.08, 8, false);
        // The rail opens where the touring road from Malang joins.
        if (!hit && [6, 10].every((d) => pakisLink(x + d * nx, z + d * nz))) {
          openings.add(i);
          continue;
        }
        assert.ok(hit, `${model}: no rail ${side} at ${i}`);
        const reach = lane + hit.time_of_impact + half[0];
        assert.ok(
          canTraverse(x + reach * nx, z + reach * nz, { model, personal: true }),
          `${model}: limit before the rail ${side} at ${i}`,
        );
      }
    }
  }
  assert.ok(openings.size > 0 && openings.size <= 4, `junction opening ${[...openings]}`);
  world.free();
});
