import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { AnimationMixer, Matrix4, MeshBasicMaterial, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";

async function read(name, version = 1) {
  const file = await readFile(
    new URL("../public/assets/characters/" + name + "-v" + version + ".glb", import.meta.url),
  );
  const end = 20 + file.readUInt32LE(12);
  const doc = JSON.parse(file.toString("utf8", 20, end));
  const image = (i) => {
    const v = doc.bufferViews[doc.images[i].bufferView];
    const start = end + 8 + (v.byteOffset ?? 0);
    return file.subarray(start, start + v.byteLength);
  };
  const { scene, animations } = await new GLTFLoader()
    .register(() => ({ name: "SkipTextures", loadMaterial: async () => new MeshBasicMaterial() }))
    .parseAsync(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength), "");
  scene.updateMatrixWorld(true);
  return { doc, image, scene, animations };
}
const before = await read("oguri");
const oguri = await read("oguri", 2);
const fitted = await read("oguri-illuga", 2);
const short = await read("oguri-aether-short");
test("Oguri removes ears, band, cuff and grey tuft while retaining the ponytail and the rest of her appearance", () => {
  const beforeHair = before.scene.getObjectByName("Object_715");
  const hair = oguri.scene.getObjectByName("Object_715");
  assert.equal(beforeHair.geometry.index.count - hair.geometry.index.count, 714 * 3);
  assert.ok(hair.geometry.index.count > 2000);
  const { skinIndex, skinWeight } = hair.geometry.attributes;
  for (const id of hair.geometry.index.array) {
    for (let k = 0; k < 4; k++) {
      if (skinWeight.array[4 * id + k] > 0)
        assert.doesNotMatch(hair.skeleton.bones[skinIndex.array[4 * id + k]].name, /^Ear_/);
    }
  }
  const imageAt = (asset, name) => {
    const p = asset.doc.meshes[asset.doc.nodes.find((n) => n.name === name).mesh].primitives[0];
    const tex = asset.doc.materials[p.material].pbrMetallicRoughness.baseColorTexture;
    return asset.image(asset.doc.textures[tex.index].source);
  };
  assert.ok(!imageAt(before, "Object_715").equals(imageAt(oguri, "Object_715")));
  for (const variant of [oguri, fitted, short]) {
    if (variant !== oguri) assert.equal(variant.scene.getObjectByName("Object_715"), undefined);
    assert.equal(variant.animations.length, 52);
    for (const mesh of before.scene.children.filter(
      (o) => o.isSkinnedMesh && o.name !== "Object_715",
    )) {
      const next = variant.scene.getObjectByName(mesh.name);
      assert.ok(next?.isSkinnedMesh, mesh.name);
      assert.deepEqual(next.geometry.index.array, mesh.geometry.index.array);
      for (const [key, attribute] of Object.entries(mesh.geometry.attributes))
        assert.deepEqual(
          next.geometry.attributes[key].array,
          attribute.array,
          mesh.name + " " + key,
        );
      const p =
        before.doc.meshes[before.doc.nodes.find((n) => n.name === mesh.name).mesh].primitives[0];
      if (before.doc.materials[p.material].pbrMetallicRoughness.baseColorTexture)
        assert.ok(imageAt(variant, mesh.name).equals(imageAt(before, mesh.name)));
    }
  }
});
for (const [cut, donorId, meshName, bones] of [
  [fitted, "aether-illuga", "Illuga_Hair", 15],
  [short, "aether-short", "AetherShort_Hair", 11],
]) {
  test(meshName + " retains Oguri's original clips and adds independent joint motion", () => {
    const original = before;
    for (const clip of original.doc.animations) {
      const next = cut.doc.animations.find((c) => c.name === clip.name);
      assert.deepEqual(next.channels.slice(0, clip.channels.length), clip.channels);
      // Removing the old hair shifts accessor IDs. Compare decoded keyframes.
      const oldTracks = original.animations.find((c) => c.name === clip.name).tracks;
      const tracks = cut.animations.find((c) => c.name === clip.name).tracks;
      for (const [i, old] of oldTracks.entries()) {
        assert.equal(tracks[i].name, old.name);
        assert.deepEqual(tracks[i].times, old.times);
        assert.deepEqual(tracks[i].values, old.values);
        assert.equal(tracks[i].getInterpolation(), old.getInterpolation());
      }
      assert.equal(next.channels.length, clip.channels.length + bones);
    }
  });

  test(meshName + " retains original UVs, silhouette topology and unlit hair texture", async () => {
    const donor = await read(donorId);
    const a = donor.scene.getObjectByName(meshName),
      b = cut.scene.getObjectByName(meshName);
    assert(b?.isSkinnedMesh);
    assert.deepEqual(b.geometry.attributes.uv.array, a.geometry.attributes.uv.array);
    assert.deepEqual(b.geometry.index.array, a.geometry.index.array);
    function hair(asset) {
      const mat = asset.doc.materials.find((m) => m.name === meshName);
      assert(mat.extensions.KHR_materials_unlit);
      return asset.image(
        asset.doc.textures[mat.pbrMetallicRoughness.baseColorTexture.index].source,
      );
    }
    assert(hair(donor).equals(hair(cut)));
    assert.equal(b.skeleton.bones.filter((n) => n.name.startsWith(meshName)).length, bones);
  });

  test(
    meshName + " cloned fringe stays anchored to Oguri's head and tips move through the game clips",
    () => {
      const scene = clone(cut.scene);
      const mixer = new AnimationMixer(scene);
      const hair = scene.getObjectByName(meshName);
      const head = scene.getObjectByName("Head_0108");
      const { skinIndex, skinWeight, position } = hair.geometry.attributes;
      const parent = hair.skeleton.bones.indexOf(head);
      assert(parent >= 0);
      const roots = Array.from(
        { length: position.count },
        (_, i) => skinIndex.getX(i) === parent && skinWeight.getX(i) === 1,
      );
      const rest = head.matrixWorld.clone().invert().multiply(hair.matrixWorld);
      const reference = roots.map((_, i) =>
        hair.getVertexPosition(i, new Vector3()).applyMatrix4(rest),
      );
      const point = new Vector3(),
        toHead = new Matrix4();
      let motion = 0;
      for (const clip of cut.animations) {
        const action = mixer.clipAction(clip).play();
        for (const time of [0, 0.25, 0.5, 0.75]) {
          mixer.setTime(clip.duration * time);
          scene.updateMatrixWorld(true);
          toHead.copy(head.matrixWorld).invert().multiply(hair.matrixWorld);
          for (let i = 0; i < position.count; i++) {
            hair.getVertexPosition(i, point).applyMatrix4(toHead);
            assert(point.length() < 0.27, clip.name);
            const difference = point.distanceTo(reference[i]);
            if (roots[i]) assert(difference < 0.00001, clip.name);
            else motion = Math.max(motion, difference);
          }
        }
        action.stop();
      }
      assert(roots.filter(Boolean).length > (bones === 15 ? 2000 : 50));
      assert(motion > 0.0005 && motion < 0.07);
    },
  );
}
