// Aether's cropped style. Keep the original part, fringe and colour gradients.
// Only the nape is re-cut. Reuse the Embun rig adapter to protect both irises.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Vector3, BufferGeometry, Float32BufferAttribute } from "three";
import { writeGLB } from "../art/characters/hair/embun-26/write-glb.mjs";
const source = "public/assets/characters/aether-v1.glb";
const output = process.argv[2] ?? "public/assets/characters/aether-short-v1.glb";
const raw = readFileSync(source);
const end = 20 + raw.readUInt32LE(12);
const doc = JSON.parse(raw.toString("utf8", 20, end));
function view(id) {
  const { byteOffset = 0, byteLength } = doc.bufferViews[id];
  return raw.subarray(end + 8 + byteOffset, end + 8 + byteOffset + byteLength);
}
function data(id) {
  const a = doc.accessors[id],
    buffer = view(a.bufferView);
  const Type = {
    5121: Uint8Array,
    5123: Uint16Array,
    5125: Uint32Array,
    5126: Float32Array,
  }[a.componentType];
  const width = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[a.type];
  assert(
    !doc.bufferViews[a.bufferView].byteStride ||
      doc.bufferViews[a.bufferView].byteStride === width * Type.BYTES_PER_ELEMENT,
  );
  return new Type(buffer.buffer, buffer.byteOffset + (a.byteOffset || 0), a.count * width);
}
const node = doc.nodes.find((n) => n.name === "Object_8");
const p = doc.meshes[node.mesh].primitives[0],
  a = p.attributes;
const P = data(a.POSITION),
  N = data(a.NORMAL),
  U = data(a.TEXCOORD_0),
  I = data(p.indices);
const atlas = doc.materials[p.material].pbrMetallicRoughness.baseColorTexture.index;
const texture = view(doc.images[doc.textures[atlas].source].bufferView);
assert.equal(P.length / 3, 2187);
// The UV island starting at vertex 1241 includes the entire plait up to the
// junction with the swept-back locks. Its rim stays welded at UV seams.
const group = Array.from({ length: P.length / 3 }, (_, i) => i);
function island(i) {
  return i === group[i] ? i : (group[i] = island(group[i]));
}
for (let i = 0; i < I.length; i += 3) {
  const [a, b, c] = I.subarray(i, i + 3);
  group[island(a)] = island(b);
  group[island(c)] = island(a);
}
const position = [],
  normal = [],
  uv = [],
  indices = [],
  joints = [],
  weights = [];
const bones = [
  ["Curl", 0, 19.8, 1, 0.07],
  ["Fringe", 0, 19.05, 1.7, 0.04],
  ["TempleL", 1.03, 18.78, 0.91, 0.052],
  ["TempleR", -1.03, 18.78, 0.91, 0.052],
  ["SideL", 1.28, 19.21, 0.0, 0.055],
  ["SideR", -1.28, 19.21, 0.0, 0.055],
  ["NapeL", 0.72, 17.97, -0.41, 0.058],
  ["NapeR", -0.72, 17.97, -0.41, 0.058],
  ["LockR", -0.35, 17.4, -0.6, 0.064],
  ["Lock", 0, 17.44, -0.78, 0.061],
  ["LockL", 0.35, 17.4, -0.6, 0.063],
].map(([label, x, y, z, amplitude], i) => ({
  name: "AetherShort_Hair" + label,
  origin: [x, y, z],
  amplitude,
  phase: 0.15 + 0.07 * (i % 4),
  side: Math.sign(x),
}));
function add(point, n, tex, joint, t) {
  const i = position.length / 3;
  position.push(...point);
  normal.push(...n);
  uv.push(...tex);
  const w = Math.min(1, Math.max(0, t));
  const f = w * w * (3 - 2 * w);
  joints.push(f > 0.5 ? joint : 0, f > 0.5 ? 0 : joint, 0, 0);
  weights.push(Math.max(f, 1 - f), Math.min(f, 1 - f), 0, 0);
  return i;
}
const map = new Map();
for (let i = 240; i < 2011; i++) {
  if (island(i) === island(1241)) continue;
  const [x, y, z] = P.subarray(i * 3, i * 3 + 3);
  const side = x < 0 ? 1 : 0;
  const tuft = i >= 1945;
  const yn = y - 0.10945 * Math.max(y - 18.65, 0) ** 2;
  const n = new Vector3().fromArray(N, i * 3);
  n.y /= 1 - 0.2189 * Math.max(y - 18.65, 0);
  const [bone, w] = tuft
    ? [1, (y - 19.85) / 0.82]
    : z > 1.44
      ? [2, (19.03 - y) / 0.98]
      : z > 0.4
        ? [3 + side, (18.72 - y) / 1.3]
        : Math.abs(x) > 1.2
          ? [5 + side, (Math.abs(x) - 1.25) / 0.72]
          : [7 + side, Math.min((17.94 - y) / 0.95, (Math.abs(x) - 0.52) / 0.32)];
  map.set(i, add([x, yn, z], n.normalize().toArray(), [U[i * 2], U[i * 2 + 1] + 1], bone, w));
}
for (let i = 0; i < I.length; i += 3) {
  const face = [...I.subarray(i, i + 3)].filter((v) => map.has(v));
  assert(face.length === 0 || face.length === 3);
  if (face.length) indices.push(...face.map((v) => map.get(v)));
}
const original = position.length;
// Divide the opening into three rings, sharing the two inside edges. Along
// each ring taper the width and thickness toward a single bent tip.
function lock(seq, joint, end) {
  const ring = seq.map((i) => new Vector3().fromArray(position, map.get(i) * 3));
  const center = ring.reduce((a, p) => a.add(p), new Vector3()).multiplyScalar(1 / ring.length);
  let prev = [];
  for (let j = 0; j <= 8; j++) {
    const t = j / 8,
      wave = Math.sin(t * Math.PI),
      side = Math.sign(end[0]);
    const row = ring.map((q, index) => {
      const v = q.clone().sub(center);
      const o = center.clone().lerp(new Vector3(...end), t);
      o.z += (joint === 10 ? 0.116 : 0.088) * wave;
      o.x -= side * (0.105 + 0.04 * t) * wave;
      o.addScaledVector(
        new Vector3(v.x, v.y * (1 - t), v.z * (1 - 0.52 * t)),
        (1 - t) * (1 + 0.1 * wave),
      );
      const tex = [0.175 + v.x * 0.135, 0.974 - 0.018 * t + 0.064 * v.z * wave - 0.013 * wave];
      const target = add(o.toArray(), [0, 0, -1], tex, joint, t);
      if (j === 0) {
        const start = map.get(seq[index]);
        for (const buffer of [weights, joints])
          for (let c = 0; c < 4; c++) buffer[target * 4 + c] = buffer[start * 4 + c];
      }
      return target;
    });
    if (j > 0)
      for (let a = 0; a < ring.length; a++) {
        const b = (a + 1) % ring.length;
        indices.push(prev[a], prev[b], row[a]);
        if (j < 8) indices.push(prev[b], row[b], row[a]);
      }
    prev = row;
  }
}
lock([1665, 1848, 1847, 1599, 1598, 1821, 1824, 1823, 1671], 9, [-0.68, 16.71, -0.64]);
lock([1847, 1846, 1180, 1595, 1656, 1599], 10, [0.11, 16.56, -0.89]);
lock([1180, 1182, 1800, 1799, 1703, 1596, 1595], 11, [0.58, 16.83, -1.015]);
const geo = new BufferGeometry();
geo.setAttribute("position", new Float32BufferAttribute(position, 3));
geo.setIndex(indices);
geo.computeVertexNormals();
const computed = geo.attributes.normal.array;
for (let i = original; i < normal.length; i++) normal[i] = computed[i];
writeGLB(source, output, {
  name: "AetherShort_Hair",
  position,
  normal,
  uv,
  indices,
  joints,
  weights,
  bones,
  texture,
  adaptation:
    " Aether Pendek: shortened the crown, replaced the braid with three curved locks at the nape, and rigged the ends for all 52 clips.",
});
console.log(output, indices.length / 3, position.length / 3);
