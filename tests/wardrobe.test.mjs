import { canWear as supports, incompatibleGarment } from "../src/identity/garment-variants.ts";
import { modelGender } from "./fixtures/collections/queue.mjs";
import { outfitPieces, wearSet, wearingSet, takeOffSet } from "../src/identity/outfit.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { WARDROBE, itemOwned, WARDROBE_SLOTS, isSeparate } from "../src/identity/wardrobe.ts";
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
const usesFittedAssets = (item) => isSeparate(item) || item.setOnly;
test("138 wearables, 92 salon styles, three expressions and 18 sets have valid IDs, presets, static thumbnails and clear ownership", async () => {
  assert.equal(WARDROBE.filter((i) => WARDROBE_SLOTS.includes(i.slot)).length, 138);
  assert.equal(WARDROBE.filter((i) => i.slot === "hair").length, 92);
  assert.equal(WARDROBE.filter((i) => i.preset).length, 18);
  assert.equal(WARDROBE.filter((i) => i.slot === "expression").length, 3);
  assert.equal(new Set(WARDROBE.map((i) => i.id)).size, WARDROBE.length);
  for (const item of WARDROBE) {
    assert.ok(Number.isInteger(item.price) && item.price >= 0);
    const variants = usesFittedAssets(item)
      ? ["-aether", "-oguri"].filter((s) => supports(item.id, modelGender(s.slice(1))))
      : [""];
    assert.ok(variants.length, item.id);
    for (const variant of variants) {
      const url = new URL(`../public/assets/wardrobe/${item.id}${variant}.png`, import.meta.url);
      assert.ok((await stat(url)).size > 1000, url.pathname);
    }
    if (item.setOnly) {
      assert.deepEqual(Object.keys(item.preset), ["top", "bottom", "footwear"]);
      for (const id of Object.values(item.preset)) assert(!WARDROBE.some((i) => i.id === id));
    } else if (item.preset)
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
test("every original Explorer item selects actual geometry, distinct garment forms and animated pivots", () => {
  const a = createExplorerRig(asset.scene, asset.animations),
    b = createExplorerRig(asset.scene, asset.animations);
  b.apply(DEFAULT_EXPLORER);
  const peaks = [];
  const topShapes = new Set();
  // Awan and Lensa accessories are fitted directly to the playable models.
  const original = WARDROBE.filter(
    (item) =>
      !usesFittedAssets(item) &&
      !["awan-eyewear", "awan-scarf", "awan-bag", "lensa-necklace", "lensa-bag"].includes(item.id),
  );
  assert.equal(original.length, 225);
  for (const item of original) {
    const hair = item.slot === "hair";
    const config =
      hair || item.slot === "expression"
        ? { ...DEFAULT_EXPLORER, headwear: "none" }
        : equip(
            {
              ...DEFAULT_EXPLORER,
              gender: incompatibleGarment(item.id, "male") ? "female" : "male",
            },
            item,
          );
    if (["top", "bottom", "footwear"].includes(item.slot)) assert.equal(config[item.slot], item.id);
    for (const slot of ["top", "bottom", "footwear"])
      assert.ok(!incompatibleGarment(config[slot], config.gender), item.id);
    const identity = {
      hair: hair ? item.id : (item.preset?.hair ?? "short"),
      expression: item.slot === "expression" ? item.id : (item.preset?.expression ?? "smile"),
    };
    a.apply(config, false, identity);
    if (identity.expression !== "smile")
      assert(a.scene.getObjectByName(identity.expression + "-eyes")?.visible);
    if (hair) assert.ok(a.scene.getObjectByName("HairLocks_" + item.id)?.visible);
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
      } else if (slot === "bag") {
        assert.equal(config[slot], "none");
      } else if (slot === "aura") {
        assert.equal(!!a.scene.getObjectByName("MotionTrail"), config.aura !== "none");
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
    original.filter((i) => i.slot === "top").length,
    "geometrically distinct tops",
  );
  assert.equal(b.materials.get("jacket").color.getHexString(), "b92025");
  console.log("Wardrobe draw-call maximum", peaks.sort((a, b) => b.calls - a.calls)[0]);
  console.log("Wardrobe triangle maximum", peaks.sort((a, b) => b.triangles - a.triangles)[0]);
  a.dispose();
  b.dispose();
});
test("legacy Explorer falls back only for missing cuts without changing a fitted profile", (t) => {
  const rig = createExplorerRig(asset.scene, asset.animations);
  t.after(() => rig.dispose());
  const base = { ...DEFAULT_EXPLORER, top: "hoodie", bottom: "cargo", footwear: "sneakers" };
  for (const item of WARDROBE.filter(usesFittedAssets)) {
    const fitted = equip({ ...base, gender: supports(item.id, "male") ? "male" : "female" }, item);
    const saved = structuredClone(fitted);
    rig.apply(fitted);
    assert.deepEqual(fitted, saved);
    const visible = new Set();
    rig.scene.traverseVisible((o) => {
      if (o.userData.wardrobeSlot) visible.add(o.userData.wardrobeId);
    });
    for (const slot of ["top", "bottom", "footwear"]) {
      const expected = item.setOnly || item.slot === slot ? DEFAULT_EXPLORER[slot] : base[slot];
      assert(visible.has(expected), item.id + " " + expected);
    }
  }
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

test("built-in wing and outfit auras are independent of purchased movement trails", () => {
  const rig = createExplorerRig(asset.scene, asset.animations);
  const find = (name) => rig.scene.getObjectByName(name);
  const festival = WARDROBE.find((i) => i.id === "set-festival");
  const look = equip(DEFAULT_EXPLORER, festival);
  assert.equal(look.aura, "none");
  assert.ok(WARDROBE.every((i) => !i.preset?.aura && !i.preset?.trailing));
  rig.apply(look);
  assert.equal(find("Socket_aura"), undefined);
  assert.equal(find("MotionTrail"), undefined);
  assert.equal(find("WingAura"), undefined);
  assert.equal(find("OutfitAura").parent.name, "VisualAge");
  const base = rig.materials.get("shoes").color.getHexString();
  rig.apply({ ...look, back: "none", colors: { ...look.colors, laces: "#123456" } });
  assert.ok(find("OutfitAura"));
  assert.equal(rig.materials.get("laces").color.getHexString(), "123456");
  assert.equal(rig.materials.get("shoes").color.getHexString(), base);
  const combined = equipExplorer(equipExplorer(look, "back", "turbo"), "aura", "frost");
  rig.apply(combined);
  const wing = find("turbo_Right");
  const angle = wing.rotation.y;
  rig.updateEffects(0.2, "HIGH");
  assert.notEqual(wing.rotation.y, angle);
  assert.ok(wing.getObjectByName("WingAura"));
  assert.ok(find("OutfitAura"));
  assert.equal(find("MotionTrail").visible, false);
  rig.apply({ ...combined, top: "tshirt" });
  assert.equal(find("OutfitAura"), undefined);
  assert.ok(find("WingAura"));
  rig.apply({ ...combined, back: "none" });
  assert.equal(find("WingAura"), undefined);
  rig.updateEffects(0.1, "LOW", false, true);
  assert.equal(find("MotionTrail").visible, true);
  rig.apply(combined, true);
  for (const key of ["MotionTrail", "WingAura", "OutfitAura"]) assert.equal(find(key), undefined);
  rig.dispose();
});

test("car boarding, driver and passenger poses hide only the equipped wings until exit", () => {
  const rig = createExplorerRig(asset.scene, asset.animations);
  const socket = rig.scene.getObjectByName("Socket_back");
  for (const item of WARDROBE.filter((item) => item.wing)) {
    const look = equip(DEFAULT_EXPLORER, item);
    rig.apply(look);
    const wings = socket.getObjectByName(item.id);
    for (const pose of ["RideBoard", "RideDrive", "RidePassenger", "RideBoard"]) {
      rig.updateProportions(pose);
      assert.equal(wings.visible, false, item.id + " " + pose);
      assert.equal(look.back, item.id);
    }
    for (const pose of ["Idle", "RideMount", "RideBike", "Sit"]) {
      rig.updateProportions(pose);
      assert.equal(wings.visible, true);
    }
  }
  rig.apply(equipExplorer(DEFAULT_EXPLORER, "back", "mini-pack"));
  rig.updateProportions("RidePassenger");
  assert.deepEqual(
    socket.children.filter((o) => o.visible).map((o) => o.name),
    ["mini-pack"],
  );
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
    assert.equal(!!right.getObjectByName("WingAura"), !!item.auraColor);
    assert.equal(left.rotation.z, -right.rotation.z);
    assert.ok(
      right.children.filter((o) => o.isMesh).every((panel) => panel.morphTargetInfluences[0] > 0),
    );
    rig.updateEffects(0.32, "MEDIUM");
    assert.ok(
      right.children.filter((o) => o.isMesh).every((panel) => panel.morphTargetInfluences[0] === 0),
    );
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

test("movement trails follow real steps, retain corners and fade when movement stops", () => {
  const rig = createExplorerRig(asset.scene, asset.animations);
  const foot = new T.Vector3(8, 0.1, -4);
  const step = () => {
    rig.scene.position.copy(foot);
    rig.updateEffects(1 / 30, "HIGH", true);
  };
  rig.apply(DEFAULT_EXPLORER);
  step();
  assert.equal(rig.scene.getObjectByName("MotionTrail"), undefined);
  const look = equipExplorer(DEFAULT_EXPLORER, "aura", "sakura-rain");
  look.colors.glow = "#e094ca";
  look.neck = "crystal-pendant";
  look.colors.accessory = "#32a7bb";
  rig.apply(look);
  const trail = rig.scene.getObjectByName("MotionTrail");
  assert.equal(trail.material.uniforms.tint.value.getHexString(), "e094ca");
  assert.equal(rig.materials.get("glow").color.getHexString(), "32a7bb");
  for (let i = 0; i < 5; i++) step();
  assert.equal(trail.visible, false);
  for (let i = 0; i < 8; i++) {
    foot.x += 0.14;
    step();
  }
  rig.scene.rotation.y = Math.PI / 2;
  for (let i = 0; i < 8; i++) {
    foot.z += 0.14;
    step();
  }
  assert.ok(trail.visible);
  const p = trail.geometry.attributes.position;
  assert.ok(p.getZ(0) > -3.3);
  assert.ok(Math.abs((p.getY(0) + p.getY(2)) / 2 - foot.y - 1.25 * 0.88) < 0.01, "torso height");
  const tail = trail.geometry.index.getX(trail.geometry.drawRange.count - 1);
  assert.ok(p.getX(tail) < 8.9 && p.getZ(tail) < -3.6, "previous steps stay on the old path");
  rig.updateEffects(0.3, "HIGH");
  assert.ok(trail.visible);
  rig.updateEffects(1.6, "HIGH");
  assert.equal(trail.visible, false);
  rig.dispose();
  assert.equal(trail.parent, null);
});

test("each trail uses its own motif and clears history on warp, unequip or silhouette", () => {
  const rig = createExplorerRig(asset.scene, asset.animations);
  const motifs = new Set();
  const at = new T.Vector3();
  const move = () => {
    rig.scene.position.copy(at);
    rig.updateEffects(0.1, "LOW", true);
  };
  for (const item of WARDROBE.filter((i) => i.slot === "aura")) {
    rig.apply(equip(DEFAULT_EXPLORER, item));
    const trail = rig.scene.getObjectByName("MotionTrail");
    assert.equal(trail.visible, false);
    motifs.add(trail.material.uniforms.motif.value);
    move();
    at.z += 0.4;
    move();
    assert.ok(trail.visible);
  }
  assert.equal(motifs.size, 6);
  assert.ok(!motifs.has(-1));
  const trail = rig.scene.getObjectByName("MotionTrail");
  at.x += 20;
  move();
  assert.equal(trail.visible, false);
  at.x += 0.4;
  move();
  assert.ok(trail.visible);
  rig.apply(DEFAULT_EXPLORER);
  assert.equal(trail.visible, false);
  rig.apply(equipExplorer(DEFAULT_EXPLORER, "aura", "orbit"), true);
  move();
  at.x += 0.4;
  move();
  assert.equal(trail.visible, false);
  rig.dispose();
});

test("outfit offers restore the equipped look and grant only the listed parts", () => {
  const original = {
    hair: "braids",
    expression: "wink",
    explorer: normalizeExplorer({
      ...DEFAULT_EXPLORER,
      age: "child",
      gender: "female",
      build: "heavy",
      aura: WARDROBE.find((item) => item.slot === "aura").id,
    }),
  };
  const set = (id) => WARDROBE.find((item) => item.id === id);
  const parts = (id) => Object.values(set(id).preset).filter((p) => p !== "none");
  for (const [id, count, price, sum] of [
    ["set-forest", 7, 69000, 89000],
    ["set-gloomy", 7, 49000, 69000],
    ["set-oasis", 7, 79000, 109000],
    ["set-oasis-look", 2, 49000, 69000],
    ["set-oasis-dress", 5, 40000, 40000],
  ]) {
    const item = set(id);
    const worn = wearSet(original, item);
    assert.equal(parts(id).length, count);
    assert.equal(item.price, price);
    assert.equal(
      parts(id).reduce((s, p) => s + set(p).price, 0),
      sum,
    );
    assert(!itemOwned(item, parts(id).slice(1)));
    assert(itemOwned(item, parts(id)));
    assert(wearingSet(worn, item));
    assert(!wearingSet(original, item));
    for (const key of ["age", "build", "aura"])
      assert.equal(worn.explorer[key], original.explorer[key]);
    assert.equal(worn.explorer.colors.skin, original.explorer.colors.skin);
    assert.deepEqual(takeOffSet(worn, item, original), original);
  }
  const look = wearSet(original, set("set-oasis-look"));
  const clothes = wearSet(original, set("set-oasis-dress"));
  assert.equal(look.explorer.top, original.explorer.top);
  assert.equal(look.explorer.headwear, "none");
  assert.equal(clothes.expression, original.expression);
  assert.equal(clothes.hair, original.hair);
  assert.equal(clothes.explorer.colors.hair, original.explorer.colors.hair);
  assert(!itemOwned(set("set-oasis"), parts("set-oasis-look")));
  assert(!itemOwned(set("set-oasis"), parts("set-oasis-dress")));
  assert(itemOwned(set("set-oasis"), [...parts("set-oasis-look"), ...parts("set-oasis-dress")]));
  assert.deepEqual(wearSet(look, set("set-oasis-dress")), wearSet(original, set("set-oasis")));
});

test("forest dress pairs two owned parts, keeps the eyes on the eyelids and releases the crown", (t) => {
  const set = WARDROBE.find((i) => i.id === "set-forest");
  const parts = Object.values(set.preset)
    .filter((id) => id !== "none")
    .map((id) => WARDROBE.find((i) => i.id === id));
  const buttons = outfitPieces(parts);
  assert.equal(buttons.length, 6);
  const dress = buttons.find((b) => b.id === "forest-dress");
  assert.deepEqual(
    dress.items.map((i) => i.id),
    ["forest-dress", "forest-skirt"],
  );
  const partial = parts.filter((p) => p.id !== "forest-skirt").map((p) => p.id);
  assert(!dress.items.every((p) => itemOwned(p, partial)));
  assert(!itemOwned(set, partial));
  const rig = createExplorerRig(asset.scene, asset.animations);
  t.after(() => rig.dispose());
  const base = {
    hair: "pixie",
    expression: "smile",
    explorer: { ...DEFAULT_EXPLORER, gender: "female" },
  };
  const current = wearSet(base, set);
  rig.apply(current.explorer, false, current);
  const find = (n) => rig.scene.getObjectByName(n);
  assert.equal(find("face-forest-eyes").parent.name, "Eyelids");
  assert(find("face-forest-eyes").visible && find("face-forest-brows").visible);
  assert(!find("face-oasis-eyes").visible && !find("face-gloomy-eyes").visible);
  assert(find("Head_V3_Smile").visible);
  const petals = find("ForestDriftingPetals"),
    start = petals.position.clone();
  const crown = find("forest-crown"),
    pose = crown.position.clone();
  for (let i = 0; i < 12; i++) rig.updateHair(1 / 30, 0, "HIGH");
  assert(petals.visible && petals.position.distanceTo(start) > 0.01);
  assert(crown.position.equals(pose));
  rig.updateHair(0, 0, "HIGH");
  assert(petals.position.equals(start));
  rig.updateHair(1 / 30, 0, "LOW");
  assert(!petals.visible);
  rig.apply(base.explorer, false, base);
  assert(!find("face-forest-eyes").visible && !find("face-forest-brows").visible);
  assert(!find("forest-lily").visible && !crown.visible);
});

test("forest ribbons gather above the floor while seated and skirt dye leaves the roses alone", (t) => {
  const rig = createExplorerRig(asset.scene, asset.animations);
  t.after(() => rig.dispose());
  const set = WARDROBE.find((i) => i.id === "set-forest");
  const ribbon = rig.scene.getObjectByName("ForestStreamers");
  const index = ribbon.morphTargetDictionary.seatFold;
  for (const age of ["adult", "child"])
    for (const gender of ["male", "female"].filter((g) => supports(set.id, g)))
      for (const build of ["regular", "slim", "heavy", "muscular"]) {
        const outfit = equip({ ...DEFAULT_EXPLORER, age, gender, build }, set);
        outfit.colors.pants = "#3a1c6c";
        rig.apply(outfit, false, set.preset);
        assert.equal(rig.materials.get("ForestRoses").color.getHexString(), "ffffff");
        assert.equal(rig.materials.get("ForestPetals").color.getHexString(), "3a1c6c");
        for (const name of ["Sit", "RideDrive", "Idle", "Run"]) {
          rig.mixer.stopAllAction();
          rig.actions.get(name).reset().play();
          rig.mixer.update(0.2);
          rig.updateProportions(name);
          rig.scene.updateMatrixWorld(true);
          assert.equal(
            ribbon.morphTargetInfluences[index],
            name === "Sit" || name === "RideDrive" ? 1 : 0,
          );
          const box = new T.Box3().setFromObject(ribbon, true);
          assert(box.min.y > 0, age + " " + gender + " " + build + " " + name + " " + box.min.y);
        }
      }
});

test("Oasis trim rises with the trailing heel independently of build, age and seated poses", () => {
  const a = createExplorerRig(asset.scene, asset.animations);
  const preset = WARDROBE.find((i) => i.id === "set-oasis");
  const skirt = a.scene.getObjectByName("Wardrobe_bottom_oasis-skirt_Body");
  const lifted = skirt.children.filter((o) => o.morphTargetDictionary?.strideLift !== undefined);
  assert(lifted.length >= 3, "Outer panel, lining and border follow one motion");
  for (const build of ["slim", "regular", "heavy", "muscular"]) {
    const look = equip(
      { ...DEFAULT_EXPLORER, gender: "female", build, age: build === "heavy" ? "child" : "adult" },
      preset,
    );
    a.apply(look, false, { hair: preset.preset.hair, expression: preset.preset.expression });
    for (const name of ["Run", "Sit", "Idle"]) {
      a.mixer.stopAllAction();
      const clip = a.actions.get(name).reset().play().getClip();
      let peak = 0;
      for (let i = 0; i < 24; i++) {
        a.mixer.setTime((clip.duration * i) / 24);
        a.updateProportions(name);
        const amount = lifted.map(
          (m) => m.morphTargetInfluences[m.morphTargetDictionary.strideLift],
        );
        assert(amount.every((v) => v === amount[0] && v >= 0 && v <= 1));
        assert.equal(
          lifted[0].morphTargetInfluences[lifted[0].morphTargetDictionary.heavy],
          Number(build === "heavy"),
        );
        peak = Math.max(peak, amount[0]);
      }
      assert(name === "Run" ? peak > 0.9 : peak === 0, build + " " + name + " " + peak);
    }
  }
  a.dispose();
});
