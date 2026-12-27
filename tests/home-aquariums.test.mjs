import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { HOME_ITEMS } from "../src/game/home/design.ts";
import { aquariums } from "../src/game/home/aquarium-models.ts";
import { swimLane, swimPose } from "../src/game/home/aquarium-swim.ts";

const tanks = HOME_ITEMS.filter((i) => i.section === "aquariums");

test("all 32 aquarium variants have their own thumbnail, water and capacity", () => {
  assert.equal(tanks.length, 32);
  assert.equal(Object.keys(aquariums).length, tanks.length);
  for (const item of tanks) {
    assert.equal(item.category, "showcase");
    assert.equal(item.mount, "floor");
    assert.ok(!item.stand && item.price > 0);
    assert.ok([1, 2, 3, 5].includes(item.aquarium));
    if (item.id.startsWith("laut")) assert.equal(item.aquarium, 5);
    const tank = aquariums[item.id];
    assert.ok(tank.solid.length);
    assert.equal(tank.water.length, 1);
    assert.equal(tank.frozen, item.id.startsWith("esbeku"));
    assert.ok(
      existsSync(new URL("../src/assets/home-decor/" + item.id + ".webp", import.meta.url)),
    );
  }
});

test("every swim lane keeps large fish, fins and turns within the water", () => {
  for (const item of tanks) {
    const tank = aquariums[item.id];
    const { base, height, width, depth, z } = tank.space;
    const pane = tank.water[0];
    assert.ok(base >= pane.p[1] - (pane.shape === "dome" ? 0 : pane.s[1] / 2));
    assert.ok(base + height <= pane.p[1] + pane.s[1] / 2);
    assert.ok(width <= pane.s[0] && z + depth / 2 <= pane.s[2] / 2);
    for (let count = 1; count <= item.aquarium; count++) {
      for (let i = 0; i < count; i++) {
        const lane = swimLane(tank, 250, i, count);
        assert.ok(lane.scale > swimLane(tank, 5, i, count).scale);
        for (let t = 0; t < 13; t += 0.12) {
          const pose = swimPose(lane, t);
          assert.ok(Number.isFinite(pose.yaw));
          assert.ok(Math.abs(pose.x) + lane.scale * 0.81 <= width / 2);
          assert.ok(Math.abs(pose.z - z) + lane.scale * 0.81 <= depth / 2);
          assert.ok(
            pose.y - lane.scale * 0.51 >= base && pose.y + lane.scale * 0.51 <= base + height,
          );
        }
      }
    }
  }
});
