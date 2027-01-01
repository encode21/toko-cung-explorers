import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { AnimationMixer, Group, MeshBasicMaterial, Quaternion, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { sharedAssetUrl } from "../src/game/avatar/aether-hair.ts";
import { createTrialGround } from "../src/game/avatar/trial-ground.ts";
import { trialScale } from "../src/game/avatar/trial-proportions.ts";
import { trialStride } from "../src/game/avatar/trial-stride.ts";
import {
  along,
  makeFlight,
  registerFlight,
  stairAt,
  stairSpeed,
} from "../src/game/player/stairs.ts";
import { JPO } from "../src/game/world/halte-jpo.ts";
import { flights, stairRise, steps } from "../src/game/world/shop-footbridge.ts";

const { fromX, z, dir } = flights[0];
const flight = makeFlight(
  { x: fromX + dir * JPO.run, y: JPO.height - stairRise, z },
  { x: fromX, y: JPO.height, z },
  JPO.width,
  steps,
);

test("stair assistance stays on its own flight, including rotated buildings", () => {
  const f = makeFlight({ x: 1, y: 3, z: 4 }, { x: 7, y: 8, z: 12 }, 2, 30);
  const remove = registerFlight(f);
  try {
    assert.equal(stairAt(4, 5.56, 8), f);
    assert.equal(stairAt(4, 0, 8), undefined);
    assert.equal(stairAt(6, 5.56, 8), undefined);
    const walk = stairSpeed(f, 4, 8, 3.6, false);
    const run = stairSpeed(f, 4, 8, 7.4, true);
    assert.ok(0 < walk && walk < run && run / f.tread < 5);
    assert.equal(stairSpeed(f, 4, 8, 0.3, false), 0.3);
    assert.equal(stairSpeed(f, 0.4, 3.2, 7.4, true), 7.4);
  } finally {
    remove();
  }
  assert.equal(stairAt(4, 5.56, 8), undefined);
});

for (const id of ["aether", "oguri"]) {
  test(
    id + " plants alternating boots on the actual JPO treads and banks them on slopes",
    async () => {
      const data = await readFile(new URL("../public" + sharedAssetUrl(id), import.meta.url));
      const { scene, animations } = await new GLTFLoader()
        .register(() => ({ name: "NoTextures", loadMaterial: async () => new MeshBasicMaterial() }))
        .parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength), "");
      const actor = clone(scene),
        root = new Group();
      const rig = createTrialGround(actor, id);
      const mixer = new AnimationMixer(actor);
      const oguri = id === "oguri";
      const skin = actor.getObjectByName(oguri ? "Object_710" : "Object_7");
      const hip = actor.getObjectByName(oguri ? "Hip_08" : "mixamorigHips_01");
      const foot = actor.getObjectByName(oguri ? "Ankle_R_045" : "mixamorigRightFoot_062");
      const bind = foot.getWorldQuaternion(new Quaternion());
      const p = new Vector3();
      const soles = [[], []];
      root.add(actor);
      root.updateMatrixWorld(true);
      for (let i = 0; i < skin.geometry.attributes.position.count; i++) {
        skin.getVertexPosition(i, p).applyMatrix4(skin.matrixWorld);
        if (p.y < 0.18) soles[p.x > 0 ? 0 : 1].push(i);
      }
      const { tread, rise } = flight;
      for (const age of ["adult", "child"])
        for (const run of [false, true]) {
          const source = animations.find((c) => c.name === "Walk");
          const clip = trialStride(scene, id, source, run ? undefined : "Stroll", "wardrobe");
          actor.scale.setScalar(trialScale(id, { age }));
          const action = mixer.clipAction(clip).play();
          for (const sign of [1, -1]) {
            root.rotation.y = sign * Math.atan2(flight.dx, flight.dz);
            let last;
            const support = [0, 0];
            const speed = stairSpeed(flight, fromX + dir * 4, z, run ? 7.4 : 3.6, run);
            for (let i = 0; i < 48; i++) {
              const u = 12 + (sign * i) / 24;
              root.position.set(flight.x + flight.dx * u * tread, flight.y + u * rise + 0.053, z);
              action.time = (i / 48) * clip.duration;
              mixer.update(0);
              const before = hip.position.clone();
              rig.apply(root, tread / (24 * speed), speed, flight);
              root.updateMatrixWorld(true);
              const y = hip.getWorldPosition(p).y - root.position.y;
              if (last !== undefined)
                assert.ok(Math.abs(y - last) < 0.012, "pelvis must not hop on each riser");
              last = y;
              let planted = 0;
              for (const [k, indices] of soles.entries()) {
                let clearance = Infinity;
                for (const index of indices) {
                  skin.getVertexPosition(index, p).applyMatrix4(skin.matrixWorld);
                  const step = Math.floor(along(flight, p.x, p.z) / tread);
                  clearance = Math.min(clearance, p.y - flight.y - (step + 1) * rise);
                }
                assert.ok(clearance > -0.007, "shoe penetrated a tread by " + -clearance);
                if (clearance < 0.015) {
                  support[k]++;
                  planted++;
                }
              }
              assert.ok(planted > 0, "lost both contacts");
              rig.restore();
              assert.ok(before.equals(hip.position));
            }
            assert.ok(
              support.every((n) => n >= 16 && n < 36),
              "both feet alternate",
            );
          }
          action.stop();
        }
      // Swing the camera-facing body through a half turn while stopped at
      // a tread edge. A few centimetres of foot width must not switch treads.
      const idle = mixer.clipAction(animations.find((c) => c.name === "Idle")).play();
      root.position.set(flight.x + flight.dx * 10.02 * tread, flight.y + 10.02 * rise + 0.053, z);
      let prev;
      for (let i = -16; i <= 36; i++) {
        root.rotation.y = (Math.max(0, i) * Math.PI) / 36;
        mixer.update(1 / 60);
        rig.apply(root, 1 / 60, 0, flight);
        const ankle = foot.getWorldPosition(new Vector3());
        if (i >= 0) assert.ok(ankle.distanceTo(prev) < 0.04);
        prev = ankle;
        rig.restore();
      }
      idle.stop();
      root.position.set(0, 0, 0);
      root.rotation.y = 0;
      actor.scale.setScalar(trialScale(id));
      const inv = bind.invert();
      const normal = new Vector3(0.18, 1, -0.26).normalize();
      const before = foot.quaternion.clone();
      rig.apply(root, 1 / 60, 0, undefined, {
        x: 0,
        y: 0,
        z: 0,
        nx: normal.x,
        ny: normal.y,
        nz: normal.z,
      });
      const up = new Vector3(0, 1, 0).applyQuaternion(
        foot.getWorldQuaternion(new Quaternion()).multiply(inv),
      );
      assert.ok(up.distanceTo(normal) < 0.001);
      rig.restore();
      assert.ok(foot.quaternion.equals(before));
    },
  );
}
