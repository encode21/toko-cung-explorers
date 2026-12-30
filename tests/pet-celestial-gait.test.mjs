import assert from "node:assert/strict";
import { test } from "node:test";
import { Vector3 } from "three";
import { worldPetRig } from "../src/game/pets/companion.ts";
import { weightedBounds } from "./pet-assets.mjs";

const walk = ["HindPawL", "ForePawL", "HindPawR", "ForePawR"];
const gallop = ["HindPawL", "HindPawR", "ForePawL", "ForePawR"];
const speeds = [1.2, 3.6, 7.4, 9];

async function track(t, stage, mounted, distance, fps) {
  const rig = worldPetRig("celestial", stage, 1, mounted);
  t.after(() => rig.dispose());
  const { root } = rig;
  const dt = 1 / fps;
  const pose = { speed: 0, distance, sit: 0, roll: 0, happy: Infinity };
  rig.animate(0, 0, pose);
  await rig.ready;
  const { skeleton } = root.getObjectByProperty("isSkinnedMesh", true);
  const paws = walk.map((name) => {
    // Measure the ball of each paw, using the exported bind pose. The
    // ankle is still rotating during the last part of a planted step.
    const bone = root.getObjectByName(name);
    const inverse = skeleton.boneInverses[skeleton.bones.indexOf(bone)];
    const pad = new Vector3().setFromMatrixPosition(inverse.clone().invert());
    pad.y = 0;
    pad.z += 0.207;
    pad.applyMatrix4(inverse);
    return { name, bone, pad, bounds: weightedBounds(rig, (n) => n === name) };
  });
  const [knee, hock, ankle] = ["HindShinL", "HindHockL", "HindPawL"].map((name) =>
    root.getObjectByName(name),
  );
  let time = 0;
  return (speed, turn, onContact) => {
    time += dt;
    const heading = root.rotation.y + dt * turn;
    root.rotation.y = heading;
    root.translateZ(dt * speed);
    rig.animate(time, dt, { ...pose, speed, heading });
    root.updateMatrixWorld(true);
    let support = 0;
    let slip = 0;
    let low = Infinity;
    for (const paw of paws) {
      paw.box = paw.bounds();
      const sole = paw.box.min.y / root.scale.x;
      low = Math.min(sole, low);
      if (sole > 0.0025) {
        paw.anchor = null;
        continue;
      }
      support++;
      const point = paw.bone.localToWorld(paw.pad.clone());
      if (!paw.anchor) {
        onContact?.(paw.name);
        paw.anchor = point;
      }
      slip = Math.max(slip, Math.hypot(point.x - paw.anchor.x, point.z - paw.anchor.z));
    }
    // Compare axis-aligned boxes only while looking along the Z axis.
    if (onContact && Math.abs(heading) < 1e-6) {
      for (const i of [0, 2]) assert.ok(!paws[i].box.intersectsBox(paws[i + 1].box), "paws cross");
    }
    const at = hock.getWorldPosition(new Vector3());
    const bend = knee
      .getWorldPosition(new Vector3())
      .sub(at)
      .angleTo(ankle.getWorldPosition(new Vector3()).sub(at));
    return { support, slip, low, bend };
  };
}

for (const [stage, mounted, mode] of [
  [2, false, "teen"],
  [3, false, "adult"],
  [3, true, "ridden adult"],
]) {
  test(`Celestial Dragon ${mode} keeps four distinct beats and planted pads on straight and turning paths`, async (t) => {
    for (const fps of [30, 60]) {
      const step = await track(t, stage, mounted, fps === 30 ? 26 : 40, fps);
      for (const speed of speeds) {
        const message = `${speed} m/s, ${fps} FPS`;
        const order = speed === 1.2 ? walk : gallop;
        // Let the previous action fade and any old contacts clear.
        for (let i = 0; i < fps; i++) step(speed, 0);
        const contacts = [];
        let supported = 0,
          previousBend;
        // Allow two complete strides even for the longer adult legs at 1.2 m/s.
        const frames = (order === walk ? 3 : 2) * fps;
        for (let i = 0; i < frames; i++) {
          const turn = i < frames / 2 ? 0 : i < frames * 0.75 ? 0.18 : -0.18;
          const { support, slip, low, bend } = step(speed, turn, (name) =>
            contacts.push({ name, frame: i }),
          );
          assert.ok(low > -0.002, "sunk sole at " + message);
          assert.ok(bend > Math.PI / 2 && bend < 2.8, "hock straightened or folded at " + message);
          if (previousBend)
            assert.ok(Math.abs(bend - previousBend) * fps < 11, "hock snapped at " + message);
          previousBend = bend;
          assert.ok(slip < 0.002, `stance drift ${slip} m at ${message}`);
          if (support) supported++;
        }
        assert.ok(
          supported >= frames * (order === walk ? 1 : 0.65),
          "missing support at " + message,
        );
        assert.ok(contacts.length >= 8, "missing footfalls at " + message);
        for (let i = 1; i < contacts.length; i++) {
          const previous = contacts[i - 1];
          assert.ok(contacts[i].frame > previous.frame, "simultaneous hits at " + message);
          assert.equal(contacts[i].name, order[(order.indexOf(previous.name) + 1) % 4], message);
        }
      }
    }
  });

  test(`Celestial Dragon ${mode} releases the paws when setting off, changing pace and stopping`, async (t) => {
    for (const fps of [30, 60]) {
      const step = await track(t, stage, mounted, fps === 30 ? 3 : 14, fps);
      let speed = 0;
      for (const target of [0, ...speeds, 0]) {
        const from = speed;
        for (let i = 0; i < fps; i++) {
          speed = from + (target - from) * Math.min(1, (i * 3) / fps);
          const { low, slip, support } = step(speed, speed ? 0.18 : 0);
          assert.ok(low > -0.003 && low < 0.05, `floor gap ${low} at ${speed} m/s`);
          assert.ok(slip < 0.012, `blended pad drift ${slip} at ${speed} m/s`);
          if (target === 0 && i === fps - 1) assert.equal(support, 4);
        }
      }
    }
  });
}
