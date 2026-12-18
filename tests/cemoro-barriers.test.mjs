import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import RAPIER from "@dimforge/rapier3d-compat";
import { cemoroBarriers } from "../src/game/bromo/cemoro-barriers.ts";
import { elevation, pavedFrom, routes, setHeightData } from "../src/game/bromo/model.ts";
import { VEHICLE_DEFINITIONS } from "../src/game/vehicles/definitions.ts";

setHeightData(readFileSync(new URL("../public/assets/bromo/height.bin", import.meta.url)).buffer);
const route = routes.cemoro;
const rotation = (yaw) => ({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) });

test("Cemoro Lawang rails catch a departing car without closing either lane or the ticket booth", async () => {
  await RAPIER.init();
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  const { beam, pad, vertices, indices } = cemoroBarriers();
  world.createCollider(RAPIER.ColliderDesc.trimesh(vertices, indices));
  world.step();
  for (const model of ["bromo-jeep", "cung-raptor"]) {
    const { half, centerY } = VEHICLE_DEFINITIONS[model].collision;
    const car = new RAPIER.Cuboid(...half);
    const position = (x, z) => ({ x, y: elevation(x, z) + centerY, z });
    for (let i = pavedFrom.cemoro; i < route.length; i++) {
      const [x, z] = route[i],
        [a, b] = route[i - 1],
        [p, q] = route[i + 1] ?? route[i];
      const yaw = Math.atan2(p - a, q - b),
        dx = Math.cos(yaw),
        dz = -Math.sin(yaw);
      for (const side of [-1, 1]) {
        const pos = position(x + side * 1.45 * dx, z + side * 1.45 * dz);
        assert.equal(
          world.intersectionWithShape(pos, rotation(yaw), car),
          null,
          `${model}, lane ${side}, node ${i}`,
        );
      }
      if (i < 47 || i > 127) continue;
      const hit = world.castShape(
        position(x, z),
        rotation(yaw),
        { x: dx, y: 0, z: dz },
        car,
        0.08,
        7,
        false,
      );
      if (i <= 122) {
        assert.ok(
          hit && hit.time_of_impact > 2.4 && hit.time_of_impact < 4,
          `missing rail at ${i}`,
        );
      } else {
        assert.equal(hit, null, `gate access blocked at ${i}`);
      }
    }
    // Both vehicles can turn through a full parking-speed circle at the in-game end.
    const [x, z] = route.at(-1);
    for (let i = 0; i < 36; i++) {
      const yaw = (Math.PI * i) / 18;
      assert.equal(
        world.intersectionWithShape(
          position(x + 5.5 * Math.cos(yaw), z - 5.5 * Math.sin(yaw)),
          rotation(yaw),
          car,
        ),
        null,
      );
    }
    const [a, b] = route.at(-2),
      yaw = Math.atan2(x - a, z - b);
    const hit = world.castShape(
      position(x, z),
      rotation(yaw),
      { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) },
      car,
      0.08,
      10,
      false,
    );
    assert.ok(hit && hit.time_of_impact > 5, "far edge of turning bay");
  }
  world.free();
  beam.dispose();
  pad.dispose();
});
