// node scripts/build-senja-salon.mjs /path/to/umamusume_buena_vista_casual.glb
// Use only the supplied hair primitive. Never copy its body, ears, or band.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { NodeIO } from "@gltf-transform/core";
import { KHRMaterialsUnlit } from "@gltf-transform/extensions";
import sharp from "sharp";
import { Vector3, Matrix4, MathUtils } from "three";
import { writeGLB } from "../art/characters/hair/embun-26/write-glb.mjs";
import { buildPaintedSalon, fitExplorer } from "./build-painted-salon.mjs";

const bytes = readFileSync(process.argv[2]);
assert.equal(
  createHash("sha256").update(bytes).digest("hex"),
  "cb4806484f91aa2cd7c7cd422619b11c2611fcd58bfbe6abcbde991db2a63be6",
  "Expected the original Senja master",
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
assert.equal(material.getName(), "mtl_chr1114_00_hair");
const P = cut.getAttribute("POSITION"),
  N = cut.getAttribute("NORMAL"),
  U = cut.getAttribute("TEXCOORD_0"),
  J = cut.getAttribute("JOINTS_0"),
  W = cut.getAttribute("WEIGHTS_0");
const name = "Senja_Hair";
const folder = "public/assets/characters/";

// Iris-to-iris alignment. Work in the player's bind space, never in the
// source's animated node transforms. Oguri uses the paired rig adapter.
const origin = new Vector3(0, 1.414, 0.035);
const scale = new Vector3(1.28, 1.25, 1.27);
const fit = (p) =>
  p
    .sub(origin)
    .multiply(scale)
    .add(new Vector3(0, 1.6, 0.122))
    .divideScalar(0.089);

// The master contains skin weights but no animation clips. Keep all 17
// active pivots and let the Embun driver trail the character's head motion.
const bones = [],
  ids = new Map([[146, 0]]);
const rig = skin.listJoints();
assert.equal(rig[146].getName(), "Head_0106");
assert.equal(rig[145].getName(), "Neck_0105");
for (const [i, node] of rig.entries()) {
  const match = node.getName().match(/^Sp_He_(Hair[0-4]|Ribbon0)_([LRC])_(0[01])_\d+$/);
  if (!match) continue;
  const [, group, side, link] = match;
  const tip = link === "01";
  if (tip && group !== "Hair2" && group !== "Hair4") continue;
  const pivot = new Matrix4().fromArray(skin.getInverseBindMatrices().getElement(i, [])).invert();
  const amplitude = {
    Hair0: 0.037,
    Hair1: 0.046,
    Hair2: 0.055,
    Hair3: 0.069,
    Hair4: 0.079,
    Ribbon0: 0.088,
  }[group];
  const index = bones.push({
    name: name + group + side + link,
    origin: fit(new Vector3().setFromMatrixPosition(pivot)).toArray(),
    amplitude: amplitude * (tip ? 1.35 : 1),
    phase: (tip ? 0.76 : 0.22) + (side === "L" ? 0.08 : 0),
    side: Math.sign(pivot.elements[12]) * (side === "C" ? 0 : 1),
  });
  ids.set(i, index);
}
assert.equal(bones.length, 17);
ids.set(145, bones.length + 1);

// Separate the bow UVs into the empty lower-left quadrant. The whole
// haircut stays one draw call. Dyes use the same mask in all three LODs.
const { data: rgb, info } = await sharp(material.getBaseColorTexture().getImage())
  .removeAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });
assert.equal(info.width, 1024);
assert.equal(info.height, 1024);
for (let y = 818; y < 1024; y++)
  for (let x = 930; x < 1024; x++) {
    const src = (y * 1024 + x) * 3;
    const light = (rgb[src] * 0.3 + rgb[src + 1] * 0.6 + rgb[src + 2] * 0.1) / 255;
    const tint = [91 + light * 154, 23 + light * 109, 38 + light * 104];
    rgb.set(tint, src - 768 * 3);
  }
// Retire the original gold bows, ear trim and checked band from the atlas.
// Preserve the adjacent dark UV seam samples on the swept rear locks.
for (let y = 754; y < 1024; y++)
  for (let x = 546; x < 1024; x++) {
    const i = (y * 1024 + x) * 3;
    const [r, g, b] = rgb.subarray(i, i + 3);
    if (y > 851 || (r > b + 30 && g > b + 20)) rgb.set([152, 89, 82], i);
  }
const texture = await sharp(rgb, { raw: info }).png().toBuffer();
const position = [],
  normal = [],
  uv = [],
  joints = [],
  weights = [],
  indices = [],
  map = new Map();
for (let i = 0; i < P.getCount(); i++) {
  if ((i >= 2579 && i < 2653) || (i >= 2945 && i < 3313)) continue;
  const ribbon = i >= 2653 && i < 2945;
  const [u, v] = U.getElement(i, []);
  assert(ribbon ? u > 0.91 && v > 0.8 : u > 0.49 || v < 0.5);
  map.set(i, position.length / 3);
  position.push(...fit(new Vector3(...P.getElement(i, []))).toArray());
  normal.push(...new Vector3(...N.getElement(i, [])).divide(scale).normalize().toArray());
  uv.push(ribbon ? u - 0.75 : u, v);
  const w = W.getElement(i, []);
  weights.push(...w);
  joints.push(...J.getElement(i, []).map((j, k) => (w[k] ? ids.get(j) : 0)));
}
const source = cut.getIndices().getArray();
for (let i = 0; i < source.length; i += 3) {
  const face = Array.from(source.subarray(i, i + 3), (v) => map.get(v));
  if (face.every((v) => v === undefined)) continue;
  assert(face.every(Number.isInteger), "A face crosses the removed ear or band");
  indices.push(...face);
}
const credit = JSON.parse(bytes.toString("utf8", 20, 20 + bytes.readUInt32LE(12))).asset.extras;
const adaptation =
  " Senja: removed animal ears, ear trim and headband from the source style. Recolored and masked the bows. Fitted 17 moving joints to all 52 clips.";
writeGLB(folder + "aether-v1.glb", folder + "aether-senja-v1.glb", {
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
execFileSync(process.execPath, ["scripts/build-oguri-illuga.mjs", "--senja"], { stdio: "inherit" });

await buildPaintedSalon({
  cut: "senja",
  title: "Pita Senja",
  meshName: name,
  source: "aether-senja-v1.glb",
  dimensions: 1024,
  size: 1024,
  // Hair already owns this atlas. Keep the original padding to avoid
  // pale mip seams at the crown, especially from above on small screens.
  fill: rgb,
  fit(x, y, z) {
    const [a, b, c] = fitExplorer(x, y, z);
    // The legacy skull and shoulders are shorter and rounder. Keep the
    // crown in place but draw the long free ends closer to the nape.
    const drop = MathUtils.smoothstep(-b, -0.08, 0.36);
    return [
      a - Math.sign(a) * Math.max(0, Math.abs(a) - 0.34) * (0.28 + 0.23 * drop),
      b + 0.1 * drop,
      c + Math.max(0, -c - 0.32) * (0.38 + 0.25 * drop),
    ];
  },
});
