import assert from "node:assert/strict";
import test from "node:test";
import {
  REEFS,
  reefFishGeometry,
  reefFishPose,
  reefGeometry,
} from "../src/game/seribu/reef-model.ts";
import { SERIBU_SEA, SERIBU_DECKS, seribuFloorY } from "../src/game/seribu/model.ts";
import { grassGeometry, shellGeometry, starfishGeometry } from "../src/game/seribu/reef-floor.ts";

test("coral colonies and seabed details stay below swimmers and clear of piers", () => {
  const forms = {
    staghorn: reefGeometry(),
    sponge: reefGeometry("sponge"),
    plate: reefGeometry("plate"),
    fan: reefGeometry("fan"),
    rock: reefGeometry("rock"),
    grass: grassGeometry(),
    star: starfishGeometry(),
    shell: shellGeometry(),
  };
  for (const [kind, g] of Object.entries(forms)) {
    g.computeBoundingBox();
    assert.ok(
      g.index.count / 3 < (["rock", "grass", "star", "shell"].includes(kind) ? 350 : 1600),
      kind,
    );
    for (const attr of ["position", "normal", "color"]) {
      assert.ok(g.getAttribute(attr).array.every(Number.isFinite), kind + " " + attr);
    }
  }
  assert.ok(REEFS.length > 60);
  const present = new Set();
  for (const site of REEFS) {
    assert.ok(site.patches.length > 0 && site.floor.length > 0);
    for (const patch of [...site.patches, ...site.floor]) {
      const { kind, x, y, z, scale } = patch;
      present.add(kind);
      const coral = site.patches.includes(patch);
      const tallRock = kind === "rock" && scale > 2;
      const margin = coral ? 1.15 : tallRock ? 2.5 : 0.85;
      assert.equal(y, seribuFloorY(x, z));
      assert.ok(y <= SERIBU_SEA - (coral ? 2.4 : 1.55));
      const height = forms[kind].boundingBox.max.y * scale * (tallRock ? 1.32 : 1);
      assert.ok(y + height < SERIBU_SEA - (kind === "grass" ? 0.7 : 1), kind);
      assert.ok(
        !SERIBU_DECKS.some(
          (d) =>
            Math.abs(d.x - x) < d.width / 2 + margin && Math.abs(d.z - z) < d.depth / 2 + margin,
        ),
      );
    }
  }
  assert.deepEqual(present, new Set(Object.keys(forms)));
  for (const g of Object.values(forms)) g.dispose();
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
