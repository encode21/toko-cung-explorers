import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { AnimationMixer, Matrix4, MeshBasicMaterial, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";

async function read(name) {
  const file = await readFile(
    new URL("../public/assets/characters/" + name + "-v1.glb", import.meta.url),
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
const fitted = await read("oguri-illuga");

test("Illuga replaces the ponytail while preserving Oguri's ears, eyes, face, tail, outfit and clips", async () => {
  const original = await read("oguri");
  for (const mesh of original.scene.children.filter((o) => o.isSkinnedMesh)) {
    if (mesh.name === "Object_715") continue;
    const next = fitted.scene.getObjectByName(mesh.name);
    assert(next?.isSkinnedMesh, mesh.name);
    assert.deepEqual(next.geometry.index.array, mesh.geometry.index.array);
    for (const [key, attribute] of Object.entries(mesh.geometry.attributes))
      assert.deepEqual(next.geometry.attributes[key].array, attribute.array, mesh.name + " " + key);
  }
  original.doc.images.forEach((_, index) =>
    assert(original.image(index).equals(fitted.image(index))),
  );
  const ears = fitted.scene.getObjectByName("Object_715");
  assert.equal(ears.geometry.index.count, 600 * 3);
  const pos = ears.geometry.attributes.position;
  // Check each ear, independently of the vertices on the decorative cuff.
  for (const side of [-1, 1]) {
    const y = Array.from({ length: pos.count }, (_, i) => i)
      .filter((i) => side * pos.getX(i) > 0)
      .map((i) => pos.getY(i));
    assert(Math.min(...y) > 1.59 && Math.min(...y) < 1.615);
    assert(Math.max(...y) > 1.73);
  }
  assert.equal(fitted.animations.length, 52);
  for (const clip of original.doc.animations) {
    const next = fitted.doc.animations.find((c) => c.name === clip.name);
    assert.deepEqual(next.channels.slice(0, clip.channels.length), clip.channels);
    assert.deepEqual(next.samplers.slice(0, clip.samplers.length), clip.samplers);
    assert.equal(next.channels.length, clip.channels.length + 15);
  }
});

test("Oguri retains Illuga's original UVs, silhouette topology and unlit hair texture", async () => {
  const donor = await read("aether-illuga");
  const a = donor.scene.getObjectByName("Illuga_Hair"),
    b = fitted.scene.getObjectByName("Illuga_Hair");
  assert(b?.isSkinnedMesh);
  assert.deepEqual(b.geometry.attributes.uv.array, a.geometry.attributes.uv.array);
  assert.deepEqual(b.geometry.index.array, a.geometry.index.array);
  function hair(asset) {
    const mat = asset.doc.materials.find((m) => m.name === "Illuga_Hair");
    assert(mat.extensions.KHR_materials_unlit);
    return asset.image(asset.doc.textures[mat.pbrMetallicRoughness.baseColorTexture.index].source);
  }
  assert(hair(donor).equals(hair(fitted)));
  assert.equal(b.skeleton.bones.filter((n) => n.name.startsWith("Illuga_")).length, 15);
});

test("the cloned fringe stays anchored to Oguri's head and tips move through the game clips", () => {
  const scene = clone(fitted.scene);
  const mixer = new AnimationMixer(scene);
  const hair = scene.getObjectByName("Illuga_Hair");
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
  for (const clip of fitted.animations) {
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
  assert(roots.filter(Boolean).length > 2000);
  assert(motion > 0.0005 && motion < 0.07);
});
