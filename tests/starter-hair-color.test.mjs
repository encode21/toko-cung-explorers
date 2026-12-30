import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { DoubleSide, FrontSide, ShaderLib } from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { EXPLORER_URL, createExplorerRig } from "../src/game/avatar/explorer-rig.ts";
import { DEFAULT_EXPLORER } from "../src/identity/explorer.ts";
import { HAIR_STYLES } from "../src/identity/avatar.ts";
import { fibers } from "../src/game/avatar/salon/silk.ts";

const data = await readFile(new URL("../public" + EXPLORER_URL, import.meta.url));
const model = await new GLTFLoader()
  .setMeshoptDecoder(MeshoptDecoder)
  .parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength), "");

test("starter locks and brim pieces retain density and stay within the close-view budget", () => {
  for (const { id } of HAIR_STYLES) {
    if (id === "hijab") continue;
    const hair = id === "cap" ? "short" : id;
    for (const prefix of ["HairLocks_", "HairHat_"]) {
      const name = prefix + hair;
      const main = model.scene.getObjectByName(name);
      const fine = model.scene.getObjectByName(name + "_Wisps");
      const triangles = (main.geometry.index.count + (fine?.geometry.index.count ?? 0)) / 3;
      assert(triangles <= (["buzz", "short", "sidepart"].includes(hair) ? 2500 : 4500), name);
      const { color, position } = main.geometry.attributes;
      assert.equal(color.count, position.count);
      const density = Array.from({ length: color.count }, (_, i) => color.getX(i));
      assert(density.every((v) => v >= 0 && v <= 1));
      assert(Math.max(...density) > 0.8, name);
      const min = Math.min(...density);
      if (["buzz", "short", "sidepart", "spiky"].includes(hair)) assert(min < 0.1, name);
      else assert(min > 0.46, name);
    }
  }
});

test("swatches share one fiber source while skin, dye, silhouette and visible hem stay local to the rig", (t) => {
  const rig = createExplorerRig(model.scene, model.animations);
  const other = createExplorerRig(model.scene, model.animations);
  t.after(() => {
    rig.dispose();
    other.dispose();
  });
  function wear(target, hair, skin, dye, silhouette = false) {
    target.apply(
      {
        ...DEFAULT_EXPLORER,
        headwear: "none",
        colors: { ...DEFAULT_EXPLORER.colors, skin, hair: dye },
      },
      silhouette,
      { hair, expression: "smile" },
    );
    const material = target.materials.get("HairFiber");
    assert.equal(material.map.source, fibers().source);
    assert.equal(target.materials.get("HairWisps").map.source, fibers().source);
    assert.equal(material.transparent, false);
    return material;
  }
  function palette(material) {
    const shader = { uniforms: {}, fragmentShader: ShaderLib.standard.fragmentShader };
    material.onBeforeCompile(shader);
    return shader.uniforms;
  }
  const first = wear(rig, "short", "#f6d7bd", "#21233f");
  const one = palette(first);
  const second = wear(other, "waves", "#8d5a3b", "#673951");
  const two = palette(second);
  assert.equal(one.skinTone.value.getHexString(), "f6d7bd");
  assert.equal(two.skinTone.value.getHexString(), "8d5a3b");
  assert.equal(one.strandTip.value.getHexString(), "71beff");
  assert.equal(two.strandTip.value.getHexString(), "ffacc3");
  assert.equal(first.side, FrontSide);
  assert.equal(second.side, DoubleSide);
  wear(other, "buzz", "#8d5a3b", "#673951", true);
  assert.equal(second.side, FrontSide);
  assert.equal(two.skinTone.value.getHexString(), "131b24");
  assert.equal(one.skinTone.value.getHexString(), "f6d7bd");
  wear(other, "bob", "#eac09a", "#ffffff");
  assert.equal(second.side, DoubleSide);
  assert.equal(two.skinTone.value.getHexString(), "eac09a");
  assert.equal(two.strandTip.value.getHexString(), "ffffff");
});
