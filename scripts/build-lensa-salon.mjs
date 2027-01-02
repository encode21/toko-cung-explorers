// node scripts/build-lensa-salon.mjs /path/to/umamusume_etsuko_otonashi.glb
// Adapt the supplied hair and blue bow only. Keep all original UV seams,
// end shapes, normals and skin influences. Neither player rig needs a new clip.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { NodeIO } from "@gltf-transform/core";
import { KHRMaterialsUnlit } from "@gltf-transform/extensions";
import { Matrix4, Vector3 } from "three";
import sharp from "sharp";
import { writeGLB } from "../art/characters/hair/embun-26/write-glb.mjs";
import { buildPaintedSalon, fitExplorer } from "./build-painted-salon.mjs";

const bytes = readFileSync(process.argv[2]);
assert.equal(
  createHash("sha256").update(bytes).digest("hex"),
  "f56048e2ca5c68f0fef54d4b8fa47151090ad407b06a2e64bb4e4bf13791cb11",
  "Expected the original Lensa master",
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
assert.equal(material.getName(), "mtl_chr9003_00_hair");
const P = cut.getAttribute("POSITION"),
  N = cut.getAttribute("NORMAL"),
  U = cut.getAttribute("TEXCOORD_0"),
  J = cut.getAttribute("JOINTS_0"),
  W = cut.getAttribute("WEIGHTS_0");
const name = "Lensa_Hair";
const folder = "public/assets/characters/";

// Align the iris plane in bind space. Keep the narrow low ponytail behind
// the collar while the two longer side sections cross in front of the chest.
const origin = new Vector3(0, 1.502, 0.035);
const scale = new Vector3(1.25, 1.235, 1.24);
const fit = (p) =>
  p
    .sub(origin)
    .multiply(scale)
    .add(new Vector3(0, 1.6, 0.122))
    .divideScalar(0.089);

const bones = [],
  ids = new Map([[98, 0]]);
const rig = skin.listJoints();
assert.equal(rig[98].getName(), "Head_074");
assert.equal(rig[97].getName(), "Neck_073");
const active = new Set();
for (let i = 0; i < J.getCount(); i++) {
  const w = W.getElement(i, []);
  J.getElement(i, []).forEach((joint, k) => {
    if (w[k] > 0) active.add(joint);
  });
}
for (const [i, node] of rig.entries()) {
  const match = node.getName().match(/^Sp_He_(Hair[0-4]|Ribbon0)_([LRC])_(0[0-4])_\d+$/);
  if (!match || !active.has(i)) continue;
  const [, group, side, link] = match;
  const segment = Number(link);
  const pivot = new Matrix4().fromArray(skin.getInverseBindMatrices().getElement(i, [])).invert();
  // The knot stays close to the neck. Keep lateral movement at the jaw
  // small, delaying the free tips independently of the fringe and ribbon.
  const amplitude = {
    Hair0: 0.031,
    Hair1: 0.036,
    Hair2: 0.049,
    Hair3: 0.051,
    Hair4: 0.084,
    Ribbon0: 0.069,
  }[group];
  const index = bones.push({
    name: name + group + side + link,
    origin: fit(new Vector3().setFromMatrixPosition(pivot)).toArray(),
    amplitude: amplitude * (1 + segment * 0.23),
    phase: 0.18 + 0.25 * segment + (side === "L" ? 0.08 : 0),
    side: Math.sign(pivot.elements[12]) * (side === "C" ? 0 : 1),
  });
  ids.set(i, index);
}
assert.equal(bones.length, 21);
ids.set(97, bones.length + 1);

// Relocate the UV islands of the fixed blue bow into the unused lower-left
// panel reserved by the salon dye shader. One material serves all components.
const { data: rgb, info } = await sharp(material.getBaseColorTexture().getImage())
  .removeAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });
assert.equal(info.width, 1024);
assert.equal(info.height, 1024);
for (let y = 512; y < 1024; y++) {
  for (let x = 0; x < 512; x++) {
    const at = 3 * (y * 1024 + x);
    if (y >= 600 && y < 688 && x < 504) {
      const src = 3 * ((y - 176) * 1024 + x + 8);
      rgb.copy(rgb, at, src, src + 3);
    } else rgb.set([63, 36, 41], at);
  }
}
const texture = await sharp(rgb, { raw: info }).png().toBuffer();
const position = [],
  normal = [],
  uv = [],
  joints = [],
  weights = [];
const indices = Array.from(cut.getIndices().getArray());
const ribbon = (i) => (i >= 2206 && i < 2492) || (i >= 2911 && i < 2927) || (i >= 302 && i < 308);
for (let i = 0; i < P.getCount(); i++) {
  const [u, v] = U.getElement(i, []);
  const a = ribbon(i) ? u - 8 / 1024 : u;
  const b = ribbon(i) ? v + 176 / 1024 : v;
  assert.equal(a < 0.49 && b > 0.5, ribbon(i));
  position.push(...fit(new Vector3(...P.getElement(i, []))).toArray());
  normal.push(...new Vector3(...N.getElement(i, [])).divide(scale).normalize().toArray());
  uv.push(a, b);
  const w = W.getElement(i, []);
  weights.push(...w);
  joints.push(...J.getElement(i, []).map((j, k) => (w[k] ? ids.get(j) : 0)));
}
for (let i = 0; i < indices.length; i += 3) {
  assert.equal(ribbon(indices[i]), ribbon(indices[i + 1]));
  assert.equal(ribbon(indices[i]), ribbon(indices[i + 2]));
}
const credit = JSON.parse(bytes.toString("utf8", 20, 20 + bytes.readUInt32LE(12))).asset.extras;
const adaptation =
  " Lensa: fitted the ponytail, side locks and blue bow to 52 player clips with 21 moving joints. Isolated the bow UVs for recoloring.";
writeGLB(folder + "aether-v1.glb", folder + "aether-lensa-v1.glb", {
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
execFileSync(process.execPath, ["scripts/build-oguri-illuga.mjs", "--lensa"], { stdio: "inherit" });
await buildPaintedSalon({
  cut: "lensa",
  title: "Rambut Pita Biru Lensa",
  meshName: name,
  source: "aether-lensa-v1.glb",
  dimensions: 1024,
  size: 1024,
  fill: rgb,
  // Keep the two sides of the upper fringe joined after decimation.
  protect(x, y, z) {
    const [a, b, c] = fitExplorer(x, y, z);
    return b > 0.33 && b < 0.393 && Math.abs(a) < 0.21 && c > 0.19;
  },
  fit(x, y, z) {
    const [a, b, c] = fitExplorer(x, y, z);
    const taper = (v, k, r) =>
      Math.sign(v) * (Math.min(Math.abs(v), k) + Math.max(0, Math.abs(v) - k) * r);
    return [
      taper(a, 0.34, 0.58),
      b > 0 ? taper(b, 0.47, 0.78) : taper(b, 0.21, 0.39),
      taper(c, 0.32, 0.4),
    ];
  },
});
