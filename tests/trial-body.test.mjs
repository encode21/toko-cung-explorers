// Independently inspect the full control cage, before any garment occlusion
// mask or cuff overlap. All distances below are in adult world millimetres.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { MeshBasicMaterial, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { sharedAssetUrl } from "../src/game/avatar/aether-hair.ts";
import { trialScale } from "../src/game/avatar/trial-proportions.ts";
import { applyOutfitPose, outfitArms } from "./fixtures/collections/pose.mjs";

const data = JSON.parse(
  await readFile(new URL("../src/game/avatar/player-body.json", import.meta.url), "utf8"),
);
const point = (bone) => bone.getWorldPosition(new Vector3()).multiplyScalar(1000);
function controlCage(rig, source) {
  const buf = Buffer.from(source.vertices, "base64");
  assert.equal(buf.length, 4284 * 11);
  const palette = source.names.map((name) =>
    rig.bones.findIndex((b) => b.name.replace(/_0\d+$/, "") === name),
  );
  assert.ok(palette.every((i) => i >= 0));
  return () => {
    const matrices = palette.map((i) =>
      rig.bones[i].matrixWorld.clone().multiply(rig.boneInverses[i]),
    );
    return Array.from({ length: buf.length / 11 }, (_, i) => {
      const k = i * 11;
      const p = new Vector3(...[0, 2, 4].map((j) => buf.readInt16LE(k + j) / source.unit));
      const a = p.clone().applyMatrix4(matrices[buf[k + 6]]),
        b = p.applyMatrix4(matrices[buf[k + 7]]);
      return a.lerp(b, buf[k + 8] / 255).multiplyScalar(1000);
    });
  };
}
function span(ring, key) {
  const values = ring.map((p) => p[key]);
  return Math.max(...values) - Math.min(...values);
}
function aligned(a, b, label) {
  assert.ok(Math.abs(a - b) < (a + b) * 0.005, label + " differs by more than 1%: " + a + ", " + b);
}
for (const [model, gender] of [
  ["aether", "male"],
  ["oguri", "female"],
]) {
  test(gender + " body — continuous shoulders in T and unchanged bind skeleton", async () => {
    const bytes = await readFile(new URL("../public" + sharedAssetUrl(model), import.meta.url));
    const { scene: bind } = await new GLTFLoader()
      .setMeshoptDecoder(MeshoptDecoder)
      .register(() => ({
        name: "SkipImages",
        loadMaterial: async () => new MeshBasicMaterial(),
      }))
      .parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), "");
    const scene = clone(bind);
    scene.scale.setScalar(trialScale(model));
    scene.updateMatrixWorld(true);
    const rig = scene.getObjectByName(gender === "male" ? "Object_7" : "Object_710").skeleton;
    const inverse = rig.boneInverses.map((m) => m.clone());
    const cage = controlCage(rig, data[gender]);
    const arms = outfitArms(scene, model);
    const lengths = arms.map(({ arm, elbow, wrist }) => [
      point(arm).distanceTo(point(elbow)),
      point(elbow).distanceTo(point(wrist)),
    ]);
    for (const { wrist } of arms)
      for (let p = wrist; p; p = p.parent) {
        const { x, y, z } = p.scale;
        assert.ok(
          x > 0 && Math.max(Math.abs(x - y), Math.abs(x - z)) < 1e-5,
          "mirrored or nonuniform scale on " + p.name,
        );
      }
    for (const bone of rig.bones.filter((b) =>
      /^(mixamorig)?(Hips?|Chest|Spine2|Neck)_0/.test(b.name),
    ))
      assert.ok(Math.abs(point(bone).x) < 0.01, "off midline " + bone.name);
    for (const i of [0, 1]) aligned(lengths[0][i], lengths[1][i], "segment length");
    applyOutfitPose(scene, model);
    const first = cage();
    const [left, right] = arms.map(({ arm }) => point(arm));
    // The male asset has a built-in depth offset between pivots. Never force
    // one side to the Z of the other when fitting the armhole.
    assert.ok(Math.abs(left.y - right.y) < 0.01 && Math.abs(left.x + right.x) < 0.01);
    assert.ok(Math.abs(right.z - left.z - (gender === "male" ? 13.35 : 0)) < 0.02);
    for (const [i, { arm, elbow, wrist, index, pinky, middle, side }] of arms.entries()) {
      const a = point(arm),
        b = point(elbow),
        c = point(wrist);
      const lateral = new Vector3(side, 0, 0);
      for (const [j, v] of [b.clone().sub(a), c.clone().sub(b)].entries()) {
        assert.ok(v.angleTo(lateral) < Math.PI / 180, "T-pose segment is not horizontal in 3D");
        assert.ok(Math.abs(v.length() - lengths[i][j]) < 0.001, "segment stretched");
      }
      const palm = point(index).sub(point(pinky)).cross(point(middle).sub(c)).normalize();
      assert.ok(side * palm.y > 0.999, "wrist roll");
      // Five spans between the socket and the first complete upper-arm loop.
      const start = 668 + i * 1808 + 705;
      for (let k = start; k < start + 5 * 24; k++) {
        const step = (first[k + 24].x - first[k].x) * side;
        assert.ok(step > 0, "reversed shoulder loop at " + k + ": " + step + " mm");
      }
    }
    for (const j of [825, 897, 969, 1089]) {
      const sections = [668 + j, 2476 + j].map((i) => first.slice(i, i + 24));
      for (const section of sections)
        for (const key of ["y", "z"]) {
          const width = span(section, key);
          assert.ok(width > 40 && width < 115, "collapsed or inflated arm section " + j);
        }
      aligned(...sections.map((r) => span(r, "y")), "arm thickness at " + j);
    }
    for (const pose of ["Down", "Elbow", "T"]) {
      applyOutfitPose(scene, model, pose);
      const next = cage();
      assert.ok(next.every((v) => Number.isFinite(v.x + v.y + v.z)));
      if (pose === "T")
        assert.ok(
          next.every((p, i) => p.distanceTo(first[i]) < 0.001),
          "body did not return to T",
        );
    }
    assert.ok(
      inverse.every((m, i) => m.equals(rig.boneInverses[i])),
      "changed inverse binds",
    );
  });
}
