import test from "node:test";
import assert from "node:assert/strict";
import { createHomeBedMotion } from "../src/game/home/bed-motion.ts";
import { nearbyResortBed, RESORT_BEDS, restingInVilla } from "../src/game/seribu/beds.ts";
import { DECK_Y, SUITE } from "../src/game/seribu/model.ts";
import { PLAYER_VISUAL_DROP as feet } from "../src/game/world/street-props.ts";

test("Keenam ranjang vila hanya bisa dipakai di lantai dan sisi yang sesuai", () => {
  assert.equal(RESORT_BEDS.length, 6);
  assert.equal(RESORT_BEDS.filter((b) => b.cy === DECK_Y + SUITE.upperY).length, 1);
  for (const { cx, cy, cz, side, pillows } of RESORT_BEDS) {
    const y = cy + feet;
    assert.ok(pillows.includes(nearbyResortBed([cx, y, cz - side * 1.72], [])));
    assert.equal(nearbyResortBed([cx, y, cz + side * 1.72], []), undefined);
    assert.equal(nearbyResortBed([cx, y + SUITE.upperY, cz], []), undefined);
    assert.equal(nearbyResortBed([cx, y - SUITE.upperY, cz], []), undefined);
  }
});

test("Berbaring mengikuti arah kasur dan bangun di kaki ranjang pada lantai yang sama", () => {
  for (const { cx, cy, cz, side, pillows } of RESORT_BEDS) {
    for (const bed of pillows) {
      const start = { x: bed.position[0], y: cy + feet, z: cz - side * 1.72 };
      assert.equal(nearbyResortBed([start.x, start.y, start.z], []), bed);
      const motion = createHomeBedMotion(start, bed);
      const pose = motion.update(5);
      assert.ok(pose.ready && pose.lying);
      assert.equal(Math.cos(pose.yaw), -side);
      assert.ok(Math.abs(pose.position.x - cx) < bed.dimensions.halfWidth);
      assert.equal(pose.position.y, cy + feet + bed.dimensions.top + 0.01);
      assert.equal(motion.floorEdge.y, cy + feet);
      assert.ok((cz - motion.floorEdge.z) * side > bed.dimensions.halfDepth + 0.4);
    }
  }
});

test("Pemain kedua mendapat bantal kosong dan ranjang penuh tidak menawarkan tidur", () => {
  for (const { cx, cy, cz, side } of RESORT_BEDS) {
    const pos = [cx, cy + feet, cz - side * 1.7];
    const lie = (bed) => ({
      anim: "LieDown",
      ...createHomeBedMotion({ x: pos[0], y: pos[1], z: pos[2] }, bed).update(6).position,
    });
    const first = nearbyResortBed(pos, []);
    const sleeper = lie(first);
    assert.ok(restingInVilla(sleeper));
    const second = nearbyResortBed(pos, [sleeper]);
    assert.notEqual(second, first);
    assert.equal(nearbyResortBed(pos, [sleeper, lie(second)]), undefined);
    for (const other of [
      { ...sleeper, anim: "Idle" },
      { ...sleeper, y: sleeper.y - SUITE.upperY },
    ]) {
      assert.ok(!restingInVilla(other));
      assert.equal(nearbyResortBed(pos, [other]), first);
    }
  }
});
