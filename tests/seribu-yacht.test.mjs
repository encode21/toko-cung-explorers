import assert from "node:assert/strict";
import test from "node:test";
import { coastalCast } from "../src/game/fishing/coast.ts";
import { YACHT_DOCKS } from "../src/game/mountain/model.ts";
import { DECK_Y, SERIBU_DECK_PANELS, SERIBU_SEA, seribuFloorY } from "../src/game/seribu/model.ts";
import { SPEEDBOAT_BERTHS } from "../src/game/seribu/speedboat-docks.ts";
import { nearSeribuYacht } from "../src/game/seribu/yacht-dock.ts";

const yacht = YACHT_DOCKS.seribu;
const [x, y, z] = yacht.boarding;
const pier = SERIBU_DECK_PANELS.find(
  (d) => Math.abs(x - d.x) <= d.width / 2 && Math.abs(z - d.z) <= d.depth / 2,
);

test("Seribu yacht floats alongside a dry boarding ring separate from every speedboat", () => {
  assert.equal(y, DECK_Y);
  assert.ok(Math.abs(x - pier.x) + 0.85 <= pier.width / 2);
  assert.ok(Math.abs(z - pier.z) + 0.85 <= pier.depth / 2);
  for (const { boarding, radius } of SPEEDBOAT_BERTHS.seribu) {
    assert.ok(Math.hypot(x - boarding[0], z - boarding[2]) > yacht.radius + radius);
  }
  const [cx, surface, cz] = yacht.position;
  assert.equal(surface, SERIBU_SEA);
  assert.ok(Math.hypot(x - cx, z - cz) < 5);
  // Cover the full GLB (18.56 × 3.78 m at game scale), including bow and stern overhang.
  for (const end of [-9.28, 0, 9.28]) {
    for (const side of [-1.89, 1.89]) {
      const px = cx + end * Math.sin(yacht.yaw) + side * Math.cos(yacht.yaw);
      const pz = cz + end * Math.cos(yacht.yaw) - side * Math.sin(yacht.yaw);
      assert.ok(nearSeribuYacht(px, pz));
      assert.ok(surface - seribuFloorY(px, pz) > 1.1);
      assert.ok(pz < pier.z - pier.depth / 2);
    }
  }
});

test("fishing from both edges of the crosswalk keeps the line and float clear of the yacht", () => {
  for (let u = -pier.width / 2; u <= pier.width / 2; u += 0.5) {
    for (let v = -pier.depth / 2; v <= pier.depth / 2; v += 0.5) {
      const px = pier.x + u,
        pz = pier.z + v;
      const { yaw, distance } = coastalCast(px, pz);
      for (let d = 0.25; d <= distance; d += 0.25) {
        assert.ok(
          !nearSeribuYacht(px + Math.sin(yaw) * d, pz + Math.cos(yaw) * d),
          `at ${px}, ${pz}`,
        );
      }
    }
  }
});
