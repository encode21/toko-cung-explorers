// node scripts/build-awan-salon.mjs /path/to/umamusume_biwa_hayahide_casual.glb
// Use only the supplied hair primitive. Never copy its body, ears, or tail.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { NodeIO } from "@gltf-transform/core";
import { KHRMaterialsUnlit } from "@gltf-transform/extensions";
import sharp from "sharp";
import { Vector3, Matrix4, MathUtils } from "three";
import { writeGLB } from "../art/characters/hair/embun-26/write-glb.mjs";
import { buildPaintedSalon, fitExplorer } from "./build-painted-salon.mjs";

const bytes = readFileSync(process.argv[2]);
assert.equal(
  createHash("sha256").update(bytes).digest("hex"),
  "d4eb4a40d41758dcf7a95ffaa7ed34003f79a127231a53ec9922f3a428df40df",
  "Expected the original Awan master",
);
const root = (
  await new NodeIO().registerExtensions([KHRMaterialsUnlit]).readBinary(bytes)
).getRoot();
const mesh = root.listMeshes()[5];
const cut = mesh.listPrimitives()[0];
const skin = root
  .listNodes()
  .find((n) => n.getMesh() === mesh)
  .getSkin();
const material = cut.getMaterial();
assert.equal(material.getName(), "mtl_chr1023_00_hair");
const P = cut.getAttribute("POSITION"),
  N = cut.getAttribute("NORMAL"),
  U = cut.getAttribute("TEXCOORD_0"),
  J = cut.getAttribute("JOINTS_0"),
  W = cut.getAttribute("WEIGHTS_0");
const name = "Awan_Hair";
const folder = "public/assets/characters/";

// Iris-to-iris alignment. Work in the player's bind space, never in the
// source's animated node transforms. Oguri uses the paired rig adapter.
const origin = new Vector3(0, 1.5205, 0.035);
const scale = new Vector3(1.245, 1.225, 1.235);
const fit = (p) => {
  // Keep the original width at the temples, then ease long curls around
  // the shoulders and retain the opening between the waist and the tips.
  const low = MathUtils.smoothstep(1.4 - p.y, 0, 0.34);
  p.x *= 1 - 0.11 * low;
  p.z -= 0.014 * low;
  return p
    .sub(origin)
    .multiply(scale)
    .add(new Vector3(0, 1.6, 0.122))
    .divideScalar(0.089);
};

// The master contains skin weights but no animation clips. Keep all 21
// active pivots and let the Embun driver trail the character's head motion.
const bones = [],
  ids = new Map([[164, 0]]);
const rig = skin.listJoints();
assert.equal(rig[164].getName(), "Head_0118");
assert.equal(rig[163].getName(), "Neck_0117");
const active = new Set();
for (let i = 0; i < J.getCount(); i++) {
  const w = W.getElement(i, []);
  J.getElement(i, []).forEach((joint, k) => {
    if (w[k] > 0) active.add(joint);
  });
}
for (const [i, node] of rig.entries()) {
  const match = node.getName().match(/^Sp_He_(Hair[0-4])_([LRC])_(0[0-3])_\d+$/);
  if (!match || !active.has(i)) continue;
  const [, group, side, link] = match;
  const segment = Number(link);
  const pivot = new Matrix4().fromArray(skin.getInverseBindMatrices().getElement(i, [])).invert();
  const amplitude = {
    Hair0: 0.037,
    Hair1: 0.046,
    Hair2: 0.055,
    Hair3: 0.069,
    Hair4: 0.067,
  }[group];
  const index = bones.push({
    name: name + group + side + link,
    origin: fit(new Vector3().setFromMatrixPosition(pivot)).toArray(),
    amplitude: amplitude * (1 + segment * 0.25),
    phase: 0.18 + 0.28 * segment + (side === "L" ? 0.08 : 0),
    side: Math.sign(pivot.elements[12]) * (side === "C" ? 0 : 1),
  });
  ids.set(i, index);
}
assert.equal(bones.length, 21);
ids.set(163, bones.length + 1);

// The original glasses occupy distinct UV islands in the same primitive.
// Keep both items independent even when the player changes hair color.
const { data: rgb, info } = await sharp(material.getBaseColorTexture().getImage())
  .removeAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });
assert.equal(info.width, 1024);
assert.equal(info.height, 1024);
const glasses = (i) => (i >= 266 && i < 498) || (i >= 3086 && i < 3124);
const removed = (i) => (i >= 22 && i < 266) || (i >= 1384 && i < 1620) || (i >= 3061 && i < 3086);
const raw = cut.getIndices().getArray();
const frameMap = new Map(),
  frame = [],
  frameIndices = [];
for (let i = 0; i < P.getCount(); i++) {
  if (!glasses(i)) continue;
  frameMap.set(i, frameMap.size);
  // Preserve the original slim red frame and dark temples without a separate texture.
  const p = P.getElement(i, []),
    uv = U.getElement(i, []);
  const off = 3 * (Math.floor(uv[1] * 1024) * 1024 + Math.floor(uv[0] * 1024));
  const rec = Buffer.alloc(9);
  p.forEach((q, j) => rec.writeInt16LE(Math.round((q - [0, 1.5205, 0.035][j]) * 100000), j * 2));
  rgb.copy(rec, 6, off, off + 3);
  frame.push(rec);
}
assert.equal(frame.length, 270);
for (let i = 0; i < raw.length; i += 3) {
  const face = Array.from(raw.subarray(i, i + 3), (v) => frameMap.get(v));
  if (face.every((v) => v === undefined)) continue;
  assert(face.every(Number.isInteger));
  frameIndices.push(...face);
}
const packed = Buffer.concat([...frame, Buffer.from(new Uint16Array(frameIndices).buffer)]);
writeFileSync(
  "src/game/avatar/awan-glasses-data.ts",
  "// Generated by scripts/build-awan-salon.mjs. Do not edit by hand.\n" +
    "export const count = " +
    frame.length +
    ";\n" +
    'export const frame =\n  "' +
    packed.toString("base64") +
    '";\n',
);
// Clear the unused lower panel and the isolated frames and ear jewelry.
for (let y = 0; y < 1024; y++)
  for (let x = 0; x < 1024; x++) {
    if ((x < 511 && y >= 513) || (x < 478 && y < 40) || (x < 35 && y < 330))
      rgb.set([198, 166, 165], 3 * (y * 1024 + x));
  }
// Four painted contact shadows would otherwise leave ear-shaped spots.
// Continue the adjacent pearl shade across those patches, keeping the
// authored centre part and directional highlights around them.
function lift(left, top, right, bottom, shade) {
  for (let y = top; y <= bottom; y++)
    for (let x = left; x <= right; x++) {
      rgb.set(shade(x, y), 3 * (y * 1024 + x));
    }
}
const pearl = () => [243, 239, 239];
lift(509, 321, 549, 369, pearl);
lift(583, 588, 630, 663, (_, y) => {
  const fade = Math.round(MathUtils.smoothstep(y, 609, 639) * 4);
  return [243 - fade, 239 - fade, 239 - fade];
});
lift(935, 264, 1002, 332, pearl);
lift(963, 324, 1007, 361, pearl);
const texture = await sharp(rgb, { raw: info }).png().toBuffer();
const position = [],
  normal = [],
  uv = [],
  joints = [],
  weights = [],
  indices = [],
  map = new Map();
for (let i = 0; i < P.getCount(); i++) {
  if (removed(i) || glasses(i)) continue;
  const [u, v] = U.getElement(i, []);
  map.set(i, position.length / 3);
  position.push(...fit(new Vector3(...P.getElement(i, []))).toArray());
  normal.push(...new Vector3(...N.getElement(i, [])).divide(scale).normalize().toArray());
  uv.push(u, v);
  const w = W.getElement(i, []);
  weights.push(...w);
  joints.push(...J.getElement(i, []).map((j, k) => (w[k] ? ids.get(j) : 0)));
}
const source = raw;
for (let i = 0; i < source.length; i += 3) {
  const face = Array.from(source.subarray(i, i + 3), (v) => map.get(v));
  if (face.every((v) => v === undefined)) continue;
  assert(face.every(Number.isInteger), "A face crosses the removed component");
  indices.push(...face);
}
const credit = JSON.parse(bytes.toString("utf8", 20, 20 + bytes.readUInt32LE(12))).asset.extras;
const adaptation =
  " Awan: removed animal ears and trim. Separated the glasses. Fitted 21 moving joints to all 52 clips.";
writeGLB(folder + "aether-v1.glb", folder + "aether-awan-v1.glb", {
  position,
  normal,
  uv,
  joints,
  weights,
  indices,
  name,
  bones,
  texture,
  credit,
  adaptation,
});
console.log(name, position.length / 3, "vertices,", indices.length / 3, "triangles");
execFileSync(process.execPath, ["scripts/build-oguri-illuga.mjs", "--awan"], { stdio: "inherit" });

await buildPaintedSalon({
  cut: "awan",
  title: "Rambut Awan",
  meshName: name,
  source: "aether-awan-v1.glb",
  dimensions: 1024,
  size: 1024,
  // Hair already owns this atlas. Keep the original padding to avoid
  // pale mip seams at the crown, especially from above on small screens.
  fill: rgb,
  // Preserve the raised curl above the part even at the lowest LOD.
  protect: (_, y) => y > 21.25,
  fit(x, y, z) {
    const [a, b, c] = fitExplorer(x, y, z);
    // The legacy skull and shoulders are shorter and rounder. Keep the
    // crown in place but draw the long free ends closer to the nape.
    const taper = (v, k, r) =>
      Math.sign(v) * (Math.min(Math.abs(v), k) + Math.max(0, Math.abs(v) - k) * r);
    return [
      taper(a, 0.35, 0.47),
      b > 0 ? taper(b, 0.49, 0.68) : taper(b, 0.18, 0.42),
      taper(c, 0.32, 0.39),
    ];
  },
});
