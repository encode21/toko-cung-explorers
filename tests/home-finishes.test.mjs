import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  areas,
  floorPatches,
  roomAt,
  allFinishes,
  finishOf,
} from "../src/game/home/finishes.ts";
import { homeRoom } from "../src/game/home/model.ts";
import catalog from "../src/game/home/decor.json" with { type: "json" };

test("flooring covers each storey exactly once and selects the right room", () => {
  for (let level = 1; level <= 5; level++) {
    const { w, d, loft } = homeRoom(level);
    const ids =
      level < 4
        ? ["main"]
        : level === 4
          ? ["main", "loft", "west"]
          : ["main", "loft", "west", "east"];
    assert.deepEqual(
      areas(level).map((a) => a.id),
      ids,
    );
    const patches = floorPatches(level);
    assert.deepEqual(new Set(patches.map((p) => p.room)), new Set(ids));
    for (const [i, p] of patches.entries()) {
      assert.ok(p.w > 0 && p.d > 0);
      assert.ok(Math.abs(p.x) + p.w / 2 <= w / 2 + 1e-6);
      assert.ok(p.z - p.d / 2 >= -d / 2 - 1e-6);
      assert.ok(p.z + p.d / 2 <= (p.y ? loft.frontZ : d / 2) + 1e-6);
      assert.equal(roomAt(level, p.y ? 1 : 0, p.x, p.z), p.room);
      for (const b of patches.slice(i + 1)) {
        if (b.y !== p.y) continue;
        assert.ok(
          Math.abs(p.x - b.x) >= (b.w + p.w) / 2 - 1e-6 ||
            Math.abs(p.z - b.z) >= (b.d + p.d) / 2 - 1e-6,
        );
      }
    }
    const expected = w * (d + (loft ? d / 2 + loft.frontZ : 0));
    assert.ok(
      Math.abs(patches.reduce((a, p) => a + p.w * p.d, 0) - expected) < 1e-6,
    );
  }
});

test("legacy designs keep their original materials when the main area changes", () => {
  const old = { wall: "sage", flooring: "walnut" };
  const updated = {
    wall: "plaster",
    flooring: "oak",
    roomFinishes: allFinishes(old, 5),
  };
  for (const id of ["loft", "west", "east"])
    assert.deepEqual(finishOf(updated, id), old);
});

test("floor catalogue includes the original finishes and additional priced motifs", () => {
  const floors = catalog.items.filter((item) => item.mount === "flooring");
  const ids = new Set(floors.map((item) => item.id));
  assert.equal(ids.size, floors.length);
  assert.ok(ids.size >= 52);
  for (const id of [
    "oak",
    "walnut",
    "chess",
    "porcelain",
    "vinylpath",
    "vinylhoney",
    "vinylpuzzle",
  ])
    assert.ok(ids.has(id));
  assert.ok(
    floors.every(
      (item) =>
        item.category === "floor" &&
        item.tier &&
        (item.id === "oak" || item.price > 0),
    ),
  );
  if (process.env.WORLD_QA_BACKEND) {
    const backend = JSON.parse(
      readFileSync(
        process.env.WORLD_QA_BACKEND + "/config/world-home.json",
        "utf8",
      ),
    );
    assert.deepEqual(
      backend.items.filter((item) => item.mount === "flooring"),
      floors,
    );
  }
});

test("wallpaper IDs, prices and tiers agree with the receipt catalogue",()=>{
  const walls=catalog.items.filter(item=>item.mount==="paint");
  assert.ok(walls.filter(item=>item.wallPattern).length>=50);
  assert.equal(new Set(catalog.items.map(item=>item.id)).size,catalog.items.length);
  for(const wall of walls){
    assert.equal(wall.category,"wall");
    if(wall.wallPattern) assert.ok(wall.price>0 && wall.ink && wall.accent && wall.tier);
  }
  if(process.env.WORLD_QA_BACKEND){
    const catalogFile=process.env.WORLD_QA_BACKEND+"/config/world-home.json";
    assert.deepEqual(JSON.parse(readFileSync(catalogFile,"utf8")).items.filter(i=>i.mount==="paint"),walls);
  }
});
