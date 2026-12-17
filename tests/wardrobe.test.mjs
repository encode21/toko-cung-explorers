import test from "node:test";
import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { WARDROBE, itemOwned, WARDROBE_SLOTS } from "../src/identity/wardrobe.ts";
import { DEFAULT_EXPLORER, normalizeExplorer, equipExplorer } from "../src/identity/explorer.ts";
import { createExplorerRig, EXPLORER_URL } from "../src/game/avatar/explorer-rig.ts";
const bytes = await readFile(new URL("../public" + EXPLORER_URL, import.meta.url));
const asset = await new GLTFLoader()
  .setMeshoptDecoder(MeshoptDecoder)
  .parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), "");
const equip = (a, item) =>
  item.preset
    ? normalizeExplorer({ ...a, ...item.preset, colors: { ...a.colors, ...item.colors } })
    : equipExplorer(a, item.slot, item.id);
function stats(scene) {
  let calls = 0,
    triangles = 0;
  scene.traverseVisible((o) => {
    if (o.isMesh) {
      calls++;
      triangles += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3;
    }
  });
  return { calls, triangles };
}
test("100 wearable items and 10 sets have valid IDs, presets, static thumbnails and clear ownership", async () => {
  assert.equal(WARDROBE.filter((i) => !i.preset).length, 100);
  assert.equal(WARDROBE.filter((i) => i.preset).length, 10);
  assert.equal(new Set(WARDROBE.map((i) => i.id)).size, WARDROBE.length);
  for (const item of WARDROBE) {
    assert.ok(Number.isInteger(item.price) && item.price >= 0);
    assert.ok(
      (await stat(new URL(`../public/assets/wardrobe/${item.id}.png`, import.meta.url))).size >
        1000,
    );
    if (item.preset)
      for (const [slot, id] of Object.entries(item.preset))
        assert.ok(id === "none" || WARDROBE.some((i) => i.id === id && i.slot === slot));
  }
  assert.equal(
    itemOwned(
      WARDROBE.find((i) => i.id === "hoodie"),
      [],
    ),
    false,
  );
  assert.equal(
    itemOwned(
      WARDROBE.find((i) => i.id === "set-streetwear"),
      ["hoodie", "cargo", "sneakers", "beanie", "sling-bag"],
    ),
    true,
  );
  const v1 = normalizeExplorer({ version: 1, headwear: "baseball-cap" });
  assert.equal(v1.version, 2);
  assert.equal(v1.top, "explorer-jacket");
});
test("every item selects actual geometry, distinct garment forms and animated pivots", () => {
  const a = createExplorerRig(asset.scene, asset.animations),
    b = createExplorerRig(asset.scene, asset.animations);
  b.apply(DEFAULT_EXPLORER);
  const peaks = [];
  const topShapes = new Set();
  for (const item of WARDROBE) {
    const config = equip(DEFAULT_EXPLORER, item);
    a.apply(config);
    for (const slot of WARDROBE_SLOTS) {
      if (["top", "bottom", "footwear"].includes(slot)) {
        const chosen = [];
        a.scene.traverseVisible((o) => {
          if (o.userData.wardrobeSlot !== slot) return;
          assert(
            o.userData.wardrobeId === config[slot] ||
              o.userData.wardrobeVariants?.includes(config[slot]),
            o.name,
          );
          if (o.userData.wardrobeId === config[slot]) {
            o.traverseVisible((mesh) => {
              if (mesh.isMesh) chosen.push(mesh);
            });
          }
        });
        assert.ok(chosen.length > 0);
      } else {
        const socket = a.scene.getObjectByName("Socket_" + slot);
        assert.deepEqual(
          socket.children.filter((o) => o.visible).map((o) => o.name),
          config[slot] === "none" ? [] : [config[slot]],
        );
      }
    }
    if (item.slot === "top") {
      const shape = [];
      a.scene.traverseVisible((o) => {
        if (o.isMesh && o.parent.userData.wardrobeSlot === "top")
          shape.push(o.geometry.attributes.position.array.join(","));
      });
      topShapes.add(shape.join("|"));
    }
    a.actions.get("Walk").play();
    for (let i = 0; i < 30; i++) {
      a.mixer.update(1 / 30);
      a.scene.updateMatrixWorld(true);
      a.scene.traverseVisible((o) => {
        assert.ok(o.matrixWorld.elements.every(Number.isFinite));
      });
    }
    peaks.push({ id: item.id, ...stats(a.scene) });
  }
  assert.equal(
    topShapes.size,
    WARDROBE.filter((i) => i.slot === "top").length,
    "geometrically distinct tops",
  );
  assert.equal(b.materials.get("jacket").color.getHexString(), "b92025");
  console.log("Wardrobe draw-call maximum", peaks.sort((a, b) => b.calls - a.calls)[0]);
  console.log("Wardrobe triangle maximum", peaks.sort((a, b) => b.triangles - a.triangles)[0]);
  a.dispose();
  b.dispose();
});
test("slot conflicts preserve compatible combinations", () => {
  let a = equipExplorer(DEFAULT_EXPLORER, "headwear", "cat-band");
  a = equipExplorer(a, "eyewear", "heart-glasses");
  a = equipExplorer(a, "back", "animal-pack");
  a = equipExplorer(a, "hairDecoration", "star-clip");
  assert.equal(a.headwear, "cat-band");
  assert.equal(a.eyewear, "heart-glasses");
  a = equipExplorer(a, "audio", "headphones");
  assert.equal(a.headwear, "none");
  assert.equal(a.back, "animal-pack");
  a = equipExplorer(a, "headwear", "bucket-hat");
  assert.equal(a.audio, "none");
  assert.equal(a.hairDecoration, "none");
  a = equipExplorer(a, "hairDecoration", "flower-clip");
  assert.equal(a.headwear, "none");
});

test("wings and aura animate independently, use the detail palette and respect the tier", () => {
  const rig = createExplorerRig(asset.scene, asset.animations);
  const config = equip(
    DEFAULT_EXPLORER,
    WARDROBE.find((item) => item.id === "set-festival"),
  );
  rig.apply(config);
  const wing = rig.scene.getObjectByName("monarch_Right");
  const aura = rig.scene.getObjectByName("Socket_aura");
  const sparks = aura.getObjectByProperty("isPoints", true);
  assert.equal(aura.parent.name, "VisualAge");
  const angle = wing.rotation.y;
  rig.updateEffects(0.2, "HIGH");
  assert.notEqual(wing.rotation.y, angle);
  assert(aura.rotation.y > 0 && sparks.visible);
  assert.equal(sparks.material.uniforms.tint.value.getHexString(), config.colors.glow.slice(1));
  const base = rig.materials.get("shoes").color.getHexString();
  rig.apply({ ...config, colors: { ...config.colors, laces: "#123456" } });
  assert.equal(rig.materials.get("laces").color.getHexString(), "123456");
  assert.equal(rig.materials.get("shoes").color.getHexString(), base);
  rig.updateEffects(0.5, "LOW");
  assert.equal(sparks.visible, false);
  assert.equal(aura.visible, true);
  rig.apply(equipExplorer(config, "back", "none"));
  assert.equal(wing.parent.visible, false);
  assert.equal(aura.visible, true);
  rig.apply(DEFAULT_EXPLORER);
  assert.equal(aura.visible, false);
  rig.dispose();
});

test("all eight wing pairs span the shoulders, flex at high quality and keep custom dyes", () => {
  const rig = createExplorerRig(asset.scene, asset.animations);
  const wings = WARDROBE.filter((item) => item.wing);
  assert.equal(wings.length, 8);
  for (const item of wings) {
    const look = equip(DEFAULT_EXPLORER, item);
    assert.equal(look.colors.backpack, item.colors.backpack);
    look.colors.backpack = "#9181af";
    const saved = equip(normalizeExplorer(look), item);
    assert.equal(saved.colors.backpack, "#9181af");
    rig.apply(saved);
    const group = rig.scene.getObjectByName("Socket_back").getObjectByName(item.id);
    assert.deepEqual(
      group.children.map((side) => side.userData.wing),
      [-1, 1],
    );
    rig.updateEffects(0.53, "HIGH");
    const [left, right] = group.children;
    assert.equal(left.rotation.z, -right.rotation.z);
    assert.ok(right.children.every((panel) => panel.morphTargetInfluences[0] > 0));
    rig.updateEffects(0.32, "MEDIUM");
    assert.ok(right.children.every((panel) => panel.morphTargetInfluences[0] === 0));
    assert.notEqual(right.rotation.z, 0);
    rig.updateEffects(0.19, "LOW");
    assert.equal(right.rotation.z, 0);
    const box = new T.Box3().setFromObject(group, true);
    const span = box.max.x - box.min.x;
    assert.ok(span > 3 && span < 4.5, item.id + " span " + span);
    assert.ok(box.min.y > 0, item.id);
    const { calls, triangles } = stats(group);
    assert.ok(calls <= 6 && triangles <= 4000, item.id);
  }
  rig.dispose();
});
