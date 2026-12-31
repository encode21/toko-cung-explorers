// Aether rig adapter. Positions and joint origins use the source mesh bind space.
// Input joint 0 is Head, joint 1 is bones[0], etc., final joint is Neck. Output shares Aether's one skin.
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import assert from "node:assert/strict";

const align = (n) => Math.ceil(n / 4) * 4;
const widths = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const formats = {
  5121: Uint8Array,
  5123: Uint16Array,
  5125: Uint32Array,
  5126: Float32Array,
};

function bounds(data, width) {
  const min = Array(width).fill(Infinity),
    max = Array(width).fill(-Infinity);
  data.forEach((x, i) => {
    const k = i % width;
    min[k] = Math.min(min[k], x);
    max[k] = Math.max(max[k], x);
  });
  return { min, max };
}

function readDocument(sourcePath) {
  const data = readFileSync(sourcePath);
  assert.equal(data.toString("ascii", 0, 4), "glTF");
  assert.equal(data.readUInt32LE(4), 2);
  const end = 20 + data.readUInt32LE(12);
  const doc = JSON.parse(data.toString("utf8", 20, end));
  assert.equal(data.toString("ascii", end + 4, end + 8), "BIN\0");
  assert.equal(doc.buffers.length, 1);
  const views = doc.bufferViews.map(({ byteOffset = 0, byteLength }) =>
    data.subarray(end + 8 + byteOffset, end + 8 + byteOffset + byteLength),
  );
  const array = (id) => {
    const a = doc.accessors[id],
      view = views[a.bufferView];
    const Type = formats[a.componentType],
      width = widths[a.type];
    const stride = doc.bufferViews[a.bufferView].byteStride;
    assert(!stride || stride === width * Type.BYTES_PER_ELEMENT, "Expected packed accessor");
    return new Type(view.buffer, view.byteOffset + (a.byteOffset || 0), a.count * width);
  };
  function addView(buffer, target) {
    const index = views.push(buffer) - 1;
    doc.bufferViews.push(target ? { buffer: 0, target } : { buffer: 0 });
    return index;
  }
  function accessor(values, type, componentType = 5126, target, withBounds = false) {
    const data = new formats[componentType](values);
    const bufferView = addView(Buffer.from(data.buffer), target);
    const a = {
      bufferView,
      componentType,
      type,
      count: data.length / widths[type],
    };
    if (withBounds) Object.assign(a, bounds(data, widths[type]));
    return doc.accessors.push(a) - 1;
  }
  function save(path) {
    let length = 0;
    views.forEach((view, i) => {
      Object.assign(doc.bufferViews[i], {
        byteOffset: length,
        byteLength: view.length,
      });
      length += align(view.length);
    });
    doc.buffers[0].byteLength = length;
    const json = Buffer.from(JSON.stringify(doc));
    const binHeader = 20 + align(json.length),
      glb = Buffer.alloc(binHeader + 8 + length);
    glb.write("glTF");
    glb.writeUInt32LE(2, 4);
    glb.writeUInt32LE(glb.length, 8);
    glb.writeUInt32LE(align(json.length), 12);
    glb.write("JSON", 16);
    json.copy(glb, 20);
    glb.fill(0x20, 20 + json.length, binHeader);
    glb.writeUInt32LE(length, binHeader);
    glb.write("BIN\0", binHeader + 4);
    views.forEach((view, i) => view.copy(glb, binHeader + 8 + doc.bufferViews[i].byteOffset));
    writeFileSync(path, glb);
  }
  return { doc, views, array, addView, accessor, save };
}

function preserveEyes({ doc, views, array }, node) {
  // In this particular Aether export the irises and catchlights share the
  // hair primitive. They occupy vertices 0..239. Keep their UVs and weights.
  const mesh = doc.meshes[node.mesh],
    p = mesh.primitives[0];
  assert.equal(doc.accessors[p.attributes.POSITION].count, 2187, "Different Aether topology");
  const indices = array(p.indices),
    keep = [];
  for (let i = 0; i < indices.length; i += 3) {
    const t = indices.subarray(i, i + 3);
    if (t.every((k) => k < 240)) keep.push(...t);
    else
      assert(
        t.every((k) => k >= 240),
        "A triangle crosses the eye boundary",
      );
  }
  assert.equal(keep.length, 312 * 3);
  const changes = new Map([[p.indices, new indices.constructor(keep)]]);
  for (const id of Object.values(p.attributes)) {
    const a = doc.accessors[id],
      width = widths[a.type];
    const data = array(id).subarray(0, 240 * width);
    changes.set(id, data);
  }
  // Original views group several meshes by attribute. Repack those groups
  // without the discarded haircut. Other vertex records stay byte-identical.
  const affected = new Set([...changes.keys()].map((id) => doc.accessors[id].bufferView));
  for (const view of affected) {
    const chunks = [];
    let offset = 0;
    doc.accessors.forEach((a, id) => {
      if (a.bufferView !== view) return;
      const data = changes.get(id) ?? array(id);
      if (changes.has(id)) {
        a.count = data.length / widths[a.type];
        if (a.min || a.max) Object.assign(a, bounds(data, widths[a.type]));
      }
      chunks.push(Buffer.from(data.buffer, data.byteOffset, data.byteLength));
      a.byteOffset = offset;
      offset += data.byteLength;
    });
    views[view] = Buffer.concat(chunks);
  }
  mesh.name = "Aether_Eyes";
}

// The original Braid0 rotates relative to Head in all 52 clips. Sample the
// change in that motion over a short interval. This rejects static pose tilt,
// produces little motion in Idle and more during footfalls, and needs no
// independently ticking oscillator. Smooth and delay per free lock.
function movingLock(times, source, { phase = 0, amplitude = 0, side = 0 }) {
  const n = times.length - 1,
    span = times[n] - times[0];
  const loop = source.slice(0, 4).every((v, i) => Math.abs(v - source[4 * n + i]) < 1e-5);
  function at(seconds, axis) {
    let t = seconds;
    if (loop) t = times[0] + ((((t - times[0]) % span) + span) % span);
    t = Math.max(times[0], Math.min(times[n], t));
    let hi = 1;
    while (hi < n && times[hi] < t) hi++;
    const a = source[4 * (hi - 1) + axis],
      b = source[4 * hi + axis];
    return a + ((b - a) * (t - times[hi - 1])) / (times[hi] - times[hi - 1]);
  }
  const q = new Float32Array(4 * (n + 1));
  const lag = Math.min(0.065, span * 0.23) * phase;
  const dt = Math.min(0.085, span * 0.3);
  for (let i = 0; i <= n; i++) {
    const t = times[i] - lag;
    const drift = (axis, s) => at(s, axis) - at(s - dt, axis);
    const response = (axis) =>
      (drift(axis, t) + 2 * drift(axis, t - dt / 4) + drift(axis, t - dt / 2)) / 4;
    const pitch = response(0),
      yaw = response(1),
      roll = response(2);
    const x = pitch * 18,
      y = yaw * 19 - side * pitch * 3,
      z = roll * 24 + side * pitch * 6;
    const size = Math.hypot(x, y, z);
    const half = amplitude * Math.min(1, size) * 0.5;
    const k = size > 0 ? Math.sin(half) / size : 0;
    q.set([x * k, y * k, z * k, Math.cos(half)], 4 * i);
  }
  if (loop) q.set(q.subarray(0, 4), 4 * n);
  return q;
}

function extendSkeleton({ doc, array, views, accessor }, skin, bones) {
  const head = doc.nodes.findIndex((n) => n.name === "mixamorig:Head_06");
  const driver = doc.nodes.findIndex((n) => n.name === "Braid0");
  const headJoint = skin.joints.indexOf(head),
    first = skin.joints.length;
  assert(headJoint >= 0 && driver >= 0);
  const oldBind = array(skin.inverseBindMatrices);
  const inverse = new Float32Array(oldBind.length + bones.length * 16);
  inverse.set(oldBind);
  const offset = oldBind.slice(headJoint * 16 + 12, headJoint * 16 + 15);
  const newNodes = bones.map(({ name, origin }, i) => {
    assert(name && !doc.nodes.some((n) => n.name === name), "Duplicate joint name: " + name);
    assert(origin.length === 3 && origin.every(Number.isFinite));
    const [x, y, z] = origin;
    // The bind orientation of Head is identity in raw Aether mesh space.
    const translation = [x + offset[0], y + offset[1], z + offset[2]];
    const node = doc.nodes.push({ name, translation }) - 1;
    doc.nodes[head].children.push(node);
    skin.joints.push(node);
    inverse.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -x, -y, -z, 1], (first + i) * 16);
    return node;
  });
  const ibm = doc.accessors[skin.inverseBindMatrices];
  assert(!ibm.byteOffset && views[ibm.bufferView].length === oldBind.byteLength);
  views[ibm.bufferView] = Buffer.from(inverse.buffer);
  ibm.count = skin.joints.length;
  const cache = new Map();
  for (const clip of doc.animations) {
    const channel = clip.channels.find(
      (c) => c.target.node === driver && c.target.path === "rotation",
    );
    assert(channel, "Missing Braid0 in " + clip.name);
    const { input, output } = clip.samplers[channel.sampler];
    const times = array(input),
      base = array(output);
    newNodes.forEach((node, i) => {
      const key = [input, output, i].join("/");
      if (!cache.has(key)) cache.set(key, accessor(movingLock(times, base, bones[i]), "VEC4"));
      const sampler =
        clip.samplers.push({
          input,
          output: cache.get(key),
          interpolation: "LINEAR",
        }) - 1;
      clip.channels.push({ sampler, target: { node, path: "rotation" } });
    });
  }
  const neck = skin.joints.indexOf(doc.nodes.findIndex((n) => n.name === "mixamorig:Neck_05"));
  assert(neck >= 0);
  return [headJoint, ...bones.map((_, i) => first + i), neck];
}

export function writeGLB(sourcePath, outPath, hair) {
  assert.notEqual(resolve(sourcePath), resolve(outPath), "Keep the source GLB intact");
  const { position, normal, uv, indices, joints, weights, texture, bones } = hair;
  const count = position.length / 3;
  assert(
    Number.isInteger(count) &&
      count > 0 &&
      normal.length === position.length &&
      uv.length === 2 * count,
  );
  assert(
    indices.length &&
      !(indices.length % 3) &&
      indices.every((i) => Number.isInteger(i) && i >= 0 && i < count),
  );
  assert(joints.length === count * 4 && weights.length === count * 4);
  assert(joints.every((j) => Number.isInteger(j) && j >= 0 && j <= bones.length + 1));
  assert([position, normal, uv, weights].every((a) => a.every(Number.isFinite)));
  assert(
    bones.every((b) =>
      [b.amplitude, b.phase, b.side].every((v) => v === undefined || Number.isFinite(v)),
    ),
  );
  assert(Buffer.isBuffer(texture) && texture.toString("ascii", 1, 4) === "PNG");
  const glb = readDocument(sourcePath);
  const { doc, accessor, addView } = glb;
  const node = doc.nodes.find((n) => n.name === "Object_8");
  assert(node && doc.animations.length === 52, "Use the adapted Aether.glb");
  preserveEyes(glb, node);
  const skin = doc.skins[node.skin];
  const remap = extendSkeleton(glb, skin, bones);
  const normalized = Float32Array.from(weights);
  const jointData = new Uint16Array(joints.length);
  for (let i = 0; i < normalized.length; i += 4) {
    const w = normalized.subarray(i, i + 4),
      sum = w.reduce((a, b) => a + b, 0);
    assert(sum > 0 && w.every((v) => v >= 0), "Invalid skin weights");
    for (let k = 0; k < 4; k++) {
      w[k] /= sum;
      jointData[i + k] = w[k] ? remap[joints[i + k]] : 0;
    }
  }
  const name = hair.name ?? "Embun26_Hair";
  const source =
    doc.images.push({
      name,
      mimeType: "image/png",
      bufferView: addView(texture),
    }) - 1;
  const sampler =
    doc.samplers.push({
      magFilter: 9729,
      minFilter: 9987,
      wrapS: 33071,
      wrapT: 33071,
    }) - 1;
  const index = doc.textures.push({ source, sampler }) - 1;
  const material =
    doc.materials.push({
      name,
      alphaMode: "OPAQUE",
      doubleSided: true,
      extensions: { KHR_materials_unlit: {} },
      pbrMetallicRoughness: {
        baseColorTexture: { index },
        metallicFactor: 0,
        roughnessFactor: 1,
      },
    }) - 1;
  const attributes = {
    POSITION: accessor(position, "VEC3", 5126, 34962, true),
    NORMAL: accessor(normal, "VEC3", 5126, 34962),
    TEXCOORD_0: accessor(uv, "VEC2", 5126, 34962),
    JOINTS_0: accessor(jointData, "VEC4", skin.joints.length <= 256 ? 5121 : 5123, 34962),
    WEIGHTS_0: accessor(normalized, "VEC4", 5126, 34962),
  };
  const faces = accessor(indices, "SCALAR", count < 65536 ? 5123 : 5125, 34963);
  const mesh =
    doc.meshes.push({
      name,
      primitives: [{ attributes, indices: faces, material, mode: 4 }],
    }) - 1;
  const hairNode = doc.nodes.push({ name, mesh, skin: node.skin }) - 1;
  doc.scenes[doc.scene ?? 0].nodes.push(hairNode);
  if (hair.credit) doc.asset.extras.hairSource = hair.credit;
  doc.asset.extras.adaptation +=
    hair.adaptation ??
    " Embun 2.6: original parametric haircut and original hand-directed vector color atlas. The new haircut with secondary motion replaces the original hair geometry. Original irises retained.";
  glb.save(outPath);
}
