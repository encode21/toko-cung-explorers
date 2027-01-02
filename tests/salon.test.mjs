import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { Box3, Mesh, Raycaster, Vector3, MeshBasicMaterial, ShaderLib } from "three";
import { createAwanGlasses } from "../src/game/avatar/awan-glasses.ts";
import { sharedAssetUrl, dyeFittedHair } from "../src/game/avatar/aether-hair.ts";
import {
  HAIR_STYLES,
  SALON_STYLES,
  normalizeAvatar,
  simplifiedHair,
} from "../src/identity/avatar.ts";
import { DEFAULT_EXPLORER } from "../src/identity/explorer.ts";
import { WARDROBE_SLOTS, itemOwned } from "../src/identity/wardrobe.ts";
import { createExplorerRig, EXPLORER_URL } from "../src/game/avatar/explorer-rig.ts";

const bytes = await readFile(new URL("../public" + EXPLORER_URL, import.meta.url));
const source = await new GLTFLoader()
  .setMeshoptDecoder(MeshoptDecoder)
  .parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), "");
const look = { ...DEFAULT_EXPLORER, headwear: "none" };

test("paid styles survive normalization and stay separate from starter choices and clothing", () => {
  const tiers = new Map();
  assert(!WARDROBE_SLOTS.includes("hair"));
  assert.equal(normalizeAvatar({ hair: "salon-unknown" }).hair, "short");
  for (const item of SALON_STYLES) {
    assert.match(item.id, /^salon-/);
    assert(item.description && item.price > 0);
    assert.match(item.colors.hair, /^#[0-9a-f]{6}$/);
    assert.equal(normalizeAvatar({ hair: item.id }).hair, item.id);
    assert(!HAIR_STYLES.some((style) => style.id === item.id));
    assert(HAIR_STYLES.some((style) => style.id === simplifiedHair(item.id)));
    assert(!itemOwned(item, []));
    assert(itemOwned(item, [item.id]));
    const prices = tiers.get(item.tier) ?? [];
    prices.push(item.price);
    tiers.set(item.tier, prices);
  }
  let max = 0;
  for (const tier of ["common", "uncommon", "rare", "epic"]) {
    const prices = tiers.get(tier);
    assert(prices.length && Math.min(...prices) > max);
    max = Math.max(...prices);
  }
});

test("Surya tucks the raised forelock under a cap and retains both nape locks at every distance", (t) => {
  const rig = createExplorerRig(source.scene, source.animations);
  t.after(() => rig.dispose());
  const hair = "salon-surya";
  assert.equal(simplifiedHair(hair), "spiky");
  for (const headwear of ["none", "explorer-cap"]) {
    rig.apply({ ...look, headwear }, false, { hair });
    const uncovered = headwear === "none";
    const name = (uncovered ? "HairLocks_" : "HairHat_") + hair;
    for (const tier of ["HIGH", "MEDIUM", "LOW"]) {
      rig.updateHair(1 / 60, 0, tier);
      const { geometry, material } = rig.scene.getObjectByName(name);
      const p = geometry.attributes.position;
      const box = new Box3().setFromBufferAttribute(p);
      const label = headwear + " / " + tier;
      assert(uncovered ? box.max.y > 0.7 : box.max.y < 0.27, label);
      const ends = new Set();
      for (let i = 0; i < p.count; i++) {
        if (p.getY(i) > -0.35) continue;
        assert(Math.abs(p.getX(i)) > 0.21 && p.getZ(i) < 0.08, label);
        ends.add(Math.sign(p.getX(i)));
      }
      assert.equal(ends.size, 2, label);
      for (const x of [-0.15, 0.15]) {
        const ray = new Raycaster(new Vector3(x, 0.033, 1), new Vector3(0, 0, -1), 0, 0.79);
        assert.equal(
          ray.intersectObject(new Mesh(geometry, material)).length,
          0,
          label + " eye " + x,
        );
      }
    }
  }
});

test("Bara Pendek keeps a swept fringe, low crown and warm cropped nape at every tier", (t) => {
  const rig = createExplorerRig(source.scene, source.animations);
  t.after(() => rig.dispose());
  const hair = "salon-bara-pendek";
  assert.equal(simplifiedHair(hair), "sidepart");
  for (const headwear of ["none", "explorer-cap"]) {
    rig.apply({ ...look, headwear }, false, { hair });
    for (const tier of ["HIGH", "MEDIUM", "LOW"]) {
      rig.updateHair(1 / 60, 0, tier);
      const name = (headwear === "none" ? "HairLocks_" : "HairHat_") + hair;
      const { position: p, color: c } = rig.scene.getObjectByName(name).geometry.attributes;
      const { min, max } = new Box3().setFromBufferAttribute(p);
      assert(min.y >= -0.27 && min.y < -0.2, "short nape at " + tier);
      if (headwear === "none") {
        assert(max.y < 0.59, "no upright tuft at " + tier);
        assert(min.x < -0.5 && max.x > 0.5, "swept sides at " + tier);
      }
      const points = Array.from({ length: p.count }, (_, i) => i);
      assert(
        points.some((i) => p.getZ(i) > 0.29 && p.getX(i) < 0 && p.getY(i) < 0.12),
        tier,
      );
      assert(
        points.some(
          (i) =>
            p.getZ(i) < -0.07 &&
            p.getY(i) < -0.14 &&
            c.getX(i) > 1.4 * c.getY(i) &&
            c.getY(i) > c.getZ(i),
        ),
        tier,
      );
    }
  }
});

test("Illuga keeps the silver fringe, chestnut nape and its own atlas across rig changes", (t) => {
  const rig = createExplorerRig(source.scene, source.animations);
  t.after(() => rig.dispose());
  const hair = "salon-illuga";
  const style = SALON_STYLES.find((item) => item.id === hair);
  assert.equal(style.tier, "epic");
  assert.equal(style.price, 320000);
  const config = { ...look, colors: { ...look.colors, hair: style.colors.hair } };
  for (const tier of ["HIGH", "MEDIUM", "LOW"]) {
    rig.apply(config, false, { hair });
    rig.updateHair(1 / 60, 0, tier);
    const mesh = rig.scene.getObjectByName("HairLocks_" + hair);
    const { position: p, color: c, uv } = mesh.geometry.attributes;
    assert.equal(mesh.material.color.getHexString(), style.colors.hair.slice(1));
    assert.equal(mesh.material.map?.name, tier === "LOW" ? undefined : "Salon · Illuga");
    assert(uv.array.every((v) => v >= 0 && v <= 1));
    // Vertex samples provide the same two-tone fallback before the texture loads.
    const vertices = Array.from({ length: p.count }, (_, i) => i);
    assert(
      vertices.some((i) => p.getZ(i) > 0.3 && p.getY(i) < 0.19 && c.getZ(i) > 0.15),
      tier,
    );
    assert(
      vertices.some((i) => p.getZ(i) < -0.05 && p.getY(i) < -0.24 && c.getX(i) > 1.6 * c.getZ(i)),
      tier,
    );
    rig.apply(look, false, { hair: "salon-ivy" });
    rig.updateHair(1 / 60, 0, tier);
    const next = rig.scene.getObjectByName("HairLocks_salon-ivy");
    assert.notEqual(next.material.map?.name, "Salon · Illuga");
  }
});

test("Aether Pendek keeps the blonde fringe, short nape and its own map over repeated Illuga swaps", (t) => {
  const rig = createExplorerRig(source.scene, source.animations);
  t.after(() => rig.dispose());
  for (const tier of ["HIGH", "MEDIUM", "LOW"])
    for (const hair of ["salon-aether-short", "salon-illuga", "salon-aether-short"]) {
      const style = SALON_STYLES.find((c) => c.id === hair);
      assert.equal(style.price, 320000);
      assert.equal(style.tier, "epic");
      rig.apply({ ...look, colors: { ...look.colors, hair: style.colors.hair } }, false, { hair });
      rig.updateHair(1 / 60, 0, tier);
      const mesh = rig.scene.getObjectByName("HairLocks_" + hair);
      assert.equal(mesh.material.map?.name, tier === "LOW" ? undefined : "Salon · " + style.label);
      assert.equal(mesh.material.color.getHexString(), style.colors.hair.slice(1));
      if (hair === "salon-illuga") continue;
      const { position: p, uv, color } = mesh.geometry.attributes;
      assert.ok(uv.array.every((v) => v >= 0 && v <= 1));
      const points = Array.from({ length: p.count }, (_, i) => i);
      assert.ok(
        points.some((i) => p.getZ(i) > 0.26 && p.getY(i) < 0.2 && color.getX(i) > color.getZ(i)),
      );
      assert.ok(points.some((i) => p.getZ(i) < -0.05 && p.getY(i) < -0.2));
      assert.ok(points.every((i) => p.getY(i) > -0.44));
      const normal = mesh.geometry.attributes.normal;
      for (const i of points) {
        const length = Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i));
        assert.ok(Math.abs(length - 1) < 0.01, "invalid normal on Aether Pendek");
      }
    }
});

test("Senja keeps two rose bows with dye-independent UVs in all three salon tiers", (t) => {
  const rig = createExplorerRig(source.scene, source.animations);
  t.after(() => rig.dispose());
  const hair = "salon-senja";
  const style = SALON_STYLES.find((item) => item.id === hair);
  assert.equal(style.colors.hair, "#985952");
  rig.apply({ ...look, colors: { ...look.colors, hair: "#21233f" } }, false, { hair });
  for (const tier of ["HIGH", "MEDIUM", "LOW"]) {
    rig.updateHair(1 / 60, 0, tier);
    const mesh = rig.scene.getObjectByName("HairLocks_" + hair);
    assert.equal(mesh.material.map?.name, tier === "LOW" ? undefined : "Salon · " + style.label);
    const { hairAxis: mask, position, color } = mesh.geometry.attributes;
    const sides = new Set();
    for (let i = 0; i < mask.count; i++) {
      if (mask.getW(i) !== 0) continue;
      sides.add(Math.sign(position.getX(i)));
      assert(color.getX(i) > color.getZ(i) && color.getZ(i) > color.getY(i), tier);
    }
    assert.deepEqual(sides, new Set([-1, 1]));
    const faces = mesh.geometry.index.array;
    for (let i = 0; i < faces.length; i += 3) {
      const a = mask.getW(faces[i]);
      assert.equal(a, mask.getW(faces[i + 1]));
      assert.equal(a, mask.getW(faces[i + 2]));
    }
  }
});

test("Lensa preserves the blue bow when the hair is dyed at each salon tier", (t) => {
  const rig = createExplorerRig(source.scene, source.animations);
  t.after(() => rig.dispose());
  const hair = "salon-lensa";
  const style = SALON_STYLES.find((item) => item.id === hair);
  assert.equal(style.colors.hair, "#634746");
  rig.apply({ ...look, colors: { ...look.colors, hair: "#21233f" } }, false, { hair });
  for (const tier of ["HIGH", "MEDIUM", "LOW"]) {
    rig.updateHair(1 / 60, 0, tier);
    const mesh = rig.scene.getObjectByName("HairLocks_" + hair);
    assert.equal(mesh.material.map?.name, tier === "LOW" ? undefined : "Salon · " + style.label);
    const { hairAxis: mask, color, position } = mesh.geometry.attributes;
    let blue = 0;
    const sides = new Set();
    for (let i = 0; i < mask.count; i++) {
      if (mask.getW(i) !== 0) continue;
      // The knot is darker than the two free ends.
      if (color.getZ(i) > Math.max(color.getX(i), color.getY(i))) {
        blue++;
        sides.add(Math.sign(position.getX(i)));
      }
    }
    assert(blue >= 20, tier);
    assert.deepEqual(sides, new Set([-1, 1]));
    const faces = mesh.geometry.index.array;
    for (let i = 0; i < faces.length; i += 3) {
      const a = mask.getW(faces[i]);
      assert.equal(a, mask.getW(faces[i + 1]));
      assert.equal(a, mask.getW(faces[i + 2]));
    }
  }
});

test("Awan keeps its raised curl, long waves and pearl atlas across salon tiers", (t) => {
  const rig = createExplorerRig(source.scene, source.animations);
  t.after(() => rig.dispose());
  const hair = "salon-awan";
  const style = SALON_STYLES.find((item) => item.id === hair);
  assert.equal(style.colors.hair, "#f3efef");
  rig.apply({ ...look, colors: { ...look.colors, hair: style.colors.hair } }, false, { hair });
  for (const tier of ["HIGH", "MEDIUM", "LOW"]) {
    rig.updateHair(1 / 60, 0, tier);
    const mesh = rig.scene.getObjectByName("HairLocks_" + hair);
    const { min, max } = new Box3().setFromBufferAttribute(mesh.geometry.attributes.position);
    assert(min.x < -0.6 && max.x > 0.6 && min.y < -0.88 && max.y > 0.7, tier);
    assert.equal(mesh.material.map?.name, tier === "LOW" ? undefined : "Salon · " + style.label);
  }
});

for (const model of ["aether", "oguri"]) {
  test("Awan glasses can be equipped and disposed separately on " + model, () => {
    const left = createAwanGlasses(model),
      right = createAwanGlasses(model);
    assert.notEqual(left.geometry, right.geometry);
    assert.notEqual(left.material, right.material);
    for (const frame of [left, right]) {
      assert.equal(frame.name, "awan-eyewear");
      assert.equal(frame.geometry.attributes.position.count, 270);
      assert.equal(frame.geometry.index.count, 248 * 3);
      assert.equal(frame.material.vertexColors, true);
      const { min, max } = new Box3().setFromBufferAttribute(frame.geometry.attributes.position);
      assert(min.x < 0 && max.x > 0 && min.y > 0 && max.z > 0);
      frame.geometry.dispose();
      frame.material.dispose();
    }
  });
  for (const [style, mesh, vertices, triangles, bones, bows] of [
    ["salon-senja", "Senja_Hair", 3409, 3632, 17, 2],
    ["salon-awan", "Awan_Hair", 2432, 2750, 21, 0],
    ["salon-lensa", "Lensa_Hair", 2956, 3204, 21, 2],
  ])
    test(
      style + " fits " + model + " with one haircut and all locks driven by all game clips",
      async () => {
        const bytes = await readFile(
          new URL("../public" + sharedAssetUrl(model, style), import.meta.url),
        );
        const { scene, animations } = await new GLTFLoader()
          .register(() => ({
            name: "SkipTextures",
            loadMaterial: async () => new MeshBasicMaterial(),
          }))
          .parseAsync(
            bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
            "",
          );
        const cuts = [];
        scene.traverse((m) => {
          if (m.isSkinnedMesh && m.name.endsWith("_Hair")) cuts.push(m.name);
        });
        assert.deepEqual(cuts, [mesh]);
        assert.equal(scene.getObjectByName("awan-eyewear"), undefined);
        const hair = scene.getObjectByName(mesh);
        const { skinWeight, skinIndex } = hair.geometry.attributes;
        assert.equal(skinIndex.count, vertices);
        assert.equal(hair.geometry.index.count, triangles * 3);
        // The original ear and ponytail bones may exist, but never drive this cut.
        const active = new Set();
        skinWeight.array.forEach((weight, i) => {
          if (weight > 0) active.add(hair.skeleton.bones[skinIndex.array[i]].name);
        });
        const locks = [...active].filter((name) => name.startsWith(mesh));
        assert.equal(locks.length, bones);
        assert.equal(locks.filter((name) => name.includes("Ribbon")).length, bows);
        assert.equal(active.size, bones + 2);
        for (const name of active)
          if (!name.startsWith(mesh)) assert.match(name, /^(?:mixamorig)?(?:Head|Neck)_/);
        assert.equal(animations.length, 52);
        for (const clip of animations) {
          const tracks = new Set(clip.tracks.map((t) => t.name));
          assert(
            locks.every((name) => tracks.has(name + ".quaternion")),
            clip.name,
          );
        }
        const original = hair.material;
        for (const shade of ["#4a2f22", "#21233f"]) {
          const reset = dyeFittedHair(scene, style, shade);
          const shader = { ...ShaderLib.basic, uniforms: {} };
          hair.material.onBeforeCompile(shader);
          if (bows) {
            assert.match(shader.vertexShader, /uv.x < .49 && uv.y > .5/);
            assert.match(shader.fragmentShader, /if \(vHairDepth > -.5\)/);
          } else if (shade === "#21233f") {
            assert.match(shader.fragmentShader, /mix\(hairRoot, hairTip/);
            assert.doesNotMatch(shader.vertexShader, /vHairDepth = -1/);
          } else assert.notEqual(hair.material.color.getHexString(), original.color.getHexString());
          reset();
          assert.equal(hair.material, original);
        }
      },
    );
}

test("each salon cut covers the scalp, follows Head and tucks beneath a hat at both ages", () => {
  const rig = createExplorerRig(source.scene, source.animations);
  const head = rig.scene.getObjectByName("Head");
  const face = head.getObjectByName("Head_skin");
  rig.actions.get("Run").play();
  const failures = [];
  const shapes = new Map();
  for (const { id: hair } of SALON_STYLES) {
    for (const hat of [false, true]) {
      const config = { ...look, headwear: hat ? "explorer-cap" : "none" };
      for (const age of ["adult", "child"]) {
        rig.apply({ ...config, age }, false, { hair });
        rig.mixer.update(1 / 30);
        rig.updateHair(1 / 30, 7.4, "HIGH");
        rig.scene.updateMatrixWorld(true);
        const visible = head.children.filter((c) => c.visible && c.userData.hairStyle);
        assert.deepEqual(
          visible.map((c) => c.userData.hairStyle),
          [hair],
        );
        const meshes = visible[0].children;
        assert.equal(meshes[0].name, (hat ? "HairHat_" : "HairLocks_") + hair);
        assert.equal(meshes.length, 1);
        for (const m of meshes) {
          assert(m.isMesh && m.geometry.index.count);
          assert(m.geometry.attributes.position.array.every(Number.isFinite));
          if (hat) {
            const point = new Vector3();
            for (let i = 0; i < m.geometry.attributes.position.count; i++) {
              m.getVertexPosition(i, point);
              assert(point.y <= 0.23, hair);
            }
          }
          for (const delta of m.geometry.morphAttributes.position ?? []) {
            for (let i = 0; i < delta.count; i++)
              if (m.geometry.attributes.uv.getY(i) === 0)
                assert.equal(Math.hypot(delta.getX(i), delta.getY(i), delta.getZ(i)), 0, hair);
          }
        }
        if (hat) continue;
        // Senior cut intentionally leaves the top of the head bare.
        const probes =
          hair === "salon-recede"
            ? [[0, 0.13, -0.8]]
            : [
                [0, 0.91, 0],
                [0.75, 0.35, 0],
                [-0.75, 0.35, 0],
                [0, 0.34, -0.75],
                [0, 0.39, 0.75],
              ];
        for (const xyz of probes) {
          const start = head.localToWorld(new Vector3(...xyz)),
            target = head.localToWorld(new Vector3(0, 0.24, 0));
          const hits = new Raycaster(start, target.sub(start).normalize()).intersectObjects(
            [face, ...meshes.filter((m) => m.userData.hairFlow !== "wisps")],
            false,
          );
          if (!hits.length || hits[0].object === face) failures.push([hair, xyz]);
        }
        if (age === "child") continue;
        const signature = meshes
          .map((m) =>
            m.geometry.attributes.position.array.reduce((sum, n, i) => sum + n * (1 + (i % 27)), 0),
          )
          .join();
        // Two colorways share the same cropped sides, shaved lines and high knot.
        if (hair === "salon-hawk") assert.equal(shapes.get(signature), "salon-samurai");
        else {
          assert(!shapes.has(signature), hair);
          shapes.set(signature, hair);
        }
      }
    }
  }
  assert.deepEqual(failures, []);
  rig.apply(look, false, { hair: "short" });
  assert(!head.children.some((c) => c.userData.hairStyle?.startsWith("salon-")));
  rig.dispose();
});

test("starter and salon styles cover the lower scalp while Oasis keeps two separate tails", (t) => {
  const rig = createExplorerRig(source.scene, source.animations);
  t.after(() => rig.dispose());
  const head = rig.scene.getObjectByName("Head");
  const skin = head.getObjectByName("Head_skin");
  rig.apply(look);
  rig.scene.updateMatrixWorld(true);
  // The rear skull meets the neck at about y = -0.218. Stop each ray at
  // actual skin so neither a fringe nor a neck attachment can cover a gap.
  const probes = [];
  for (const y of [0, -0.08, -0.14, -0.18, -0.207]) {
    for (const x of y < -0.18 ? [-0.052, 0, 0.052] : [-0.12, 0, 0.12]) {
      const from = head.localToWorld(new Vector3(x, y, -0.8));
      const delta = head.localToWorld(new Vector3(x, y, -0.05)).sub(from);
      const ray = new Raycaster(from, delta.clone().normalize(), 0, delta.length());
      const scalp = ray.intersectObject(skin, false)[0];
      assert(scalp, `Probe missed scalp at x=${x}, y=${y}`);
      ray.far = scalp.distance;
      probes.push({ ray, x, y });
    }
  }
  const starters = [
    "buns",
    "braids",
    "twintails",
    "sidetail",
    "ponytail",
    "topknot",
    "pixie",
    "curls",
    "curtains",
    "bob",
    "hime",
    "waves",
  ];
  const salon = [
    "lensa",
    "awan",
    "senja",
    "illuga",
    "aether-short",
    "bara-pendek",
    "surya",
    "forest",
    "oasis",
    "plum",
    "peach",
    "waterfall",
    "honey",
    "sport",
    "spiral",
    "kitsch",
    "bow",
    "samurai",
    "berry",
    "aqua",
    "iris",
    "citrus",
    "ocean",
    "dumpling",
    "brush",
    "antenna",
    "cocoa",
    "vixen",
    "plait",
    "mint",
    "blush",
    "punk",
    "bubble",
    "chic",
    "coral",
    "cherry",
    "layer",
    "ivory",
    "baby",
    "chestnut",
    "asym",
    "sprout",
    "curtain-bowl",
    "comet",
    "gold",
    "snow",
    "swirl",
    "perm",
    "bowl",
    "cornrows",
    "ink",
    "curtain",
    "veil",
    "vanilla",
    "onyx",
    "rose",
    "lilac",
    "fairy",
    "violet",
    "clip",
    "ruby",
    "maple",
    "puff",
    "afro",
    "gloomy",
  ];
  for (const hair of [...starters, ...salon.map((cut) => "salon-" + cut)]) {
    for (const headwear of ["none", "explorer-cap", "oasis-veil"]) {
      rig.apply({ ...look, headwear }, false, { hair });
      for (const tier of ["HIGH", "MEDIUM", "LOW"]) {
        rig.updateHair(1 / 30, 0, tier);
        rig.scene.updateMatrixWorld(true);
        const tucked =
          headwear !== "none" && !(headwear === "oasis-veil" && hair === "salon-oasis");
        const mesh = head.getObjectByName((tucked ? "HairHat_" : "HairLocks_") + hair);
        const context = [hair, headwear, tier].join(" / ");
        assert(mesh?.visible, "Missing visible hair for " + context);
        for (const { ray, x, y } of probes)
          assert(
            ray.intersectObject(mesh, false).length,
            `Exposed scalp for ${context} at x=${x}, y=${y}`,
          );
        if (hair !== "salon-oasis") continue;
        // The two long side ponytails frame an open neck. A long central
        // curtain would also pass all of the coverage probes above.
        const point = new Vector3();
        const tails = new Set();
        for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
          mesh.getVertexPosition(i, point);
          if (point.z >= 0) continue;
          if (Math.abs(point.x) < 0.2) assert(point.y >= -0.26, "Central tail: " + context);
          if (point.y < -0.5 && Math.abs(point.x) > 0.3) tails.add(Math.sign(point.x));
        }
        assert.equal(tails.size, 2, "Missing ponytail: " + context);
      }
    }
  }
});

test("one salon draw shares the atlas and geometry, with independent dye, trim and motion", () => {
  const a = createExplorerRig(source.scene, source.animations),
    b = createExplorerRig(source.scene, source.animations);
  const hair = "salon-lilac",
    name = "HairLocks_" + hair;
  a.apply(look, false, { hair });
  b.apply({ ...look, colors: { ...look.colors, hair: "#21233f" } }, false, { hair });
  const locks = a.scene.getObjectByName(name),
    other = b.scene.getObjectByName(name);
  const original = locks.geometry;
  assert.equal(original, other.geometry);
  assert.equal(locks.material.map, other.material.map);
  assert.equal(locks.material.map.image.width, 512);
  assert.equal(locks.material.map.image.height, 512);
  assert.notEqual(locks.material, other.material);
  assert.notEqual(locks.material.color.getHex(), other.material.color.getHex());
  assert.equal(locks.material.metalness, 0);
  assert.equal(locks.material.transparent, false);
  const trim = original.attributes.hairAxis;
  const trail = original.morphAttributes.position[1];
  assert(
    Array.from({ length: trim.count }, (_, i) => i).some(
      (i) => trim.getW(i) === 0 && trail.getY(i) > 0,
    ),
  );
  a.updateHair(1 / 30, 7.4, "HIGH");
  assert(locks.morphTargetInfluences[1] > 0);
  assert.deepEqual(other.morphTargetInfluences, [0, 0, 0]);
  a.updateHair(1 / 30, 7.4, "LOW");
  assert.equal(locks.geometry.morphAttributes.position, undefined);
  assert.equal(locks.material.isMeshLambertMaterial, true);
  assert.equal(locks.material.map, null);
  assert.equal(locks.morphTargetInfluences.length, 0);
  assert.equal(other.geometry, original);
  a.updateHair(1 / 30, 0, "HIGH");
  assert.equal(locks.geometry, original);
  assert.equal(locks.material.map, other.material.map);
  a.dispose();
  assert(other.visible);
  b.dispose();
});

test("all cuts and brims stay within each triangle limit, with one opaque indexed mesh", () => {
  const rig = createExplorerRig(source.scene, source.animations);
  const head = rig.scene.getObjectByName("Head"),
    face = head.getObjectByName("Head_skin");
  const failures = [];
  for (const { id: hair } of SALON_STYLES) {
    for (const hat of [false, true]) {
      rig.apply({ ...look, headwear: hat ? "beanie" : "none" }, false, { hair });
      for (const [tier, budget] of [
        ["HIGH", 4500],
        ["MEDIUM", 1500],
        ["LOW", 500],
      ]) {
        rig.updateHair(1 / 30, 0, tier);
        rig.scene.updateMatrixWorld(true);
        const group = head.children.find((p) => p.userData.hairStyle === hair);
        assert.equal(group.children.length, 1);
        const [mesh] = group.children;
        const { geometry: g, material } = mesh;
        assert(!Array.isArray(material) && !material.transparent);
        assert.equal(g.groups.length, 0);
        assert(
          g.index.count > 0 && g.index.count <= 3 * budget,
          hair + " " + tier + " " + g.index.count / 3,
        );
        if (tier === "LOW") assert(!g.morphAttributes.position);
        for (const attr of Object.values(g.attributes)) {
          assert.equal(attr.count, g.attributes.position.count);
          assert(attr.array.every(Number.isFinite));
        }
        if (hat || hair === "salon-recede") continue;
        for (let i = 0; i < 18; i++) {
          const angle = (i * Math.PI) / 9;
          const from = head.localToWorld(
            new Vector3(0.78 * Math.cos(angle), 0.56, 0.78 * Math.sin(angle)),
          );
          const toward = head.localToWorld(new Vector3(0, 0.24, 0));
          const hits = new Raycaster(from, toward.sub(from).normalize()).intersectObjects(
            [face, mesh],
            false,
          );
          if (hits[0]?.object !== mesh) failures.push([hair, tier, i]);
        }
      }
    }
  }
  rig.dispose();
  assert.deepEqual(failures, []);
});

test("idle, strides, head turns, descent and landing move tips without shifting tied roots", () => {
  const rig = createExplorerRig(source.scene, source.animations);
  const hair = "salon-waterfall";
  rig.apply(look, false, { hair });
  const locks = rig.scene.getObjectByName("HairLocks_" + hair);
  const weights = locks.morphTargetInfluences;
  function step(frames, speed, dy = 0, dt = 1 / 60) {
    for (let i = 0; i < frames; i++) {
      rig.scene.position.y += dy;
      rig.updateHair(dt, speed, "HIGH");
      assert(weights.every((v) => Number.isFinite(v) && Math.abs(v) <= 1));
    }
    return weights[1];
  }
  const rest = step(45, 0),
    walk = step(44, 3.4),
    run = step(44, 7.4);
  assert(rest < walk && walk < run);
  step(80, 0);
  rig.scene.rotation.y += 0.7;
  step(4, 0);
  assert.equal(weights[0], 0);
  rig.scene.getObjectByName("Head").rotation.y += 0.7;
  step(4, 0);
  assert(Math.abs(weights[0]) > 0.04);
  const ascent = step(14, 0, 0.056),
    descent = step(16, 0, -0.049);
  assert(ascent < 0 && descent > 0.065);
  assert(Math.abs(step(60, 0)) < 0.005);
  step(5, 7.4, 0, 1);
  rig.apply(look, false, { hair: "salon-silver" });
  rig.updateHair(1 / 30, 7.4, "HIGH");
  assert(locks.morphTargetInfluences.every((x) => x === 0));
  rig.dispose();
});

test("salon clips and headphone adjustments cannot carry over to stock hair or the next hat", () => {
  const rig = createExplorerRig(source.scene, source.animations);
  const head = rig.scene.getObjectByName("Head");
  const parts = ["headwear", "audio", "hairDecoration", "eyewear"].map((slot) =>
    head.getObjectByName("Socket_" + slot),
  );
  const sockets = () =>
    parts.map((p) => [...p.position.toArray(), ...p.quaternion.toArray(), ...p.scale.toArray()]);
  const stock = {
    ...look,
    headwear: "none",
    audio: "none",
    hairDecoration: "none",
    eyewear: "none",
  };
  rig.apply(stock, false, { hair: "short" });
  const rest = sockets();
  for (const { id: hair } of SALON_STYLES) {
    for (const item of [
      { headwear: "cat-band" },
      { audio: "headphones" },
      { eyewear: "round-glasses" },
      { hairDecoration: "star-clip" },
      { headwear: "mini-crown" },
      { headwear: "baseball-cap" },
      { headwear: "explorer-cap" },
      { headwear: "beanie" },
      { headwear: "bucket-hat" },
      { headwear: "beret" },
      { headwear: "straw-hat" },
    ]) {
      rig.apply({ ...stock, ...item }, false, { hair });
      const [slot] = Object.keys(item);
      const equipped = head.getObjectByName("Socket_" + slot).getObjectByName(item[slot]);
      assert(equipped.visible, hair + " " + item[slot]);
      assert(sockets().flat().every(Number.isFinite));
    }
    rig.apply(stock, false, { hair: "short" });
    assert.deepEqual(sockets(), rest, hair);
  }
  rig.dispose();
});

test("only the selected salon mesh renders, including after changing hats and restoring stock hair", (t) => {
  const rig = createExplorerRig(source.scene, source.animations);
  t.after(() => rig.dispose());
  const head = rig.scene.getObjectByName("Head");
  const stock = new Set();
  for (const group of head.children.filter((o) => o.userData.hairStyle))
    group.traverse((o) => stock.add(o));
  assert(stock.has(head.getObjectByName("HairLocks_short")));
  // Local visibility of a GLB crown or wisp is independent of its hidden parent.
  function headMeshes(visibleOnly) {
    const meshes = [];
    head[visibleOnly ? "traverseVisible" : "traverse"]((o) => {
      if (o.isMesh) meshes.push(o);
    });
    return meshes;
  }
  const original = new Set(headMeshes(false));
  const controls = ["none", "beanie"].map((headwear) => {
    const appearance = { ...look, headwear };
    rig.apply(appearance, false, { hair: "short" });
    rig.updateHair(1 / 30, 0, "HIGH");
    const visible = headMeshes(true);
    const face = new Set(visible.filter((mesh) => !stock.has(mesh)));
    for (const name of ["Head_skin", "Brow_-1", "Brow_1"])
      assert(face.has(head.getObjectByName(name)));
    return { appearance, visible, face };
  });
  for (const { id: hair } of SALON_STYLES) {
    for (const { appearance, face } of controls) {
      rig.apply(appearance, false, { hair });
      rig.updateHair(1 / 30, 7.4, "HIGH");
      const expected = (appearance.headwear === "none" ? "HairLocks_" : "HairHat_") + hair;
      const added = headMeshes(false).filter((m) => !original.has(m));
      assert.deepEqual(
        added.map((m) => m.name),
        [expected],
        hair,
      );
      const rendered = headMeshes(true);
      assert.deepEqual(
        rendered.filter((m) => !face.has(m)).map((m) => m.name),
        [expected],
        hair,
      );
      assert.equal(rendered.length, face.size + 1, hair);
    }
  }
  for (const { appearance, visible } of controls) {
    rig.apply(appearance);
    rig.updateHair(1 / 30, 0, "HIGH");
    assert(headMeshes(false).every((mesh) => original.has(mesh)));
    assert.deepEqual(
      headMeshes(true).map((m) => m.uuid),
      visible.map((m) => m.uuid),
    );
  }
});

test("teardown releases private hair and motion but preserves a second rig's shared cut", (t) => {
  function disposals(resource) {
    let count = 0;
    const increment = () => count++;
    resource.addEventListener("dispose", increment);
    t.after(() => resource.removeEventListener("dispose", increment));
    return () => count;
  }
  const preview = createExplorerRig(source.scene, source.animations);
  const player = createExplorerRig(source.scene, source.animations);
  const hair = "salon-waterfall";
  const name = "HairLocks_" + hair;
  for (const rig of [preview, player]) rig.apply(look, false, { hair });
  const old = preview.scene.getObjectByName(name);
  const live = player.scene.getObjectByName(name);
  assert(old.geometry === live.geometry && old.material.map === live.material.map);
  const shared = [live.geometry, live.material, live.material.map].map(disposals);
  const privateMaterials = new Map();
  for (const tier of ["MEDIUM", "LOW", "HIGH"]) {
    preview.updateHair(1 / 30, 7.4, tier);
    privateMaterials.set(old.material, disposals(old.material));
  }
  assert(old.morphTargetInfluences.some(Boolean));
  preview.dispose();
  assert(!preview.scene.getObjectByName(name));
  const stopped = [...old.morphTargetInfluences];
  preview.updateHair(1 / 30, 7.4, "HIGH");
  assert.deepEqual(old.morphTargetInfluences, stopped);
  for (const count of privateMaterials.values()) assert.equal(count(), 1);

  // React can replay effects on the same rig. Cycle the catalog to evict idle
  // geometry while a different player keeps this cut in use.
  for (const { id } of SALON_STYLES) if (id !== hair) preview.apply(look, false, { hair: id });
  preview.apply(look, false, { hair });
  const replay = preview.scene.getObjectByName(name);
  assert(replay.geometry === live.geometry && replay.material.map === live.material.map);
  assert(!privateMaterials.has(replay.material));
  const replayDisposals = disposals(replay.material);
  preview.dispose();
  assert.equal(replayDisposals(), 1);
  for (const count of privateMaterials.values()) assert.equal(count(), 1);
  assert.deepEqual(
    shared.map((count) => count()),
    [0, 0, 0],
  );
  player.updateHair(1 / 30, 7.4, "HIGH");
  assert(live.morphTargetInfluences.some(Boolean));
  player.dispose();
});

// A draw call can still contain a complete second haircut. Follow triangle
// connectivity so a hidden shell cannot pass by being batched with the fringe.
test("each cut has one connected crown and no separate forehead or scalp layer", () => {
  const rig = createExplorerRig(source.scene, source.animations);
  const singlePiece = new Set([
    "center",
    "afro",
    "puff",
    "dandy",
    "coral",
    "part",
    "neat",
    "smart",
    "crop",
    "ink",
    "chestnut",
    "ivy",
    "sun",
    "hedgehog",
    "visor",
    "surya",
  ]);
  for (const { id: hair } of SALON_STYLES) {
    rig.apply(look, false, { hair });
    const mesh = rig.scene.getObjectByName("HairLocks_" + hair);
    const cut = hair.slice(6);
    for (const tier of ["HIGH", "MEDIUM", "LOW"]) {
      rig.updateHair(1 / 30, 0, tier);
      const g = mesh.geometry,
        points = g.attributes.position,
        edges = g.index.array;
      const parent = Int32Array.from({ length: points.count }, (_, i) => i);
      if (cut === "aether-short" || cut === "senja" || cut === "awan" || cut === "lensa") {
        // Adjacent locks share positions but need independent UV coordinates.
        const seams = new Map();
        for (let i = 0; i < points.count; i++) {
          const key = [points.getX(i), points.getY(i), points.getZ(i)].join(",");
          if (seams.has(key)) parent[i] = seams.get(key);
          else seams.set(key, i);
        }
      }
      function root(i) {
        while (i !== parent[i]) {
          parent[i] = parent[parent[i]];
          i = parent[i];
        }
        return i;
      }
      for (let i = 0; i < edges.length; i += 3) {
        const a = root(edges[i]);
        parent[root(edges[i + 1])] = a;
        parent[root(edges[i + 2])] = a;
      }
      const pieces = new Map();
      for (let i = 0; i < points.count; i++) {
        const id = root(i);
        if (!pieces.has(id)) pieces.set(id, new Box3());
        pieces.get(id).expandByPoint(new Vector3().fromBufferAttribute(points, i));
      }
      const crowns = [...pieces.values()].filter(
        (b) => b.min.x < -0.24 && b.max.x > 0.24 && b.min.z < -0.2 && b.max.z > 0.19,
      );
      const context = hair + " / " + tier;
      assert.equal(crowns.length, cut === "recede" ? 0 : 1, context);
      if (cut === "aether-short") assert.equal(pieces.size, 2, context + " crown and lifted wisp");
      if (singlePiece.has(cut)) assert.equal(pieces.size, 1, context);
      if (cut === "clip")
        assert.equal(pieces.size, 2, context + " includes just the bob and its red barrette");
    }
  }
  rig.dispose();
});

// The cut can be manifold and properly attached while still losing the
// silhouette of the catalog entry. Probe in head space, independent of the
// player's pose, the eye color and the current camera.
test("sweeps keep the intended eye open and bobs retain their part at each distance", (t) => {
  const rig = createExplorerRig(source.scene, source.animations);
  t.after(() => rig.dispose());
  for (const [id, left, right, middle] of [
    ["veil", true, false, true],
    ["asym", true, false, true],
    ["cocoa", true, false, true],
    ["punk", false, true, true],
    ["berry", false, true, true],
    ["curtain-bowl", false, true, true],
    ["ink", false, false, false],
    ["center", false, false, false],
    ["bowl", false, false, true],
    ["forest", false, false, false],
  ]) {
    const hair = "salon-" + id;
    rig.apply(look, false, { hair });
    const locks = rig.scene.getObjectByName("HairLocks_" + hair);
    for (const tier of ["HIGH", "MEDIUM", "LOW"]) {
      rig.updateHair(1 / 30, 0, tier);
      const mesh = new Mesh(locks.geometry, locks.material);
      const covered = (x, y) =>
        new Raycaster(new Vector3(x, y, 1), new Vector3(0, 0, -1), 0, 0.79).intersectObject(mesh)
          .length > 0;
      assert.deepEqual(
        [covered(-0.15, 0.033), covered(0.15, 0.033), covered(0, 0.19)],
        [left, right, middle],
        hair + " / " + tier,
      );
    }
  }
});

test("forest rolls, asymmetrical tips and dress lock stay distinct under the removable crown", (t) => {
  const rig = createExplorerRig(source.scene, source.animations);
  t.after(() => rig.dispose());
  const hair = "salon-forest";
  const headwear = "forest-crown";
  const crown = rig.scene.getObjectByName(headwear);
  const equip = (hair) => rig.apply({ ...look, headwear }, false, { hair });
  equip("salon-afro");
  assert(crown.visible && crown.scale.x > 1);
  equip("curls");
  assert(crown.scale.x > 1);
  equip(hair);
  assert.deepEqual(crown.scale.toArray(), [1, 1, 1]);
  assert.deepEqual(crown.position.toArray(), [0, 0, 0]);
  const locks = rig.scene.getObjectByName("HairLocks_" + hair);
  for (const tier of ["HIGH", "MEDIUM", "LOW"]) {
    rig.updateHair(1 / 60, 0, tier);
    const geometry = locks.geometry;
    const { position, hairAxis } = geometry.attributes;
    const points = Array.from({ length: position.count }, (_, i) => ({
      x: position.getX(i),
      y: position.getY(i),
      z: position.getZ(i),
      dyed: hairAxis.getW(i),
    }));
    for (const s of [-1, 1]) {
      const roll = points.filter(({ x, y }) => s * x > 0.35 && y > 0.1 && y < 0.32);
      assert(
        roll.some(({ x, dyed }) => dyed && s * x > 0.46),
        tier + " side roll",
      );
      assert(
        roll.some(({ dyed }) => !dyed),
        tier + " fixed ribbon",
      );
    }
    assert(
      points.some(({ x, y, z }) => y < -0.65 && Math.abs(x) < 0.16 && z < 0),
      tier + " back hem",
    );
    assert(
      points.some(({ x, y }) => x < -0.6 && y < -0.5),
      tier + " loop",
    );
    assert(
      points.some(({ x, y }) => x > 0.715 && y > -0.48),
      tier + " lifted tip",
    );
    assert(
      points.some(({ x, y, z }) => x > 0 && y < -0.39 && z > 0.11),
      tier + " shoulder lock",
    );
    if (tier !== "LOW") {
      const tip = geometry.morphAttributes.position[2];
      assert(
        tip && points.some(({ y }, i) => y < -0.65 && tip.getX(i) > 0.042),
        tier + " tip delay",
      );
      for (const [i, p] of points.entries())
        if (!p.dyed) {
          for (const weight of geometry.morphAttributes.position) {
            assert.equal(weight.getX(i), 0);
            assert.equal(Math.abs(weight.getZ(i)), 0);
          }
        }
    }
    rig.apply({ ...look, headwear: "beanie" }, false, { hair });
    assert(!crown.visible);
    assert(rig.scene.getObjectByName("HairHat_" + hair)?.visible);
    equip(hair);
    assert(crown.visible && locks.geometry === geometry);
  }
});

test("swept tips stay distinct at all distances without returning to the oversized spikes", (t) => {
  const rig = createExplorerRig(source.scene, source.animations);
  t.after(() => rig.dispose());
  for (const tier of ["HIGH", "MEDIUM", "LOW"]) {
    const bounds = (id) => {
      const hair = "salon-" + id;
      rig.apply(look, false, { hair });
      rig.updateHair(1 / 30, 0, tier);
      const mesh = rig.scene.getObjectByName("HairLocks_" + hair);
      return new Box3().setFromBufferAttribute(mesh.geometry.attributes.position);
    };
    const flat = bounds("flat");
    const visor = bounds("visor");
    assert(visor.max.z > flat.max.z + 0.13 && visor.max.z < 0.62, tier);
    assert(bounds("hedgehog").max.y > flat.max.y + 0.11, tier);
    for (const id of ["quiff", "sun"]) {
      const top = bounds(id).max.y;
      assert(top > flat.max.y + 0.13 && top < 0.865, id + " / " + tier);
    }
    const star = bounds("scarlet");
    assert(star.min.x < -0.55 && star.max.x > 0.55 && star.max.y > 0.72, tier);
    assert(star.min.x > -0.71 && star.max.x < 0.71 && star.max.y < 0.88, tier);
  }
});

test("the three-view cuts retain both braids, bob lengths, contrasting trims and open eyes", (t) => {
  const rig = createExplorerRig(source.scene, source.animations);
  t.after(() => rig.dispose());
  for (const tier of ["HIGH", "MEDIUM", "LOW"]) {
    const check = (id) => {
      const hair = "salon-" + id;
      rig.apply(look, false, { hair });
      rig.updateHair(1 / 30, 0, tier);
      const source = rig.scene.getObjectByName("HairLocks_" + hair);
      return new Mesh(source.geometry, source.material);
    };
    for (const id of ["honey", "mint", "plait", "aqua"]) {
      const { position: p } = check(id).geometry.attributes;
      const low = new Set();
      for (let i = 0; i < p.count; i++) {
        if (p.getY(i) < -0.36 && Math.abs(p.getX(i)) > 0.16) low.add(Math.sign(p.getX(i)));
      }
      assert.equal(low.size, 2, id + " / " + tier);
    }
    for (const id of ["clip", "veil", "lilac", "fairy", "plum", "berry", "brush", "aqua"]) {
      const axis = check(id).geometry.attributes.hairAxis;
      assert(
        Array.from({ length: axis.count }, (_, i) => axis.getW(i)).includes(0),
        id + " trim / " + tier,
      );
    }
    const bottom = (id) =>
      new Box3().setFromBufferAttribute(check(id).geometry.attributes.position).min.y;
    assert(bottom("bubble") > bottom("lilac") + 0.06, tier);
    assert(bottom("maple") > bottom("violet") + 0.08, tier);
    assert(bottom("rose") > bottom("ruby") + 0.05, tier);
    for (const id of [
      "rose",
      "maple",
      "lilac",
      "violet",
      "clip",
      "layer",
      "ruby",
      "honey",
      "mint",
      "ocean",
      "aqua",
      "bubble",
      "plait",
    ]) {
      const m = check(id);
      for (const x of [-0.15, 0.15]) {
        const ray = new Raycaster(new Vector3(x, 0.033, 1), new Vector3(0, 0, -1), 0, 0.79);
        assert.equal(ray.intersectObject(m).length, 0, id + " / " + tier + " eye at " + x);
      }
    }
  }
});
