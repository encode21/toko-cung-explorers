import assert from "node:assert/strict";
import test from "node:test";
import { remoteRenderPose } from "../src/game/mobility/render-pose.ts";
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

test("each observer sees separate wakes from the interpolated hulls, including reverse", () => {
  const forward = createJetSkiWake();
  const reverse = createJetSkiWake();
  const first = { visible: true, position: { x: -1550, z: -95 }, rotation: { y: 0 } };
  const second = { visible: true, position: { x: -1554, z: -105 }, rotation: { y: 0 } };
  for (let i = 0; i <= 60; i++) {
    first.position.z += 12 / 60;
    second.position.z -= 3 / 60;
    forward.updateRemote(first, 1 / 60);
    reverse.updateRemote(second, 1 / 60, true);
  }
  const a = bounds(forward.geometry),
    b = bounds(reverse.geometry);
  assert.ok(a.max < first.position.z + 0.6 && a.min < first.position.z - 14);
  assert.ok(a.height > 0.5);
  assert.ok(b.min > second.position.z - 0.6 && b.max > second.position.z + 3);
  assert.ok(b.height < 0.05);
  first.visible = false;
  forward.updateRemote(first, 1 / 60);
  assert.equal(forward.geometry.drawRange.count, 0);
  assert.ok(reverse.geometry.drawRange.count > 0);
  first.visible = true;
  first.position.z += 2;
  forward.updateRemote(first, 1 / 60);
  assert.equal(forward.geometry.drawRange.count, 0);
  second.position.x += 45;
  reverse.updateRemote(second, 1 / 60);
  assert.equal(reverse.geometry.drawRange.count, 0);
  for (let i = 0; i < 30; i++) reverse.updateRemote(second, 1 / 60);
  assert.equal(reverse.geometry.drawRange.count, 0);
  forward.geometry.dispose();
  reverse.geometry.dispose();
});

test("remote wakes stay visible between 8 Hz updates and expire after the rider stops", () => {
  for (const fps of [30, 60, 120]) {
    const { updateRemote, geometry } = createJetSkiWake();
    const group = { visible: true, position: { x: 0, z: 0 }, rotation: { y: Math.PI / 2 } };
    for (let i = 0; i <= 4 * fps; i++) {
      const t = i / fps;
      const packet = {
        x: -1540 + Math.min(16, Math.floor(t * 8)) * 1.5,
        y: -0.37,
        z: -77,
        ry: Math.PI / 2,
      };
      group.position = remoteRenderPose("ski-" + fps, packet, t, 1 / fps);
      updateRemote(group, 1 / fps);
      if (t >= 0.6 && t <= 2) assert.ok(bounds(geometry).opacity > 0.35);
    }
    assert.equal(geometry.drawRange.count, 0);
    geometry.dispose();
  }
});
