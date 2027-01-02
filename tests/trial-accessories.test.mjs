import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import {
  createTrialAccessories,
  needsAccessorySource,
} from "../src/game/avatar/trial-accessories.ts";
import { createTrialProportions } from "../src/game/avatar/trial-proportions.ts";
import { sharedAssetUrl } from "../src/game/avatar/aether-hair.ts";
import { DEFAULT_EXPLORER } from "../src/identity/explorer.ts";
import { WARDROBE } from "../src/identity/wardrobe.ts";

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
loader.register(() => ({ name: "textureSlots", loadTexture: async () => new T.Texture() }));
async function asset(path) {
  const bytes = await readFile(new URL("../public" + path, import.meta.url));
  return loader.parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    "",
  );
}
const { scene: source } = await asset("/assets/characters/chibi-v4.glb");
const plain = { ...DEFAULT_EXPLORER, headwear: "none", back: "none" };
const sewn = ["awan-scarf", "awan-bag", "lensa-necklace", "lensa-bag"];
const slots = ["headwear", "eyewear", "audio", "hairDecoration", "neck", "bag", "back"];
for (const id of ["aether", "oguri"]) {
  const oguri = id === "oguri";
  const headName = oguri ? "Head_0108" : "mixamorigHead_06";
  const chestName = oguri ? "Chest_0106" : "mixamorigSpine2_04";
  test(
    id + " equips each rigid shop item on the correct bone without recoloring shared assets",
    async () => {
      const { scene } = await asset(sharedAssetUrl(id));
      for (const { id: key, slot, wing } of WARDROBE.filter((i) => slots.includes(i.slot))) {
        const look = { ...plain, [slot]: key };
        const required = needsAccessorySource(look);
        assert.equal(required, key !== "awan-eyewear" && !sewn.includes(key), key);
        const remove = createTrialAccessories(scene, id, required ? source : null, look);
        const bone = scene.getObjectByName(["neck", "back"].includes(slot) ? chestName : headName);
        if (sewn.includes(key)) {
          // These accessories follow multiple bones in the outfit draw (trial-outfit.test).
          // Equipping glasses or wings must not add a second, rigid copy.
          assert.equal(scene.getObjectByName("Socket_" + slot), undefined);
          assert.equal(scene.getObjectByName(key), undefined);
          remove();
          assert.equal(scene.getObjectByName("VisualAge"), undefined);
          continue;
        }
        if (key === "awan-eyewear") {
          const frame = bone.getObjectByName(key);
          assert.equal(frame.parent, bone);
          assert(frame.isMesh && frame.geometry.index.count > 0);
          assert(frame.geometry.attributes.position.array.every(Number.isFinite));
          let released = 0;
          frame.material.addEventListener("dispose", () => released++);
          frame.geometry.addEventListener("dispose", () => released++);
          remove();
          assert.equal(released, 2);
          assert.equal(scene.getObjectByName(key), undefined);
          continue;
        }
        const equipped = bone.getObjectByName("Socket_" + slot)?.children[0];
        assert.equal(equipped?.name, key);
        const original = source.getObjectByName("Socket_" + slot).getObjectByName(key);
        const mesh = equipped.getObjectByProperty("isMesh", true);
        const shared = original.getObjectByProperty("isMesh", true);
        assert.equal(mesh.geometry, shared.geometry, key);
        assert.notEqual(mesh.material, shared.material, key);
        let releases = 0;
        mesh.material.addEventListener("dispose", () => releases++);
        if (wing) {
          const hinge = equipped.children.find((n) => n.userData.wing);
          const rest = hinge.rotation.y;
          remove.update(0.1, "HIGH");
          assert.notEqual(hinge.rotation.y, rest, key);
        }
        remove();
        assert.equal(releases, 1, key);
        assert.equal(scene.getObjectByName("Socket_" + slot), undefined);
        assert.equal(scene.getObjectByName("VisualAge"), undefined);
      }
    },
  );
  test(
    id + " keeps glasses at eye level during movement and sizes headgear with the child rig",
    async () => {
      for (const hair of ["short", "salon-illuga", "salon-aether-short"]) {
        const { scene, animations } = await asset(sharedAssetUrl(id, hair));
        const props = createTrialProportions(scene, id);
        const look = {
          ...plain,
          eyewear: "round-glasses",
          hairDecoration: "star-clip",
          aura: "orbit",
        };
        const remove = createTrialAccessories(scene, id, source, look, hair);
        const head = scene.getObjectByName(headName);
        const pivot = head.getObjectByName("Socket_eyewear");
        const clip = head.getObjectByName("star-clip").getObjectByProperty("isMesh", true);
        assert.equal(clip.material.color.getHexString(), plain.colors.accessory.slice(1));
        const mixer = new T.AnimationMixer(scene);
        mixer.clipAction(animations.find((c) => c.name === "Run")).play();
        let adult;
        for (const age of ["adult", "child"]) {
          mixer.update(0.23);
          props.apply({ ...look, age }, "Run");
          scene.updateMatrixWorld(true);
          const scale = head.getWorldScale(new T.Vector3()).x;
          const center = head.worldToLocal(pivot.getWorldPosition(new T.Vector3()));
          if (age === "adult") {
            adult = scale;
            assert.ok(Math.abs(center.y * scale - (oguri ? 0.064 : 0.104)) < 0.006, hair);
          } else assert.ok(scale > adult * 1.15, hair);
          remove.update(0.1, "HIGH", true);
          assert.ok(scene.getObjectByName("MotionTrail"));
        }
        remove();
        assert.equal(scene.getObjectByName("MotionTrail"), undefined);
      }
    },
  );
}
