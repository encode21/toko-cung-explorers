import { brushed } from "../src/game/avatar/salon/brushed.ts";
// node --import tsx scripts/check-head-catalog.mjs /tmp/head.json
import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { Matrix4, Vector3 } from "three";
import { HAIR_STYLES, SALON_STYLES, normalizeAvatar } from "../src/identity/avatar.ts";
import { DEFAULT_EXPLORER, EXPLORER_AGES } from "../src/identity/explorer.ts";
import { WARDROBE } from "../src/identity/wardrobe.ts";
import { createExplorerRig, EXPLORER_URL } from "../src/game/avatar/explorer-rig.ts";
const bytes = await readFile(new URL("../public" + EXPLORER_URL, import.meta.url));
const source = await new GLTFLoader()
  .setMeshoptDecoder(MeshoptDecoder)
  .parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), "");
const rig = createExplorerRig(source.scene, source.animations);
const skull = rig.scene.getObjectByName("Head");
const hats = ["none", ...WARDROBE.filter((x) => x.slot === "headwear").map((h) => h.id)];
const ages = EXPLORER_AGES.map((x) => x.id);
const eyewearOptions = ["none", ...WARDROBE.filter((x) => x.slot === "eyewear").map((x) => x.id)];
const ids = [...SALON_STYLES, ...HAIR_STYLES];
assert.equal(brushed.size, 36);
for (const id of brushed)
  assert(
    SALON_STYLES.some((s) => s.id === id),
    id,
  );
const tiers = ["HIGH", "MEDIUM", "LOW"];
const results = [],
  checked = new WeakSet();
const fit = (hair, headwear = "none", age = "adult", eyewear = "none") =>
  rig.apply({ ...DEFAULT_EXPLORER, headwear, age, eyewear }, false, { hair, expression: "smile" });
fit("short");
// Wait for the optional index simplifier to become usable, including on slow CI.
const short = skull.getObjectByName("HairLocks_short");
const deadline = Date.now() + 10000;
do {
  rig.updateHair(0, 0, "LOW");
  if (short.geometry.index.count <= 1500) break;
  assert(Date.now() < deadline, "Starter simplifier did not load within 10 seconds");
  await new Promise((ok) => setTimeout(ok, 10));
} while (true);
const face = skull.getObjectByName("Head_skin");
const skin = face.geometry;
let combinations = 0;
const p = new Vector3(),
  local = new Matrix4();
for (const { id } of ids) {
  assert.equal(normalizeAvatar({ hair: id }).hair, id);
  const entry = {
    id,
    hats: hats.length,
    triangles: [0, 0, 0],
    draws: [0, 0, 0],
    maxY: 0,
    minY: 0,
    radius: 0,
  };
  for (const hat of hats) {
    for (const age of ages)
      for (const eyewear of eyewearOptions) {
        fit(id, hat, age, eyewear);
        assert.equal(face.geometry, skin);
        assert(face.visible);
        for (const [slot, value] of Object.entries({ headwear: hat, eyewear })) {
          const socket = skull.getObjectByName("Socket_" + slot);
          const visible = socket.children.filter((item) => item.visible);
          assert.deepEqual(
            visible.map((item) => item.name),
            // Awan uses its own frame on the playable GLBs (trial-accessories.test.mjs).
            // The legacy rig must clear the previous glasses when this ID arrives.
            value === "none" || value === "awan-eyewear" ? [] : [value],
            id + " " + hat + " " + eyewear,
          );
          socket.updateWorldMatrix(true, false);
          assert(socket.matrixWorld.elements.every(Number.isFinite));
          for (const item of visible) {
            item.updateWorldMatrix(false, false);
            assert(item.matrixWorld.elements.every(Number.isFinite));
          }
        }
        const measure = hat === "none" && age === "adult" && eyewear === "none";
        for (const [level, tier] of tiers.entries()) {
          rig.updateHair(1 / 60, 0, tier);
          const active = [];
          rig.scene.traverseVisible((node) => {
            if (node.userData.hairStyle) active.push(node);
          });
          assert.equal(active.length, 1, id + " " + hat);
          assert.equal(active[0].userData.hairStyle, id === "cap" ? "short" : id);
          let calls = 0,
            triangles = 0;
          if (measure && !level) rig.scene.updateMatrixWorld(true);
          active[0].traverseVisible((m) => {
            if (!m.isMesh) return;
            const g = m.geometry;
            assert(g.index?.count && g.index.count % 3 === 0 && !m.material.transparent, id);
            calls++;
            triangles += g.index.count / 3;
            const pos = g.attributes.position;
            if (!checked.has(g)) {
              checked.add(g);
              for (const x of [
                ...Object.values(g.attributes),
                ...(g.morphAttributes.position || []),
              ]) {
                assert.equal(x.count, pos.count);
                assert(x.array.every(Number.isFinite), m.name);
              }
              assert(g.index.array.every((k) => k < pos.count));
              const weights = g.attributes.skinWeight;
              if (weights)
                for (let i = 0; i < weights.count; i++)
                  assert(
                    Math.abs(
                      weights.getX(i) + weights.getY(i) + weights.getZ(i) + weights.getW(i) - 1,
                    ) < 0.02,
                  );
            }
            if (measure && !level) {
              local.copy(skull.matrixWorld).invert().multiply(m.matrixWorld);
              for (let i = 0; i < pos.count; i++) {
                m.getVertexPosition(i, p).applyMatrix4(local);
                entry.maxY = Math.max(entry.maxY, p.y);
                entry.minY = Math.min(entry.minY, p.y);
                entry.radius = Math.max(entry.radius, Math.hypot(p.x, p.z));
              }
            }
          });
          assert(
            calls > 0 && calls <= (level === 0 ? 2 : 1),
            id + " " + tier + " " + hat + " " + calls,
          );
          assert(
            triangles <= [4500, 1500, 500][level],
            id + " " + tier + " " + hat + " " + triangles,
          );
          entry.triangles[level] = Math.max(entry.triangles[level], triangles);
          entry.draws[level] = Math.max(entry.draws[level], calls);
          combinations++;
        }
      }
  }
  results.push(entry);
}
assert.equal(
  combinations,
  ids.length * hats.length * ages.length * eyewearOptions.length * tiers.length,
);
rig.dispose();
console.log(ids.length, hats.length, combinations);
await writeFile(
  process.argv[2],
  JSON.stringify({ hats, ages, eyewearOptions, combinations, results }, null, 2),
);
