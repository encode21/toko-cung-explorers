import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { avatarMaterial } from "../src/game/avatar/avatar-material.ts";
import { EXPLORER_URL, createExplorerRig } from "../src/game/avatar/explorer-rig.ts";
import { DEFAULT_EXPLORER } from "../src/identity/explorer.ts";
import {
  DEFAULT_BROW_COLOR,
  HAIR_STYLES,
  SALON_STYLES,
  normalizeAvatar,
} from "../src/identity/avatar.ts";
import { useProfile } from "../src/identity/profile-store.ts";

const dyes = ["#131111", "#e6bf78", "#f8d323", "#ffa18a", "#ffffff", "#285bcb"];
const faces = ["face-oasis", "face-gloomy", "face-forest"];
const brows = ["Brow_-1", "Brow_1", ...faces.map((face) => face + "-brows")];
const custom = "#35231E";

async function load(url) {
  const data = await readFile(new URL("../public" + url, import.meta.url));
  return new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength), "");
}
const asset = await load(EXPLORER_URL);
function spawn(t) {
  const rig = createExplorerRig(asset.scene, asset.animations);
  t.after(() => rig.dispose());
  return rig;
}
function appearance(hair, skin) {
  return {
    ...DEFAULT_EXPLORER,
    headwear: "none",
    colors: { ...DEFAULT_EXPLORER.colors, hair, skin },
  };
}
function check(rig, expected) {
  for (const name of brows) {
    const mesh = rig.scene.getObjectByName(name);
    assert.equal(mesh.material.color.getHexString(), expected.slice(1).toLowerCase(), name);
    assert.equal(mesh.material.vertexColors, false);
    assert.equal(mesh.geometry, asset.scene.getObjectByName(name).geometry);
  }
}

test("legacy avatars omit the override and explicit brow colors survive wardrobe exit, JSON reload and respawn", (t) => {
  assert.equal(DEFAULT_BROW_COLOR, "#51352F");
  assert.ok(!("browColor" in normalizeAvatar({ hairColor: "#aaffcc" })));
  assert.ok(!("browColor" in normalizeAvatar({ browColor: "inherit" })));
  t.after(() => useProfile.getState().clear());
  for (const browColor of [undefined, custom]) {
    const avatar = normalizeAvatar({
      browColor,
      hair: "sidepart",
      explorer: appearance(dyes[0], "#f6d7bd"),
    });
    useProfile.setState({ profile: { id: "local-fixture", avatar } });
    const { beginAppearanceEdit, endAppearanceEdit, updateAppearance } = useProfile.getState();
    const rig = spawn(t);
    beginAppearanceEdit();
    updateAppearance("hair", "salon-peak");
    updateAppearance("explorer", appearance(dyes.at(-1), "#8d5a3b"));
    const preview = useProfile.getState().appearanceDraft;
    rig.apply(preview.explorer, false, preview);
    check(rig, browColor ?? DEFAULT_BROW_COLOR);
    endAppearanceEdit();
    const equipped = useProfile.getState().profile.avatar;
    assert.equal(useProfile.getState().appearanceDraft, null);
    rig.apply(equipped.explorer, false, equipped);
    check(rig, browColor ?? DEFAULT_BROW_COLOR);
    const restored = normalizeAvatar(JSON.parse(JSON.stringify(equipped)));
    assert.equal(restored.browColor, browColor);
    const next = spawn(t);
    next.apply(restored.explorer, false, restored);
    check(next, browColor ?? DEFAULT_BROW_COLOR);
  }
});

test("isolated brow materials keep both dyes and all three illustrated expressions independent", (t) => {
  const a = spawn(t),
    b = spawn(t);
  const original = asset.scene.getObjectByName("Brow_1").material;
  const initial = original.color.getHex();
  const brow = a.materials.get("brows");
  assert.notEqual(brow, original);
  assert.notEqual(brow, b.materials.get("brows"));
  assert.notEqual(brow, a.materials.get("hair"));
  assert.notEqual(a.materials.get("illustratedBrows"), a.materials.get("OutfitIllustration"));
  const stableFace = () =>
    [
      "Head_skin",
      "Head_V3_Cheeks",
      "Head_eyes_1",
      "Iris_1",
      ...faces.map((face) => face + "-eyes"),
    ].map((name) => {
      const { material } = a.scene.getObjectByName(name);
      return [name, material.uuid, material.color.getHex(), material.vertexColors];
    });
  let baseline;
  for (const [i, dye] of dyes.entries()) {
    const expression = ["smile", "wink", "calm", ...faces][i];
    const hair = i % 2 ? "salon-peak" : "sidepart";
    a.apply(appearance(dye, "#f6d7bd"), false, { hair, expression });
    b.apply(appearance(dyes[dyes.length - i - 1], "#8d5a3b"), false, {
      hair,
      expression,
      browColor: custom,
    });
    assert.equal(a.materials.get("hair").color.getHexString(), dye.slice(1));
    assert.equal(a.materials.get("brows"), brow);
    assert.equal(
      a.scene.getObjectByName(faces.includes(expression) ? expression + "-brows" : "Brow_1")
        .visible,
      true,
    );
    check(a, DEFAULT_BROW_COLOR);
    check(b, custom);
    baseline ??= stableFace();
    assert.deepEqual(stableFace(), baseline);
  }
  b.apply(DEFAULT_EXPLORER, true);
  check(b, "#131b24");
  b.apply(DEFAULT_EXPLORER);
  check(b, DEFAULT_BROW_COLOR);
  assert.equal(original.color.getHex(), initial);
  assert.equal(asset.scene.getObjectByName("face-oasis-brows").material.vertexColors, true);
});

test("the legacy V2 skinned brow mesh stays independent from Hair", async () => {
  const { scene } = await load("/assets/characters/base-avatar-v2.glb");
  const materials = new Map();
  scene.traverse((mesh) => {
    if (mesh.isSkinnedMesh) mesh.material = avatarMaterial(materials, mesh);
  });
  const brow = scene.getObjectByName("Brows");
  for (const dye of dyes) {
    materials.get("Hair").color.set(dye);
    assert.equal(brow.material.color.getHexString(), "51352f");
  }
  materials.forEach((material) => material.dispose());
});

test("switching through every active hair style preserves both natural and custom brows", (t) => {
  const rig = spawn(t);
  for (const [i, { id: hair }] of [...HAIR_STYLES, ...SALON_STYLES].entries()) {
    const face = { hair, expression: "smile" };
    rig.apply(appearance(dyes[i % dyes.length], "#8d5a3b"), false, face);
    check(rig, DEFAULT_BROW_COLOR);
    rig.apply(appearance(dyes[(i + 1) % dyes.length], "#f6d7bd"), false, {
      ...face,
      browColor: custom,
    });
    check(rig, custom);
  }
});
