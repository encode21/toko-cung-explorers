import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { AnimationMixer, Line3, MeshBasicMaterial, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { sharedAssetUrl } from "../src/game/avatar/aether-hair.ts";
import { createTrialCloth } from "../src/game/avatar/trial-cloth.ts";
import { trialScale } from "../src/game/avatar/trial-proportions.ts";
import { trialStride } from "../src/game/avatar/trial-stride.ts";
import { RUN_SPEED, WALK_SPEED } from "../src/game/player/movement.ts";

async function load(id) {
  const bytes = await readFile(new URL("../public" + sharedAssetUrl(id), import.meta.url));
  return new GLTFLoader()
    .register(() => ({ name: "NoTextures", loadMaterial: async () => new MeshBasicMaterial() }))
    .parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length), "");
}

for (const id of ["aether", "oguri"]) {
  const oguri = id === "oguri";
  test(
    id + " cloth keeps the source pose, clears the trailing boot and settles at rest",
    async () => {
      const { scene, animations } = await load(id);
      const cloth = createTrialCloth(scene, id);
      const mixer = new AnimationMixer(scene);
      const root = scene.getObjectByName(oguri ? "Sp_Hi_MSkirt0_B_00_09" : "Mantle2");
      const hem = scene.getObjectByName(oguri ? "Sp_Hi_MSkirt0_B_01_010" : "Mantle3");
      const mesh = scene.getObjectByName(oguri ? "Object_710" : "Object_7");
      const { skinIndex, skinWeight } = mesh.geometry.attributes;
      const vertices = [];
      for (let i = 0; i < skinIndex.count; i++) {
        let weight = 0;
        for (let k = 0; k < 4; k++) {
          const name = mesh.skeleton.bones[skinIndex.getComponent(i, k)].name;
          if (/^(?:Mantle|Sp_Hi_MSkirt0_B)/.test(name)) weight += skinWeight.getComponent(i, k);
        }
        if (weight > 0.6) vertices.push(i);
      }
      assert.ok(vertices.length > 500);
      const point = new Vector3(),
        closest = new Vector3(),
        shin = new Line3();
      const knee = scene.getObjectByName(oguri ? "Knee_R_044" : "mixamorigRightLeg_061");
      const ankle = scene.getObjectByName(oguri ? "Ankle_R_045" : "mixamorigRightFoot_062");
      function clearance() {
        scene.updateMatrixWorld(true);
        knee.getWorldPosition(shin.start);
        ankle.getWorldPosition(shin.end);
        let distance = Infinity;
        for (const index of vertices) {
          mesh.getVertexPosition(index, point).applyMatrix4(mesh.matrixWorld);
          distance = Math.min(
            distance,
            shin.closestPointToPoint(point, true, closest).distanceTo(point),
          );
        }
        return distance;
      }
      const play = (name) => {
        mixer.stopAllAction();
        return mixer
          .clipAction(
            trialStride(
              scene,
              id,
              animations.find((c) => c.name === name),
            ),
          )
          .play();
      };
      const run = play("Run");
      run.time = run.getClip().duration / 20;
      mixer.update(0);
      const source = root.quaternion.clone(),
        tip = hem.quaternion.clone();
      for (const age of ["adult", "child"]) {
        scene.position.set(100, 12, 30);
        scene.rotation.y = age === "adult" ? -0.8 : 1.2;
        scene.scale.setScalar(trialScale(id, { age }));
        const before = clearance();
        // Cold start at toe-off. A collision must resolve even before the
        // spring reaches its running angle.
        cloth.apply(1 / 120, RUN_SPEED, true);
        assert.ok(clearance() > 0.08, "leg clearance on first frame");
        if (oguri) assert.ok(clearance() > before + 0.045);
        for (let i = 0; i < 60; i++) {
          cloth.restore();
          cloth.apply(1 / 60, RUN_SPEED, true);
        }
        assert.ok(root.quaternion.angleTo(source) > 0.03 && hem.quaternion.angleTo(tip) > 0.01);
        cloth.restore();
        assert.ok(root.quaternion.equals(source));
        assert.ok(hem.quaternion.equals(tip));
        cloth.apply(1 / 60, WALK_SPEED, false);
        assert.ok(root.quaternion.equals(source));
      }
      play("Idle");
      mixer.update(0);
      const idle = root.quaternion.clone();
      for (const fps of [20, 60, 120]) {
        for (let i = 0; i < fps * 2; i++) {
          cloth.restore();
          cloth.apply(1 / fps, i < fps / 2 ? WALK_SPEED : 0, true);
          if (i === fps / 2)
            assert.ok(root.quaternion.angleTo(idle) > 0.01, "spring lags behind stop");
        }
        assert.ok(root.quaternion.equals(idle));
      }
    },
  );
}
