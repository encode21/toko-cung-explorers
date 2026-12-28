import assert from "node:assert/strict";
import test from "node:test";
import { createJetSkiWake } from "../src/game/seribu/jet-ski-wake.ts";
import { SERIBU_SEA } from "../src/game/seribu/model.ts";

function ride(speed, fps, reduced = false) {
  const wake = createJetSkiWake();
  const pose = { x: -1540, z: -75, yaw: 0, speed };
  wake.update(pose, 0);
  for (let i = 0; i < fps; i++) {
    pose.z += speed / fps;
    wake.update(pose, 1 / fps, reduced);
  }
  return { ...wake, pose };
}

function bounds(geometry) {
  const pos = geometry.attributes.position;
  const z = [],
    y = [],
    alpha = [];
  for (let i = 0; i < (geometry.drawRange.count / 6) * 4; i++) {
    z.push(pos.getZ(i));
    y.push(pos.getY(i));
    alpha.push(geometry.attributes.color.getW(i));
  }
  return {
    min: Math.min(...z),
    max: Math.max(...z),
    height: Math.max(...y) - SERIBU_SEA,
    opacity: Math.max(...alpha),
  };
}

test("wake follows the stern at different frame rates and fades after stopping", () => {
  for (const fps of [20, 30, 60, 120]) {
    const { pose, geometry, update } = ride(12, fps);
    const wake = bounds(geometry);
    assert.ok(wake.max < pose.z + 0.6 && wake.min < pose.z - 14);
    assert.ok(wake.height > 0.5 && wake.height < 1);
    assert.ok(geometry.drawRange.count <= geometry.index.count);
    pose.speed = 0;
    for (let i = 0; i < 5; i++) update(pose, 0.1);
    assert.ok(bounds(geometry).opacity < wake.opacity * 0.5);
    for (let i = 0; i < 8; i++) update(pose, 0.1);
    assert.equal(geometry.drawRange.count, 0);
    geometry.dispose();
  }
});

test("reverse wake trails the bow, reduced motion keeps foam low and teleports clear the trail", () => {
  const { pose, geometry, update } = ride(-3, 30, true);
  const wake = bounds(geometry);
  assert.ok(wake.min > pose.z - 0.6 && wake.max > pose.z + 3);
  assert.ok(wake.height > 0 && wake.height < 0.05);
  pose.z += 40;
  update(pose, 0.1);
  assert.equal(geometry.drawRange.count, 0);
  geometry.dispose();
});
