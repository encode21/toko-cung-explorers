import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { AnimationMixer, Group, ShaderLib, Texture, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { maleCuts } from "../src/identity/player-wardrobe.ts";
import { SALON_STYLES } from "../src/identity/avatar.ts";
import { sharedAssetUrl } from "../src/game/avatar/aether-hair.ts";
import { attachMaleHair, maleHairUrl } from "../src/game/avatar/male-hair.ts";
import { createTrialProportions, trialScale } from "../src/game/avatar/trial-proportions.ts";

async function readModel(url) {
  const bytes = await readFile(new URL("../public" + url, import.meta.url));
  // Node has no image decoder. Keep GLTFLoader's actual material and UV handling.
  return new GLTFLoader()
    .register(() => ({ name: "SkipImages", loadTexture: async () => new Texture() }))
    .parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), "");
}
function compile(mesh) {
  const shader = { ...ShaderLib.basic, uniforms: {} };
  mesh.material.onBeforeCompile(shader);
  return shader;
}

const base = await readModel(sharedAssetUrl("aether"));
test("only the eight male salon IDs resolve to stand-alone assets", () => {
  assert.equal(maleCuts.length, 8);
  for (const id of maleCuts) {
    assert.equal(maleHairUrl("aether", id), "/assets/characters/hair/" + id + ".glb");
    assert.equal(sharedAssetUrl("aether", id), sharedAssetUrl("aether"));
    for (const other of ["oguri", "valeriy", null]) assert.equal(maleHairUrl(other, id), undefined);
  }
  for (const invalid of ["short", "salon-illuga", "../male", "constructor", "__proto__", null])
    assert.equal(maleHairUrl("aether", invalid), undefined);
  const actor = clone(base.scene);
  assert.equal(attachMaleHair(actor, new Group(), maleCuts[0]), undefined);
  assert(actor.getObjectByName("Valeriy_Hair").visible);
});

for (const style of maleCuts) {
  test(style + " loads as one opaque mesh and follows the existing head in motion", async () => {
    const asset = await readModel(maleHairUrl("aether", style));
    const data = asset.parser.json;
    assert.equal(asset.animations.length, 0);
    assert.equal(data.skins?.length ?? 0, 0);
    assert.equal(data.meshes.length, 1);
    assert.equal(data.meshes[0].primitives.length, 1);
    assert.equal(data.materials.length, 1);
    assert(data.images.every((image) => image.bufferView !== undefined));
    const source = asset.scene.getObjectByProperty("isMesh", true);
    assert(source.material.isMeshBasicMaterial && !source.material.transparent);
    assert(source.geometry.index.count > 0);
    for (const name of ["position", "normal", "uv"])
      assert(source.geometry.getAttribute(name).array.every(Number.isFinite));
    const actor = clone(base.scene);
    const mixer = new AnimationMixer(actor);
    const head = actor.getObjectByName("mixamorigHead_06");
    const starter = actor.getObjectByName("Valeriy_Hair");
    const natural = SALON_STYLES.find((s) => s.id === style).colors.hair;
    const detach = attachMaleHair(actor, asset.scene, style, natural);
    const lock = actor.getObjectByName("HairLocks_" + style);
    assert.equal(lock.parent, head);
    assert.equal(lock.geometry, source.geometry);
    assert.equal(lock.material.map, source.material.map);
    assert(lock.material.vertexColors && lock.geometry.hasAttribute("color"));
    assert(!starter.visible);
    assert(actor.getObjectByName("Object_8").visible && actor.getObjectByName("Object_9").visible);
    const shader = compile(lock);
    assert.deepEqual(shader.uniforms.hairRoot.value.toArray(), [1, 1, 1]);
    assert.deepEqual(shader.uniforms.hairTip.value.toArray(), [1, 1, 1]);
    assert.match(shader.vertexShader, /freeTip/);
    assert.match(shader.fragmentShader, /rim \* cool/);
    const proportions = createTrialProportions(actor, "aether");
    for (const [age, build] of [
      ["adult", "regular"],
      ["child", "slim"],
    ]) {
      const look = { age, build };
      actor.scale.setScalar(trialScale("aether", look));
      for (const clip of base.animations) {
        proportions.restore();
        mixer.stopAllAction();
        mixer.clipAction(clip).reset().play();
        mixer.update(clip.duration * 0.37);
        proportions.apply(look, clip.name);
        actor.updateMatrixWorld(true);
        const pivot = head.getWorldPosition(new Vector3());
        assert(pivot.distanceTo(lock.getWorldPosition(new Vector3())) < 1e-5, clip.name);
        const scale = trialScale("aether", look) * (age === "child" ? 1.1747 : 1);
        assert(Math.abs(lock.getWorldScale(new Vector3()).x - scale) < 1e-5, clip.name);
      }
    }
    mixer.stopAllAction();
    mixer.uncacheRoot(actor);
    detach();
    assert(starter.visible && !lock.parent);
  });

  test(style + " isolates dye, tip movement and swaps across two wearers", async () => {
    const { scene } = await readModel(maleHairUrl("aether", style));
    const first = clone(base.scene),
      other = clone(base.scene);
    const starter = first.getObjectByName("Valeriy_Hair");
    const head = first.getObjectByName("mixamorigHead_06");
    const mounted = attachMaleHair(
      first,
      scene,
      style,
      "#21233f",
      "explorer-cap",
      undefined,
      "midnight-comet-top",
    );
    const second = attachMaleHair(other, scene, style);
    const covered = head.getObjectByName("HairHat_" + style);
    const uncovered = other.getObjectByName("HairLocks_" + style);
    assert.equal(covered.geometry, uncovered.geometry);
    assert.notEqual(covered.material, uncovered.material);
    const dyed = compile(covered).uniforms;
    const plain = compile(uncovered).uniforms;
    assert.equal(dyed.hairHat.value, 1);
    assert.equal(
      dyed.hairDyeStart.value,
      ["salon-teal-top-knot", "salon-silver-crop"].includes(style) ? 0.32 : 0,
    );
    assert.equal(plain.hairHat.value, 0);
    assert.equal(
      dyed.hairSideTuck.value,
      ["salon-bara-pendek", "salon-surya"].includes(style) ? 0.25 : 0,
    );
    assert.equal(plain.hairSideTuck.value, 0);
    first.updateMatrixWorld(true);
    covered.onBeforeRender();
    const baseline = dyed.hairNape.value.y;
    head.rotateX(-0.4);
    first.updateMatrixWorld(true);
    covered.onBeforeRender();
    assert(dyed.hairNape.value.y > baseline && baseline > 0);
    assert.equal(plain.hairNape.value.y, 0);
    assert(!dyed.hairRoot.value.equals(dyed.hairTip.value));
    assert.deepEqual(plain.hairRoot.value.toArray(), [1, 1, 1]);
    for (let i = 0; i < 12; ++i) {
      head.rotation.y += 0.035;
      mounted.update(1 / 30, "HIGH", 7.4);
    }
    assert(dyed.hairMotion.value.every((x) => Math.abs(x) > 0));
    assert.deepEqual(plain.hairMotion.value, [0, 0]);
    mounted.update(1 / 30, "LOW", 7.4);
    assert.deepEqual(dyed.hairMotion.value, [0, 0]);
    let released = 0;
    covered.material.addEventListener("dispose", () => ++released);
    const replacement = attachMaleHair(first, scene, style);
    mounted();
    assert.equal(released, 1);
    assert(!starter.visible);
    assert.deepEqual(
      head.children.filter((n) => n.userData.hairStyle).map((n) => n.name),
      ["HairLocks_" + style],
    );
    replacement();
    assert(starter.visible && !covered.parent);
    assert(uncovered.parent && uncovered.visible);
    second();
  });
}

for (const style of ["salon-bara-pendek", "salon-surya"]) {
  test(style + " keeps the silhouette and matching motion across atlas seams", async () => {
    const { scene } = await readModel(maleHairUrl("aether", style));
    const { geometry, material } = scene.getObjectByProperty("isMesh", true);
    const { position, uv, uv1 } = geometry.attributes;
    assert.equal(material.map.channel, 1);
    assert.equal(uv1.count, position.count);
    assert(uv1.array.every(Number.isFinite));
    assert(geometry.index.count / 3 <= (style === "salon-surya" ? 6000 : 3000));
    geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox;
    if (style === "salon-surya") {
      // Keep the cowlick and both tapered locks below the ears.
      assert(max.y > 0.335 && max.y < 0.35);
      assert(min.y > -0.04 && min.y < -0.02);
      const ends = new Set();
      for (let i = 0; i < position.count; i++) {
        if (position.getY(i) < -0.02) ends.add(Math.sign(position.getX(i)));
      }
      assert.deepEqual(ends, new Set([-1, 1]));
    } else {
      // Metres above the head pivot. The original top tufts reach 0.33 m
      // and the long tail hangs far below the neck.
      assert(min.y > 0.025 && min.y < 0.05);
      assert(max.y > 0.285 && max.y < 0.305);
    }
    const seams = new Map();
    for (let i = 0; i < position.count; i++) {
      const point = new Vector3().fromBufferAttribute(position, i);
      const key = point
        .toArray()
        .map((v) => Math.round(v * 1e6))
        .join(",");
      const weight = [uv.getX(i), uv.getY(i)];
      if (seams.has(key)) assert.deepEqual(weight, seams.get(key));
      else seams.set(key, weight);
    }
    assert(seams.size < position.count);
  });
}
