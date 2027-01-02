import { drawTop } from "../src/game/avatar/collection-tops.ts";
import { compatibleLook } from "../src/identity/garment-variants.ts";
import { modelGender } from "./fixtures/collections/queue.mjs";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  AnimationMixer,
  Color,
  Group,
  MeshBasicMaterial,
  ShaderLib,
  Texture,
  Vector3,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { createTrialOutfit } from "../src/game/avatar/trial-outfit.ts";
import { collections, sleeveGuide, sleeveStation } from "../src/game/avatar/collection-pattern.ts";
import { drawCollection, fabricPath } from "../src/game/avatar/collection-mesh.ts";
import { DEFAULT_EXPLORER } from "../src/identity/explorer.ts";
import { WARDROBE, SEPARATE_GARMENTS } from "../src/identity/wardrobe.ts";

const slots = ["top", "bottom", "footwear"];
const sets = WARDROBE.filter((item) => item.setOnly);
const combinations = [
  ...sets.map((item) => item.preset),
  ...SEPARATE_GARMENTS.map((item) => ({ [item.slot]: item.id })),
  ...["basic-casual", "mampang-65", "toko-cung-starter", "senja", "awan", "lensa"].map((name) =>
    Object.fromEntries(slots.map((slot) => [slot, name + "-" + slot])),
  ),
  {
    top: "awan-top",
    bottom: "senja-bottom",
    footwear: "basic-casual-footwear",
  },
  { top: "senja-top", bottom: "awan-bottom", footwear: "awan-footwear" },
  { top: "lensa-top", bottom: "awan-bottom", footwear: "senja-footwear" },
  { top: "senja-top", bottom: "lensa-bottom", footwear: "lensa-footwear" },
  {
    top: "mampang-65-top",
    bottom: "toko-cung-starter-bottom",
    footwear: "basic-casual-footwear",
  },
];
for (const [model, base] of [
  ["aether", "aether-valeriy-v1"],
  ["oguri", "oguri-v3"],
]) {
  const gender = modelGender(model);
  const queue = combinations.filter((p) => compatibleLook({ ...DEFAULT_EXPLORER, ...p, gender }));
  test(
    model +
      " collection uses the active skeleton, keeps skin clear and maps each purchased slot independently",
    async () => {
      const bytes = await readFile(
        new URL("../public/assets/characters/" + base + ".glb", import.meta.url),
      );
      const loader = new GLTFLoader().register(() => ({
        name: "NoImages",
        loadMaterial: async () => new MeshBasicMaterial(),
      }));
      const { scene: bind, animations } = await loader.parseAsync(
        bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
        "",
      );
      const scene = clone(bind);
      const body = scene.getObjectByName(model === "aether" ? "Object_7" : "Object_710");
      const original = body.geometry;
      const mixer = new AnimationMixer(scene);
      mixer.clipAction(animations.find((c) => c.name === "Run")).play();
      const point = new Vector3();
      const cache = new Map();
      for (const pieces of queue) {
        const look = { ...DEFAULT_EXPLORER, ...pieces, gender };
        const maps = {};
        for (const slot of ["top", "bottom"]) {
          const [url] = fabricPath(model, look, slot);
          if (!pieces[slot] || pieces[slot] === "arsa-" + slot) {
            assert.equal(url, undefined);
            continue;
          }
          const name = pieces[slot].slice(0, -slot.length - 1);
          assert.equal(
            url,
            ["senja", "awan", "lensa"].includes(name)
              ? "/assets/wardrobe/fabric/" + name + ".webp"
              : "/assets/wardrobe/fabric/" + name + "-" + model + ".webp",
          );
          if (!cache.has(url)) {
            const image = await readFile(new URL("../public" + url, import.meta.url));
            assert.equal(image.toString("ascii", 8, 12), "WEBP");
            cache.set(url, new Texture());
          }
          maps[slot] = cache.get(url);
        }
        // No mesh from the legacy wardrobe is required, including in a partial look.
        const night = { value: 0.6 };
        const clear = createTrialOutfit(scene, model, new Group(), look, bind, night, maps);
        const outfit = scene.getObjectByName("SharedOutfit");
        assert.equal(outfit.skeleton, body.skeleton);
        const shader = { ...ShaderLib.lambert, uniforms: {} };
        outfit.material.onBeforeCompile(shader);
        assert.equal(shader.uniforms.characterNight, night);
        assert.equal(shader.uniforms.shirtPanel?.value, maps.top ?? maps.bottom);
        assert.equal(shader.uniforms.trouserPanel?.value, maps.bottom ?? maps.top);
        const { position, fabricUV, garmentSlot, outfitSkin, skinWeight } =
          outfit.geometry.attributes;
        assert.deepEqual(new Set(garmentSlot.array), new Set([0, 1, 2, 3]));
        assert.equal(fabricUV.count, position.count);
        const channels = new Set();
        for (let i = 0; i < position.count; i++) {
          const channel = fabricUV.getZ(i);
          channels.add(channel);
          if (outfitSkin.getX(i)) assert.equal(channel, 0);
          if (channel) assert.equal(channel, garmentSlot.getX(i));
          assert.ok(
            fabricUV.getX(i) >= 0 &&
              fabricUV.getX(i) <= 1 &&
              fabricUV.getY(i) >= 0 &&
              fabricUV.getY(i) <= 1,
          );
          assert.ok(Math.abs(skinWeight.getX(i) + skinWeight.getY(i) - 1) < 1e-6);
        }
        assert.deepEqual(channels, new Set([0, maps.top ? 1 : 0, maps.bottom ? 2 : 0]));
        for (let frame = 0; frame < 4; frame++) {
          mixer.update(0.11);
          scene.updateMatrixWorld(true);
          assert.ok(position.array.every(Number.isFinite));
          for (let i = 0; i < position.count; i += 59) {
            outfit.getVertexPosition(i, point).applyMatrix4(outfit.matrixWorld);
            assert.ok(Number.isFinite(point.lengthSq()));
          }
        }
        clear();
        assert.equal(body.geometry, original);
        assert.equal(scene.getObjectByName("SharedOutfit"), undefined);
      }
      assert.equal(cache.size, gender === "female" ? 8 : 5);
    },
  );
}

test("Arsa keeps its rolled white sleeves, dark trousers, front buckle and both shoes", () => {
  const suit = sets.find((item) => item.id === "set-arsa");
  assert.ok(suit);
  const look = { ...DEFAULT_EXPLORER, gender: "male", ...suit.preset };
  assert.ok(compatibleLook(look));
  const skin = new Color(0x835b42);
  const indices = [],
    uv = [],
    channels = [],
    points = [];
  assert.ok(
    drawCollection(
      look,
      false,
      skin,
      (x, y, z, color, slot, sleeve) => {
        points.push({ x, y, z, slot, sleeve, tone: color === skin ? null : color.getHSL({}).l });
      },
      indices,
      uv,
      channels,
    ),
  );
  assert.equal(uv.length, 3 * points.length);
  assert.ok(
    uv.every((n) => n === 0),
    "no external fabrics needed",
  );
  for (let i = 0; i < indices.length; i += 3) {
    const slot = channels[indices[i]];
    assert.ok(slot >= 1 && slot <= 3);
    assert.equal(channels[indices[i + 1]], slot);
    assert.equal(channels[indices[i + 2]], slot);
  }
  const cloth = points.filter((p) => p.tone !== null);
  for (const side of [-1, 1]) {
    const half = cloth.filter((p) => p.x * side > 0);
    const sleeve = half.filter((p) => p.slot === "top" && p.sleeve);
    const hem = Math.max(...sleeve.map((p) => Math.abs(p.x)));
    const end = sleeveStation(sleeveGuide(false), hem);
    // At the open edge, the sleeve, turned band and lining meet exactly.
    const lip = new Map();
    for (const p of sleeve.filter((p) => Math.abs(p.x) === hem)) {
      const point = [p.y.toFixed(6), p.z.toFixed(6)].join("/");
      lip.set(point, (lip.get(point) ?? 0) + 1);
    }
    assert.ok(lip.size >= 20 && [...lip.values()].every((n) => n >= 3), "unbroken rolled edge");
    assert.ok(
      sleeve.some((p) => Math.abs(p.x) === hem && p.tone > 0.55),
      "white fabric",
    );
    assert.ok(end > 0.61 && end < 0.67, "white sleeve rolled below elbow");
    assert.ok(
      half.some((p) => p.slot === "bottom" && p.y < 0.32 && p.tone < 0.09),
      "dark trouser leg",
    );
    assert.ok(
      half.some((p) => p.slot === "footwear" && p.y < 0.12),
      "shoe",
    );
  }
  const buckle = cloth.filter(
    (p) => p.slot === "bottom" && Math.abs(p.x) < 0.08 && p.y > 0.9 && p.z > 0.1 && p.tone > 0.17,
  );
  assert.ok(buckle.length >= 4, "contrasting buckle on front of belt");
});

test("Awan knit excludes the separately sold scarf and bag on the female rig", () => {
  const skin = new Color(0x835b42);
  const look = {
    top: "awan-top",
    bottom: "awan-bottom",
    footwear: "awan-footwear",
  };
  const female = true;
  assert.ok(compatibleLook(look, "female"));
  const indices = [],
    uv = [],
    channels = [];
  const counts = { top: 0, bottom: 0, footwear: 0 };
  let toes = 0;
  const buckles = new Set();
  drawCollection(
    look,
    female,
    skin,
    (x, y, z, color, slot) => {
      counts[slot]++;
      if (color === skin) {
        assert.equal(slot, "footwear");
        toes++;
      } else if (slot === "footwear" && color.getHex() === 0xfbc77b) {
        buckles.add(Math.sign(x));
      }
    },
    indices,
    uv,
    channels,
  );
  assert.deepEqual(counts, { top: 925, bottom: 1741, footwear: 1114 });
  assert.equal(toes, 282);
  assert.deepEqual(buckles, new Set([-1, 1]));
  assert.equal(indices.length, 3 * (1591 + 2661 + 1260));
  for (let i = 0; i < indices.length; i += 3) {
    const slot = channels[indices[i]];
    assert.ok(slot);
    assert.equal(channels[indices[i + 1]], slot);
    assert.equal(channels[indices[i + 2]], slot);
  }
});

// Measure the finished panels in garment space, before the rig fits the
// wearer. A uniform scale of a slim sleeve would also enlarge the cuff.
for (const female of [false, true]) {
  test(
    (female ? "Oguri" : "Aether") + " keeps sleeve and trouser ease after the Blender bake",
    () => {
      for (const style of collections) {
        const fabric = [];
        const seams = [];
        const uv = [];
        const look = Object.fromEntries(slots.map((slot) => [slot, style + "-" + slot]));
        assert.ok(compatibleLook(look, female ? "female" : "male"));
        drawCollection(
          look,
          female,
          new Color(),
          (x, y, z, color, slot, sleeve, side) => {
            fabric.push({ x, y, z, slot, sleeve, side });
          },
          [],
          uv,
          [],
          seams,
        );
        // Four half-rings, each with the two ends and nine interior
        // stitches. Test after Blender displacement, before rig conversion.
        assert.equal(seams.length, 4 * 11 * 2);
        for (let i = 0; i < seams.length; i += 2) {
          const a = fabric[seams[i]],
            b = fabric[seams[i + 1]];
          assert.equal(a.sleeve, false);
          assert.equal(b.sleeve, false);
          for (const axis of ["x", "y", "z"])
            assert.ok(Math.abs(a[axis] - b[axis]) < 1e-7, style + " open armhole");
        }
        const guide = sleeveGuide(female);
        // A sleeve section is perpendicular to the arm in T, whereas a
        // trouser section remains perpendicular to the vertical leg.
        const diameter = (cut, axis) =>
          Math.max(...cut.map((p) => p[axis])) - Math.min(...cut.map((p) => p[axis]));
        const leg = (height) => {
          const cut = fabric.filter(
            (p, i) =>
              uv[3 * i + 2] &&
              p.slot === "bottom" &&
              !p.sleeve &&
              (p.side === undefined || p.side > 0) &&
              Math.abs(p.y - height) < 0.022,
          );
          return Math.min(diameter(cut, "x"), diameter(cut, "z"));
        };
        const long = style === "midnight-comet" || style === "mampang-65";
        for (const side of [-1, 1]) {
          const panel = fabric.filter(
            (p, i) => p.x * side > 0 && uv[3 * i + 2] === 1 && p.sleeve && p.slot === "top",
          );
          const section = (t) => {
            const cut = panel.filter((p) => Math.abs(sleeveStation(guide, p.x) - t) < 0.034);
            assert.ok(cut.length >= 12, style + " missing sleeve section " + t);
            return ["y", "z"].map((axis) => diameter(cut, axis));
          };
          const upper = section(0.25);
          for (const d of upper) {
            assert.ok(
              long ? d > 0.19 && d < 0.226 : d > 0.17 && d < 0.2,
              style + " upper arm " + d,
            );
          }
          if (long) {
            const elbow = section(0.5),
              forearm = section(0.77),
              wrist = section(0.94);
            for (const k of [0, 1]) {
              assert.ok(wrist[k] > 0.13 && wrist[k] < 0.15, style + " cuff");
              assert.ok(
                upper[k] > elbow[k] &&
                  elbow[k] > forearm[k] &&
                  forearm[k] > 1.15 * wrist[k] &&
                  forearm[k] < 1.35 * wrist[k],
                style + " gradual taper",
              );
            }
          } else {
            const hem = section(0.38);
            for (const k of [0, 1])
              assert.ok(Math.abs(hem[k] - upper[k]) < 0.012, style + " even sleeve");
          }
        }
        const skirt = female && (style === "mampang-65" || style === "toko-cung-starter");
        if (!skirt) assert.ok(leg(0.747) > 0.24, style + " thigh");
        if (style === "midnight-comet") assert.ok(leg(0.404) > 1.5 * leg(0.153), "cargo taper");
        if (style === "basic-casual")
          assert.ok(leg(0.404) > (female ? 0.27 : 0.225), "relaxed denim");
      }
    },
  );
}

// The shirt and binding must share the neckline. A detached rib can disappear
// inside a perfectly straight T-pose shirt even with correct sleeve weights.
for (const model of ["aether", "oguri"]) {
  const gender = modelGender(model);
  for (const style of ["basic-casual", "neutral"]) {
    test(
      gender + " " + style + " – crew collar is open in front, continuous and wider than the neck",
      () => {
        const look = { ...DEFAULT_EXPLORER, gender };
        if (style === "basic-casual") look.top = "basic-casual-top";
        assert.ok(compatibleLook(look));
        const panels = [];
        drawTop(
          {
            grid(cols, rows, point, paint, side) {
              if (!side) panels.push({ cols, rows, point, paint });
              return 0;
            },
          },
          style,
          gender === "female",
        );
        const faces = panels.filter((p) => p.rows > 1);
        assert.equal(faces.length, 2);
        const [back, front] = faces;
        assert.ok(front.point(0.5, 0)[1] < back.point(0.5, 0)[1] - 0.03);
        for (const face of faces) {
          const trim = panels.find(
            (p) =>
              typeof p.paint === "string" &&
              p.cols === face.cols &&
              Math.abs(p.point(0.5, 1)[2] - face.point(0.5, 0)[2]) < 1e-6,
          );
          assert.ok(trim);
          for (let i = 0; i <= face.cols; i++)
            assert.ok(
              new Vector3(...face.point(i / face.cols, 0)).distanceTo(
                new Vector3(...trim.point(i / face.cols, 1)),
              ) < 1e-9,
            );
          assert.ok(Math.abs(face.point(0, 0)[0]) > 0.1);
        }
        for (const end of [0, 1])
          assert.ok(
            new Vector3(...back.point(end, 0)).distanceTo(new Vector3(...front.point(1 - end, 0))) <
              1e-6,
          );
      },
    );
  }
}
