import assert from "node:assert/strict";
import test from "node:test";
import {
  REEFS,
  reefFishGeometry,
  reefFishPose,
  reefGeometry,
} from "../src/game/seribu/reef-model.ts";
import { SERIBU_SEA, SERIBU_DECKS, seribuFloorY } from "../src/game/seribu/model.ts";

test("coral clusters sit on the seabed, below swimmers and clear of piers", () => {
  const g = reefGeometry();
  g.computeBoundingBox();
  assert.ok(g.index.count / 3 < 1600);
  assert.ok(REEFS.length > 0);
  for (const site of REEFS) {
    assert.ok(site.patches.length > 0);
    for (const patch of site.patches) {
      const { x, y, z, scale } = patch;
      assert.equal(y, seribuFloorY(x, z));
      assert.ok(y <= SERIBU_SEA - 2.4);
      assert.ok(y + scale * g.boundingBox.max.y < SERIBU_SEA - 1);
      assert.ok(
        !SERIBU_DECKS.some(
          (d) => Math.abs(d.x - x) < d.width / 2 + 1.15 && Math.abs(d.z - z) < d.depth / 2 + 1.15,
        ),
      );
    }
  }
  g.dispose();
});

test("reef schools swim below the surface, clear of the rising sand", () => {
  const g = reefFishGeometry();
  assert.ok(g.index.count / 3 < 200);
  for (const site of REEFS) {
    for (let j = 0; j < 7; j++) {
      for (let time = 0; time < 24; time += 0.25) {
        const { x, y, z } = reefFishPose(site, j, time);
        assert.ok(y < SERIBU_SEA - 0.35 && y > seribuFloorY(x, z) + 0.35);
      }
    }
  }
  g.dispose();
});
