import "./pet-assets.mjs";
import assert from "node:assert/strict";
import { test } from "node:test";
import { DynamicDrawUsage, Vector3 } from "three";
import { companionRig } from "../src/game/pets/companion.ts";
import { kinds } from "../src/game/pets/model.ts";

test("deformed pet surfaces stay inside their visibility bounds from crouch to full stride", async () => {
  const point = new Vector3();
  for (const kind of kinds) {
    for (const stage of [0, 1, 2, 3]) {
      const rig = companionRig(kind, stage, 1, stage === 3);
      await rig.ready;
      try {
        const moving = [];
        rig.root.traverse((mesh) => {
          if (!mesh.isMesh) return;
          const { position } = mesh.geometry.attributes;
          if (mesh.isSkinnedMesh || position.usage === DynamicDrawUsage) moving.push(mesh);
        });
        for (const [speed, sit, fly] of [
          [0, 1, false],
          [1.3, 0, false],
          [4, 0, false],
          [4, 0, stage === 3],
        ]) {
          for (let frame = 0; frame < 24; frame++) {
            rig.animate(frame / 30, 1 / 30, { speed, sit, roll: 0, happy: Infinity }, fly);
            if (frame !== 16 && frame !== 23) continue;
            rig.root.updateMatrixWorld(true);
            for (const mesh of moving) {
              const bounds = mesh.isSkinnedMesh
                ? mesh.boundingSphere
                : mesh.geometry.boundingSphere;
              const position = mesh.geometry.getAttribute("position");
              let farthest = 0;
              for (let i = 0; i < position.count; i++) {
                mesh.getVertexPosition(i, point);
                farthest = Math.max(farthest, point.distanceToSquared(bounds.center));
              }
              assert.ok(
                farthest <= bounds.radius ** 2 + 1e-5,
                kind + " " + stage + " " + mesh.name + " outside culling bounds",
              );
            }
          }
        }
      } finally {
        rig.dispose();
      }
    }
  }
});

test("the coat bends across adjacent joints at every age", () => {
  for (const [kind, name] of [
    ["panda", "RearLeftCoat"],
    ["pegasus", "FrontLeftCoat"],
    ["raptor", "RaptorSpine"],
    ["naga_merah", "DragonSpine"],
    // The seven-joint blue dragon tail uses four weights per vertex (pet-dragon.test.mjs).
    ["shiba", "Tail"],
    ["husky", "Tail"],
  ]) {
    for (let stage = 0; stage < 4; stage++) {
      const rig = companionRig(kind, stage);
      try {
        const skin = rig.root.getObjectByName(name);
        assert.ok(skin?.isSkinnedMesh, kind + " " + name);
        const { skinWeight, skinIndex } = skin.geometry.attributes;
        const blended = new Set();
        for (let i = 0; i < skinWeight.count; i++) {
          const a = skinWeight.getX(i),
            b = skinWeight.getY(i);
          assert.ok(a >= 0 && b >= 0 && Math.abs(a + b - 1) < 1e-5);
          if (a > 0 && b > 0) blended.add(skinIndex.getX(i));
        }
        assert.equal(blended.size, skin.skeleton.bones.length - 1, kind + " " + stage + " " + name);
      } finally {
        rig.dispose();
      }
    }
  }
});
