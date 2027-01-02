// Rebuild from the two published, fitted rigs. Neither user download is needed.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { Box3, MathUtils, Matrix4, Vector3 } from "three";
import { finishFittedOguri, weldedIslands } from "./build-oguri-clean.mjs";

// No flag rebuilds the historical donor for build-oguri-clean. Named
// styles go through the ear-free adapter directly.
const cuts = {
  "--lensa": {
    hairName: "Lensa_Hair",
    donorFile: "aether-lensa-v1.glb",
    output: "oguri-lensa-v1.glb",
    jointCount: 21,
    adaptation:
      " Lensa: fitted the ponytail, side locks and blue bow to 52 player clips with 21 moving joints. Isolated the bow UVs for recoloring.",
  },
  "--awan": {
    hairName: "Awan_Hair",
    donorFile: "aether-awan-v1.glb",
    output: "oguri-awan-v1.glb",
    jointCount: 21,
    adaptation:
      " Awan: removed animal ears and trim. Separated the glasses. Fitted 21 moving joints to all 52 clips.",
  },
  "--senja": {
    hairName: "Senja_Hair",
    donorFile: "aether-senja-v1.glb",
    output: "oguri-senja-v1.glb",
    jointCount: 17,
    adaptation:
      " Senja: removed animal ears, ear trim and headband from the source style. Recolored and masked the bows. Fitted 17 moving joints to all 52 clips.",
  },
  "--aether-short": {
    hairName: "AetherShort_Hair",
    donorFile: "aether-short-v1.glb",
    output: "oguri-aether-short-v2.glb",
    jointCount: 11,
    adaptation:
      " Adapted the cropped Aether fringe and nape to the Oguri head, with 11 animated hair joints.",
  },
  original: {
    hairName: "Illuga_Hair",
    donorFile: "aether-illuga-v1.glb",
    output: "oguri-illuga-v1.glb",
    jointCount: 15,
    adaptation:
      " Replaced the ponytail and fringe with Illuga hair fitted to Oguri and its own 15-joint animation. Preserved both ears and gold cuff.",
  },
};
const key = process.argv[2] ?? "original";
assert(Object.hasOwn(cuts, key), "Unknown cut " + key);
const { hairName, donorFile, output, jointCount, adaptation } = cuts[key];
const short = key === "--aether-short",
  original = key === "original";
const characters = "public/assets/characters/";
function read(file) {
  const bytes = readFileSync(characters + file);
  const end = 20 + bytes.readUInt32LE(12);
  const doc = JSON.parse(bytes.toString("utf8", 20, end));
  const binary = bytes.subarray(end + 8);
  const view = (id) => {
    const { byteOffset = 0, byteLength } = doc.bufferViews[id];
    return binary.subarray(byteOffset, byteOffset + byteLength);
  };
  function data(id) {
    const a = doc.accessors[id],
      v = view(a.bufferView);
    const Type = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }[
      a.componentType
    ];
    const length = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[a.type];
    const stride = doc.bufferViews[a.bufferView].byteStride;
    assert(!stride || stride === length * Type.BYTES_PER_ELEMENT);
    return new Type(v.buffer, v.byteOffset + (a.byteOffset ?? 0), a.count * length);
  }
  return { doc, binary, data, view };
}
const base = read("oguri-v1.glb"),
  source = read(donorFile);
const g = base.doc,
  ref = source.doc;
const parts = [base.binary];
let size = base.binary.byteLength;
function append(array, target) {
  const raw = Buffer.from(array.buffer, array.byteOffset, array.byteLength);
  const index =
    g.bufferViews.push({ buffer: 0, byteOffset: size, byteLength: raw.length, target }) - 1;
  const pad = Buffer.alloc(-raw.length & 3);
  parts.push(raw, pad);
  size += raw.length + pad.length;
  return index;
}
function accessor(meta, array, target) {
  return g.accessors.push({ ...meta, byteOffset: 0, bufferView: append(array, target) }) - 1;
}
function bounds(meta, points) {
  const b = new Box3().setFromArray(points);
  meta.min = b.min.toArray();
  meta.max = b.max.toArray();
}

// Oguri's ears and gold cuff share the ponytail primitive. Follow welded
// position islands through UV seams and retain the complete three islands.
function keepEars() {
  const mesh = g.meshes.find(
    (m) => g.materials[m.primitives[0].material].name === "mtl_chr1006_02_hair",
  );
  const p = mesh.primitives[0],
    a = p.attributes;
  const positions = base.data(a.POSITION),
    faces = base.data(p.indices);
  const joints = base.data(a.JOINTS_0),
    weights = base.data(a.WEIGHTS_0);
  const islands = weldedIslands(positions, faces);
  const ears = new Set(),
    below = new Set();
  for (let i = 0; i < islands.length; i++) {
    const r = islands[i];
    if (positions[i * 3 + 1] < 1.6) below.add(r);
    for (let j = i * 4; j < i * 4 + 4; j++)
      if (weights[j] && g.nodes[g.skins[0].joints[joints[j]]].name.startsWith("Ear_")) ears.add(r);
  }
  const kept = faces.filter((i) => ears.has(islands[i]) && !below.has(islands[i]));
  assert.equal(kept.length, 600 * 3);
  const unique = [...new Set(kept)];
  const remap = new Map(unique.map((vertex, id) => [vertex, id]));
  const replace = (id, data, count) => {
    const raw = base.data(id);
    raw.fill(0);
    raw.set(data);
    const meta = g.accessors[id];
    meta.count = count;
    if (id === a.POSITION) bounds(meta, data);
    else {
      delete meta.min;
      delete meta.max;
    }
  };
  for (const id of Object.values(a)) {
    const orig = base.data(id),
      width = orig.length / islands.length;
    const subset = new orig.constructor(unique.length * width);
    unique.forEach((i, k) => subset.set(orig.subarray(i * width, (i + 1) * width), k * width));
    if (id === a.POSITION) {
      // Reseat both ear roots inside the shorter part. Move the ring and the
      // attached ear together and keep the tips at Oguri's original height.
      for (let i = 0; i < subset.length; i += 3) {
        const seat = 1 - Math.max(0, Math.min(1, (subset[i + 1] - 1.651) / 0.082));
        subset[i] -= Math.sign(subset[i]) * 0.0105 * seat;
        subset[i + 1] -= 0.0085 * seat;
      }
    }
    replace(id, subset, unique.length);
  }
  replace(
    p.indices,
    kept.map((i) => remap.get(i)),
    kept.length,
  );
}
keepEars();

// Align the irises in bind space, with separate width, fringe and nape
// scales. Both published rigs have their head axes aligned with world XYZ.
const shape = short ? new Vector3(0.845, 0.833, 0.87) : new Vector3(0.845, 0.85, 0.87);
const scale = new Vector3().copy(shape).multiplyScalar(ref.nodes[1].matrix[0]);
const fit = (v) => {
  v.multiply(scale)
    .sub(new Vector3(0, 1.6, 0.122).multiply(shape))
    .add(new Vector3(0, 1.489, 0.035));
  if (key === "--lensa") {
    const { smoothstep } = MathUtils;
    // The ear-free head ends below the donor's temple. Ease the inner
    // nape edge forward under both side locks to close that opening.
    const temple =
      smoothstep(Math.abs(v.x), 0.025, 0.058) *
      (1 - smoothstep(Math.abs(v.y - 1.47), 0.014, 0.043)) *
      (1 - smoothstep(Math.abs(v.z + 0.071), 0.005, 0.015));
    // Follow the lapels with the two long front sections and their pivots.
    // Preserve the fringe, the curved free ends and the low ponytail.
    const chest =
      smoothstep(v.z, -0.065, -0.018) *
      smoothstep(v.y, 1.115, 1.24) *
      (1 - smoothstep(v.y, 1.298, 1.416));
    // Keep the ribbon still and give the moving half of the ponytail
    // clearance over the blazer hem during the long stride.
    const tail = (1 - smoothstep(v.z, -0.125, -0.072)) * (1 - smoothstep(v.y, 0.92, 1.34));
    v.z += 0.019 * temple + 0.052 * chest - 0.065 * tail;
  }
  return v;
};
const donor = ref.meshes.find((m) => m.name === hairName).primitives[0];
const srcSkin = ref.skins[0],
  body = g.skins[0];
const mapped = new Map();
const node = (doc, name) => {
  const i = doc.nodes.findIndex((n) => n.name === name);
  assert(i >= 0, name);
  return i;
};
const head = node(g, "Head_0108");
const neck = node(g, "Neck_0107");
mapped.set(node(ref, "mixamorig:Head_06"), head);
mapped.set(node(ref, "mixamorig:Neck_05"), neck);
const locks = srcSkin.joints.filter((n) => ref.nodes[n].name.startsWith(hairName));
assert.equal(locks.length, jointCount);
const bind = new Map();
function rest(asset, idx) {
  const skin = asset.doc.skins[0];
  return new Matrix4().fromArray(
    asset.data(skin.inverseBindMatrices),
    16 * skin.joints.indexOf(idx),
  );
}
for (const target of [head, neck]) bind.set(target, rest(base, target));
for (const id of locks) {
  const index = g.nodes.push({ name: ref.nodes[id].name }) - 1;
  mapped.set(id, index);
  const pivot = fit(new Vector3().setFromMatrixPosition(rest(source, id).invert()));
  bind.set(index, new Matrix4().makeTranslation(pivot).invert());
}
for (const id of locks) {
  const parent = mapped.get(ref.nodes.findIndex((n) => n.children?.includes(id)));
  const child = mapped.get(id);
  const local = bind.get(parent).clone().multiply(bind.get(child).clone().invert());
  g.nodes[child].translation = new Vector3().setFromMatrixPosition(local).toArray();
  (g.nodes[parent].children ??= []).push(child);
}
const localJoints = [...bind.keys()];
const matrices = new Float32Array([...bind.values()].flatMap((matrix) => matrix.toArray()));
const skin =
  g.skins.push({
    joints: localJoints,
    skeleton: neck,
    inverseBindMatrices: accessor(
      {
        type: "MAT4",
        componentType: 5126,
        count: localJoints.length,
      },
      matrices,
    ),
  }) - 1;

const attributes = {};
for (const [name, id] of Object.entries(donor.attributes)) {
  const data = source.data(id).slice(),
    meta = { ...ref.accessors[id] };
  if (name === "POSITION" || name === "NORMAL") {
    for (let i = 0; i < data.length; i += 3) {
      const v = new Vector3().fromArray(data, i);
      if (name === "POSITION") fit(v);
      else v.divide(shape).normalize();
      v.toArray(data, i);
    }
    if (name === "POSITION") bounds(meta, data);
  }
  if (name === "JOINTS_0") {
    const weights = source.data(donor.attributes.WEIGHTS_0);
    for (let i = 0; i < data.length; i++) {
      const target = localJoints.indexOf(mapped.get(srcSkin.joints[data[i]]));
      assert(target >= 0 || !weights[i]);
      data[i] = Math.max(0, target);
    }
  }
  attributes[name] = accessor(meta, data, 34962);
}
const indices = accessor(ref.accessors[donor.indices], source.data(donor.indices), 34963);
const painted = structuredClone(ref.materials[donor.material]);
const texture = painted.pbrMetallicRoughness.baseColorTexture;
const map = ref.textures[texture.index],
  image = ref.images[map.source];
const sampler = original ? 0 : g.samplers.push(ref.samplers[map.sampler]) - 1;
if (original) assert.deepEqual(g.samplers[0], ref.samplers[map.sampler]);
const textureImage =
  g.images.push({ ...image, bufferView: append(source.view(image.bufferView)) }) - 1;
texture.index = g.textures.push({ sampler, source: textureImage }) - 1;
const material = g.materials.push(painted) - 1;
const mesh = g.meshes.push({ name: hairName, primitives: [{ indices, attributes, material }] }) - 1;
g.scenes[0].nodes.push(g.nodes.push({ name: hairName, mesh, skin }) - 1);

// Use only animated local rotations, never body transforms from the donor.
const added = new Map();
function motion(id) {
  if (!added.has(id)) added.set(id, accessor(ref.accessors[id], source.data(id)));
  return added.get(id);
}
for (const clip of g.animations) {
  const src = ref.animations.find((a) => a.name === clip.name);
  let count = 0;
  for (const { sampler, target } of src.channels) {
    if (!locks.includes(target.node)) continue;
    assert.equal(target.path, "rotation");
    const { input, output, interpolation } = src.samplers[sampler];
    assert.equal(ref.accessors[input].max[0], g.accessors[clip.samplers[0].input].max[0]);
    const key =
      clip.samplers.push({ input: motion(input), output: motion(output), interpolation }) - 1;
    clip.channels.push({
      sampler: key,
      target: { node: mapped.get(target.node), path: target.path },
    });
    count++;
  }
  assert.equal(count, locks.length);
}
const { author, license, source: url, title } = ref.asset.extras;
g.asset.extras.hairSource = short
  ? { author, license, source: url, title }
  : ref.asset.extras.hairSource;
g.asset.extras.adaptation += adaptation;
g.buffers[0].byteLength = size;
const json = Buffer.from(JSON.stringify(g)),
  padding = Buffer.alloc(-json.length & 3, 32);
const header = Buffer.alloc(20),
  binary = Buffer.alloc(8);
header.write("glTF");
header.writeUInt32LE(2, 4);
header.writeUInt32LE(28 + json.length + padding.length + size, 8);
header.writeUInt32LE(json.length + padding.length, 12);
header.write("JSON", 16);
binary.writeUInt32LE(size);
binary.write("BIN", 4);
const bytes = Buffer.concat([header, json, padding, binary, ...parts]);
writeFileSync(characters + output, original ? bytes : finishFittedOguri(bytes));
