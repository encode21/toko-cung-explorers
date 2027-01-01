import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { MeshBasicMaterial, Scene, ShaderLib, Texture } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { dyeFittedHair, sharedAssetUrl } from "../src/game/avatar/aether-hair.ts";
import { characterNight, lightCharacter } from "../src/game/avatar/trial-lighting.ts";
import { applyTrialSkin } from "../src/game/avatar/trial-skin.ts";

for (const model of ["aether", "oguri"]) {
  test(
    model + " lighting follows the scene without replacing skin, hand or hair dyes",
    async () => {
      const world = new Scene();
      const preview = new Scene();
      const night = characterNight(world);
      assert.equal(night, characterNight(world));
      for (const hair of ["short", "salon-illuga", "salon-aether-short"]) {
        const bytes = await readFile(
          new URL("../public" + sharedAssetUrl(model, hair), import.meta.url),
        );
        const { scene: bind } = await new GLTFLoader()
          .register(() => ({
            name: "SkipTextures",
            loadMaterial: async () => new MeshBasicMaterial({ map: new Texture() }),
          }))
          .parseAsync(
            bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
            "",
          );
        const rig = clone(bind);
        const skin = applyTrialSkin(rig, model, "#8d5a3b");
        const dye = dyeFittedHair(rig, hair, "#21233F");
        const reset = lightCharacter(rig, bind, night);
        const shaders = new Map();
        let released = 0;
        rig.traverse((part) => {
          if (!part.isSkinnedMesh) return;
          const src = bind.getObjectByName(part.name);
          assert.equal(src.geometry, part.geometry);
          assert.notEqual(src.material, part.material);
          assert.equal(src.material.map, part.material.map);
          assert.ok(part.geometry.hasAttribute("normal"));
          const shader = { ...ShaderLib.basic, uniforms: {} };
          part.material.onBeforeCompile(shader);
          night.value = 1;
          assert.equal(shader.uniforms.characterNight.value, 1);
          assert.equal(characterNight(preview).value, 0);
          assert.ok(
            shader.vertexShader.indexOf("vCharacterNormal =") >
              shader.vertexShader.indexOf("<skinnormal_vertex>"),
          );
          assert.match(shader.fragmentShader, /rim \* cool/);
          assert.match(
            shader.fragmentShader,
            /outgoingLight = lit[^]*<opaque_fragment>[^]*<fog_fragment>/,
          );
          part.material.addEventListener("dispose", () => released++);
          shaders.set(part.name, shader);
        });
        const face = shaders.get(model === "aether" ? "Object_9" : "Object_713");
        assert.ok(face.uniforms.faceCenter.value.isVector3);
        assert.match(face.vertexShader, /objectNormal = mix[^]*<skinnormal_vertex>/);
        assert.ok(face.uniforms.skinTint);
        assert.match(face.fragmentShader, /vec3 n = normalize\(vCharacterNormal\);/);
        if (model === "aether")
          assert.equal(shaders.get("Object_7").uniforms.handSkin.value.getHexString(), "8d5a3b");
        if (dye) {
          const lock = shaders.get(hair === "salon-illuga" ? "Illuga_Hair" : "AetherShort_Hair");
          assert.ok(lock.uniforms.hairTip);
          assert.match(lock.fragmentShader, /mix\(hairRoot, hairTip[^]*outgoingLight = lit/);
        }
        reset();
        dye?.();
        skin();
        assert.equal(released, shaders.size);
        for (const name of shaders.keys())
          assert.equal(rig.getObjectByName(name).material, bind.getObjectByName(name).material);
      }
    },
  );
}
