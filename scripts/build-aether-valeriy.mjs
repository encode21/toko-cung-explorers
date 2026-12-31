// node scripts/build-aether-valeriy.mjs [genshin_impact_valeriy_default.glb] [output.glb]
// Valeriy's hair shares one material with his ears, neck, cape and collar.
// Read only the disconnected hair islands and the original unlit atlas.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Matrix4, Vector3 } from "three";
import { writeGLB } from "../art/characters/hair/embun-26/write-glb.mjs";

const [
  source = "art/oguri-local/Valeriy.glb",
  output = "public/assets/characters/aether-valeriy-v1.glb",
] = process.argv.slice(2);
const raw = readFileSync(source);
const end = 20 + raw.readUInt32LE(12);
const doc = JSON.parse(raw.toString("utf8", 20, end));
const { author, source: url, license, title } = doc.asset.extras;
assert(url.endsWith("cc54a28cca5e42fbbf57ce11f1b728ca"), "Expected Valeriy Default");
function view(id) {
  const { byteOffset = 0, byteLength } = doc.bufferViews[id];
  return raw.subarray(end + 8 + byteOffset, end + 8 + byteOffset + byteLength);
}
function data(id) {
  const a = doc.accessors[id],
    buffer = view(a.bufferView);
  const Type = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }[
    a.componentType
  ];
  const width = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[a.type];
  assert(
    !doc.bufferViews[a.bufferView].byteStride ||
      doc.bufferViews[a.bufferView].byteStride === width * Type.BYTES_PER_ELEMENT,
  );
  return new Type(buffer.buffer, buffer.byteOffset + (a.byteOffset || 0), a.count * width);
}
const atlas = doc.materials[0].pbrMetallicRoughness.baseColorTexture.index;
const texture = view(doc.images[doc.textures[atlas].source].bufferView);

// Fit in bind coordinates, independent of the character's idle head tilt.
// Anchor the fringe at the eyes and leave the native crown silhouette intact.
const sx = 15.4,
  sy = 15.2,
  sz = 15.95;
function fit(x, y, z) {
  return [sx * x, 18.025 + (y - 1.8365) * sy, 0.13 + sz * z];
}
function fitNormal(nx, ny, nz) {
  return new Vector3(nx / sx, ny / sy, nz / sz).normalize().toArray();
}
const position = [],
  normal = [],
  uv = [],
  indices = [],
  joints = [],
  weights = [];
const bones = [],
  skin = doc.skins[0],
  inv = data(skin.inverseBindMatrices);
const jointMap = new Map();
for (const [j, node] of skin.joints.entries()) {
  const match = /^Bone_(Hair[A-N]01_[LR])_\d+$/.exec(doc.nodes[node].name);
  if (!match) continue;
  const origin = new Vector3().setFromMatrixPosition(new Matrix4().fromArray(inv, j * 16).invert());
  const name = match[1];
  jointMap.set(
    j,
    bones.push({
      name: "Valeriy_" + name,
      origin: fit(...origin.toArray()),
      side: Math.sign(origin.x),
      amplitude: /Hair[ABCDFIL]/.test(name) ? 0.052 : 0.036,
      phase: 0.16 + 0.09 * (bones.length % 5),
    }),
  );
}
assert.equal(bones.length, 14);
assert.equal(doc.nodes[skin.joints[71]].name, "Bip001 Head_053");
jointMap.set(71, 0);
jointMap.set(70, bones.length + 1);
jointMap.set(25, bones.length + 1);

for (const [name, start, count] of [
  ["Object_274", 0, 2076],
  ["Object_276", 9592, 12080],
]) {
  const node = doc.nodes.find((n) => n.name === name);
  const p = doc.meshes[node.mesh].primitives[0],
    a = p.attributes;
  assert.equal(p.material, 0);
  assert.equal(node.skin, 0);
  assert.equal(doc.accessors[a.POSITION].count, count);
  const pos = data(a.POSITION),
    norm = data(a.NORMAL),
    coord = data(a.TEXCOORD_0);
  const joints0 = data(a.JOINTS_0),
    weights0 = data(a.WEIGHTS_0),
    tris = data(p.indices);
  const offset = position.length / 3 - start;
  for (let i = start; i < count; i++) {
    const v = pos.subarray(i * 3, i * 3 + 3);
    position.push(...fit(...v));
    normal.push(...fitNormal(...norm.subarray(i * 3, i * 3 + 3)));
    uv.push(coord[2 * i], coord[2 * i + 1]);
    const mix = new Map();
    for (let k = i * 4; k < i * 4 + 4; k++) {
      if (weights0[k] === 0) continue;
      const j = jointMap.get(joints0[k]);
      assert(j !== undefined, "Unexpected influence: " + joints0[k]);
      mix.set(j, (mix.get(j) || 0) + weights0[k]);
    }
    const influences = [...mix].sort((a, b) => b[1] - a[1]);
    for (let k = 0; k < 4; k++) {
      const [joint, w] = influences[k] ?? [0, 0];
      joints.push(joint);
      weights.push(w);
    }
  }
  for (let k = 0; k < tris.length; k += 3) {
    const face = tris.subarray(k, k + 3);
    if (face.every((i) => i < start)) continue;
    assert(face.every((i) => i >= start));
    for (const i of face) indices.push(i + offset);
  }
}
assert.equal(indices.length / 3, 5650);
assert.equal(new Set(indices).size, 4564);
writeGLB("public/assets/characters/aether-v1.glb", output, {
  name: "Valeriy_Hair",
  adaptation:
    " Valeriy Default hair fitted to Aether in bind space with the original UVs and texture. Adjusted crown, fringe and nape. Preserved Aether's irises and added secondary motion on 14 hair joints.",
  credit: { author, source: url, license, title },
  position,
  normal,
  indices,
  uv,
  weights,
  joints,
  bones,
  texture,
});
