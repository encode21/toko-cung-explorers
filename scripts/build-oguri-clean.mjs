// Build the ear-free variants from the fitted v1 files without disturbing existing saves.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import sharp from "sharp";
import { Box3, Matrix4, Vector3 } from "three";
const folder = "public/assets/characters/";

function read(bytes) {
  const end = 20 + bytes.readUInt32LE(12);
  const doc = JSON.parse(bytes.toString("utf8", 20, end));
  assert.equal(doc.animations.length, 52);
  const bin = bytes.subarray(end + 8);
  const views = doc.bufferViews.map(({ byteOffset = 0, byteLength }) =>
    bin.subarray(byteOffset, byteOffset + byteLength),
  );
  function data(id) {
    const a = doc.accessors[id],
      v = views[a.bufferView];
    const Type = {
      5121: Uint8Array,
      5123: Uint16Array,
      5125: Uint32Array,
      5126: Float32Array,
    }[a.componentType];
    const width = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[a.type];
    const stride = doc.bufferViews[a.bufferView].byteStride;
    assert(!stride || stride === width * Type.BYTES_PER_ELEMENT);
    return new Type(v.buffer, v.byteOffset + (a.byteOffset ?? 0), a.count * width);
  }
  const node = doc.nodes.find((n) => n.name === "Object_715");
  const p = doc.meshes[node.mesh].primitives[0];
  assert.equal(doc.materials[p.material].name, "mtl_chr1006_02_hair");
  const tex = doc.materials[p.material].pbrMetallicRoughness.baseColorTexture.index;
  return { doc, views, data, node, p, tex };
}

function encode({ doc, views }) {
  const parts = [];
  let size = 0;
  for (const [i, v] of doc.bufferViews.entries()) {
    const b = views[i],
      pad = Buffer.alloc(-b.length & 3);
    v.byteOffset = size;
    v.byteLength = b.length;
    parts.push(b, pad);
    size += b.length + pad.length;
  }
  doc.buffers[0].byteLength = size;
  const json = Buffer.from(JSON.stringify(doc)),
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
  return Buffer.concat([header, json, padding, binary, ...parts]);
}

// The replacement cut occupies its own last node in the fitted GLB. Move it
// into the old hair slot so the original 703 joints retain their node indices.
export function finishFittedOguri(bytes) {
  const file = read(bytes),
    { doc: g, node, p, tex } = file;
  assert.equal(g.accessors[p.indices].count, 600 * 3);
  const replacement = g.nodes.at(-1),
    last = g.nodes.length - 1;
  assert.equal(replacement.mesh, g.meshes.length - 1);
  assert.match(replacement.name, /_Hair$/);
  const cut = g.meshes[replacement.mesh].primitives[0];
  assert.equal(cut.material, g.materials.length - 1);
  const newTex = g.materials[cut.material].pbrMetallicRoughness.baseColorTexture;
  assert.equal(newTex.index, g.textures.length - 1);
  const image = g.textures[tex].source,
    view = g.images[image].bufferView;
  assert.equal(g.textures[newTex.index].source, g.images.length - 1);
  g.images[image] = g.images.pop();
  g.textures[tex] = g.textures.pop();
  g.textures[tex].source = image;
  newTex.index = tex;
  g.materials[p.material] = g.materials.pop();
  cut.material = p.material;
  g.meshes[node.mesh] = g.meshes.pop();
  replacement.mesh = node.mesh;
  g.nodes[g.nodes.indexOf(node)] = g.nodes.pop();
  for (const scene of g.scenes) scene.nodes = scene.nodes.filter((n) => n !== last);
  // The old hair texture is the only buffer view not shared with the rest
  // of the body. Leave the zeroed spans in the shared streams compressed.
  omitPrimitive(file, p, view);
  g.asset.extras.adaptation =
    g.asset.extras.adaptation.replace(" Preserved both ears and gold cuff.", "") +
    " Removed animal ears and cuff.";
  removeTail(file);
  return encode(file);
}

function omitPrimitive({ doc: g, views }, p, view) {
  views.splice(view, 1);
  g.bufferViews.splice(view, 1);
  const omitted = new Set([p.indices, ...Object.values(p.attributes)]);
  const remap = new Map();
  g.accessors = g.accessors.filter((a, i) => {
    if (omitted.has(i)) return false;
    if (a.bufferView > view) a.bufferView--;
    remap.set(i, remap.size);
    return true;
  });
  for (const img of g.images) if (img.bufferView > view) img.bufferView--;
  for (const mesh of g.meshes)
    for (const prim of mesh.primitives) {
      prim.indices = remap.get(prim.indices);
      for (const key of Object.keys(prim.attributes))
        prim.attributes[key] = remap.get(prim.attributes[key]);
    }
  for (const s of g.skins) s.inverseBindMatrices = remap.get(s.inverseBindMatrices);
  for (const anim of g.animations)
    for (const sampler of anim.samplers) {
      sampler.input = remap.get(sampler.input);
      sampler.output = remap.get(sampler.output);
    }
}

// All three builds use the same standalone waist tail. Its streams are
// last in each shared view. Drop its texture and geometry, keeping the
// skeleton intact so the 52 clips and clothing attachments stay compatible.
function removeTail(file) {
  const { doc: g, views } = file;
  const id = g.nodes.findIndex((n) => n.name === "Object_717");
  assert(id >= 0);
  const [node] = g.nodes.splice(id, 1);
  assert.equal(node.mesh, g.meshes.length - 1);
  const [tail] = g.meshes.pop().primitives;
  assert.equal(tail.material, g.materials.length - 1);
  const material = g.materials.pop();
  assert.equal(material.name, "mtl_tail0001_00");
  assert.equal(material.pbrMetallicRoughness.baseColorTexture.index, g.textures.length - 1);
  assert.equal(g.textures.pop().source, g.images.length - 1);

  // Fitted cuts append hair joints after the removed scene root.
  const shift = (i) => {
    assert.notEqual(i, id);
    return i > id ? i - 1 : i;
  };
  for (const scene of g.scenes) scene.nodes = scene.nodes.filter((n) => n !== id).map(shift);
  for (const n of g.nodes) if (n.children) n.children = n.children.map(shift);
  for (const skin of g.skins) {
    skin.joints = skin.joints.map(shift);
    if (skin.skeleton !== undefined) skin.skeleton = shift(skin.skeleton);
  }
  for (const clip of g.animations)
    for (const { target } of clip.channels) target.node = shift(target.node);

  const streams = [tail.indices, ...Object.values(tail.attributes)].map((i) => g.accessors[i]);
  for (const a of streams.sort((a, b) => b.byteOffset - a.byteOffset)) {
    const i = a.bufferView;
    const stride = g.bufferViews[i].byteStride ?? 4;
    assert.equal(a.byteOffset + a.count * stride, views[i].length);
    views[i] = views[i].subarray(0, a.byteOffset);
  }
  omitPrimitive(file, tail, g.images.pop().bufferView);
  g.asset.extras.adaptation += " Removed waist tail and its texture.";
}

export function weldedIslands(positions, faces) {
  const byPosition = new Map();
  const parent = Array.from({ length: positions.length / 3 }, (_, i) => {
    const key = [...positions.slice(3 * i, 3 * i + 3)].map((v) => Math.round(v * 1e5)).join();
    if (!byPosition.has(key)) byPosition.set(key, i);
    return byPosition.get(key);
  });
  function root(i) {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]];
      i = parent[i];
    }
    return i;
  }
  for (let f = 0; f < faces.length; f += 3) {
    const r = root(faces[f]);
    parent[root(faces[f + 1])] = r;
    parent[root(faces[f + 2])] = r;
  }
  return parent.map((_, i) => root(i));
}

// Shape the silver ponytail and its two gold ribbons in Oguri's bind space.
// The base and knot stay fixed. Ease into the shorter drop over the first
// 5 cm, tuck the ends in, and keep the small tips on the cords proportional.
const pony = /^Sp_He_Hair4_[LR]_\d\d_0\d+$/;
const tie = /^Sp_He_Ribbon0_[LR]_\d\d_0\d+$/;

function gather(v, ribbon, normal) {
  const d = Math.max(0, 1.565 - v.y);
  if (!d) return v;
  const t = Math.min(d / 0.05, 1);
  const drop = (d - 0.025 * t) * t;
  const end = ribbon ? Math.max(0, 1.178 - v.y) : 0;
  const shorten = ribbon ? 0.64 : 0.535;
  const span = ribbon ? 0.39 : 0.46;
  const u = Math.min(1, d / span);
  const ease = u * u * (3 - 2 * u);
  const width = ribbon ? 0.38 : 0.22;
  const inset = ribbon ? 0.04 : 0.045;
  const scale = 1 - width * ease;
  if (normal) {
    // Inverse transpose of the deformation Jacobian, including the taper.
    const slope = (6 * u * (1 - u)) / span;
    const dy = 1 - shorten * t + (end > 0 ? shorten - 0.25 : 0);
    normal.x /= scale;
    normal.y = (normal.y + slope * (inset * normal.z - width * v.x * normal.x)) / dy;
    normal.normalize();
  }
  v.x *= scale;
  v.y += shorten * (drop - end) + 0.25 * end;
  v.z += inset * ease;
  return v;
}

function shortenPonytail({ doc: g, node, p, data }) {
  const skin = g.skins[node.skin];
  const names = skin.joints.map((id) => g.nodes[id].name);
  const a = p.attributes;
  const positions = data(a.POSITION),
    normals = data(a.NORMAL);
  const joints = data(a.JOINTS_0),
    weights = data(a.WEIGHTS_0);
  // Include UV splits and head-weighted vertices on the same lock. Never
  // shorten the face-framing pieces, even where they extend past the collar.
  const islands = weldedIslands(positions, data(p.indices));
  const selected = new Map();
  for (let j = 0; j < joints.length; j++) {
    if (!weights[j]) continue;
    const name = names[joints[j]];
    if (pony.test(name) || tie.test(name)) selected.set(islands[j >> 2], tie.test(name));
  }
  const point = new Vector3(),
    normal = new Vector3();
  let count = 0;
  islands.forEach((id, i) => {
    if (!selected.has(id)) return;
    normal.fromArray(normals, i * 3);
    gather(point.fromArray(positions, i * 3), selected.get(id), normal).toArray(positions, i * 3);
    normal.toArray(normals, i * 3);
    count++;
  });
  assert.equal(count, 2174);
  const bounds = new Box3().setFromArray(positions);
  g.accessors[a.POSITION].min = bounds.min.toArray();
  g.accessors[a.POSITION].max = bounds.max.toArray();

  // The clips animate rotation only. Reposition each pivot with its lock
  // and express the new rest offset in the already shortened parent frame.
  const binds = data(skin.inverseBindMatrices);
  const moved = new Set();
  skin.joints.forEach((id, i) => {
    if (!pony.test(names[i]) && !tie.test(names[i])) return;
    const joint = g.nodes[id];
    const parent = skin.joints.findIndex((n) => g.nodes[n].children?.includes(id));
    assert(parent >= 0 && parent < i);
    const world = new Matrix4().fromArray(binds, 16 * i).invert();
    const pos = new Vector3().setFromMatrixPosition(world);
    if (pos.y >= 1.565) return;
    assert(pos.y > 1);
    gather(pos, tie.test(names[i]));
    world
      .setPosition(pos)
      .invert()
      .toArray(binds, 16 * i);
    joint.translation = pos.applyMatrix4(new Matrix4().fromArray(binds, 16 * parent)).toArray();
    moved.add(id);
  });
  assert.equal(moved.size, 10);
  for (const clip of g.animations)
    for (const { target } of clip.channels)
      if (moved.has(target.node)) assert.equal(target.path, "rotation");
}

// Keep every vertex in the ponytail, ribbons, bangs and underlying crown.
// These spans are the disjoint UV islands in the original Oguri v1 primitive.
function removeOrnaments({ doc: g, p, data }) {
  const a = p.attributes,
    n = g.accessors[a.POSITION].count;
  assert.equal(n, 3935);
  const skip = new Set();
  for (const [start, end] of [
    [419, 531],
    [3617, 3811], // ears
    [1435, 1533],
    [3839, 3935], // ear cuff
    [1254, 1274],
    [3592, 3617], // forehead band
    [1198, 1254], // upright grey lock
  ])
    for (let i = start; i < end; i++) skip.add(i);
  const ids = data(p.indices);
  const kept = ids.filter((i) => !skip.has(i));
  assert.equal(ids.length - kept.length, 714 * 3);
  const vertices = [...new Set(kept)].sort((x, y) => x - y);
  const mapping = new Map(vertices.map((i, k) => [i, k]));
  for (let i = 0; i < ids.length; i += 3) {
    assert.equal(skip.has(ids[i]), skip.has(ids[i + 1]));
    assert.equal(skip.has(ids[i]), skip.has(ids[i + 2]));
  }
  for (const id of Object.values(a)) {
    const orig = data(id),
      width = orig.length / n;
    vertices.forEach((i, k) => orig.copyWithin(k * width, i * width, (i + 1) * width));
    orig.fill(0, vertices.length * width);
    const meta = g.accessors[id];
    meta.count = vertices.length;
    if (id === a.POSITION) {
      const dimension = (k) => vertices.map((_, i) => orig[3 * i + k]);
      meta.min = [0, 1, 2].map((k) => Math.min(...dimension(k)));
      meta.max = [0, 1, 2].map((k) => Math.max(...dimension(k)));
    } else {
      delete meta.min;
      delete meta.max;
    }
  }
  // A few crown vertices shared a small influence with the removed ear roots.
  // Merge those weights into the head without disturbing the ponytail rig.
  const skin = g.skins[g.nodes.find((n) => n.name === "Object_715").skin];
  const names = skin.joints.map((id) => g.nodes[id].name);
  const head = names.indexOf("Head_0108");
  assert(head >= 0);
  const joints = data(a.JOINTS_0);
  const weights = data(a.WEIGHTS_0);
  for (let i = 0; i < joints.length; i += 4) {
    const group = joints.subarray(i, i + 4);
    if (!group.some((j) => names[j].startsWith("Ear_"))) continue;
    const merged = new Map();
    group.forEach((j, k) => {
      const id = names[j].startsWith("Ear_") ? head : j;
      merged.set(id, (merged.get(id) ?? 0) + weights[i + k]);
    });
    const ordered = [...merged].sort((a, b) => b[1] - a[1]);
    for (let k = 0; k < 4; k++) {
      joints[i + k] = ordered[k]?.[0] ?? 0;
      weights[i + k] = ordered[k]?.[1] ?? 0;
    }
  }
  ids.fill(0);
  ids.set(kept.map((i) => mapping.get(i)));
  const meta = g.accessors[p.indices];
  meta.count = kept.length;
  delete meta.min;
  delete meta.max;
}

// The loose tuft covered the crown seam. Keep the stitched scalp and carry
// the ponytail's silver gradient across the UV cut. The five diamonds and
// both ear roots also cast painted shadows into the source base color.
async function restoreSilver({ doc: g, views, tex }) {
  const slot = g.images[g.textures[tex].source].bufferView;
  const { data, info } = await sharp(views[slot])
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  assert.equal(info.width, 1024);
  assert.equal(info.height, 1024);
  const smooth = (t) => {
    const h = Math.min(1, Math.max(0, t));
    return h * h * (3 - 2 * h);
  };
  const stroke = (delta, r) => 1 - smooth(Math.abs(delta) / r);
  function paint(x, y, l, mix = 1) {
    const i = (y * 1024 + x) * 4;
    for (const [channel, bias] of [0, -2, 1].entries()) {
      data[i + channel] = Math.round((1 - mix) * data[i + channel] + mix * (l + bias));
    }
  }
  // Silver tracks the existing hair palette. Cool the crown toward the knot
  // and break the fringe sheen at lock boundaries.
  for (let y = 15; y < 278; y++)
    for (let x = 8; x < 100; x++) {
      const t = (y - 15) / 263;
      const v = x - 52 - 2 * Math.cos(t * 5);
      const sheen = 8 * stroke(y - 94 + v * 0.35, 69);
      const gather = smooth((y - 108) / 75) * smooth((270 - y) / 56);
      const strand =
        11 * stroke(v * (1 + t) - 29 + 8 * t, 5) + 8 * stroke(v * (1 + t) + 21 + 7 * t, 5);
      paint(x, y, 214 + sheen - 3 * stroke(y - 177, 54) - gather * strand);
    }
  for (let y = 328; y <= 508; y++)
    for (let x = 428; x <= 535; x++) {
      const d = Math.min(Math.hypot(x - 463, y - 462) - 25, Math.hypot(x - 496, y - 371) - 22);
      const red = data[(y * 1024 + x) * 4];
      const a = y < 414 ? 496 : 463,
        b = y < 414 ? 371 : 462;
      const t = (x - a + 32) / 62;
      const flow = y - b - 0.52 * (x - a) + 8 * Math.sin(t * Math.PI);
      const sweep = (delta, width) =>
        t > 0 && t < 1 ? stroke(flow - delta, Math.sin(t * Math.PI) * width) : 0;
      const silver =
        215 +
        5 * stroke(x + y - (y < 414 ? 873 : 945), 46) -
        24 * sweep(0, 3.1) -
        14 * sweep(15, 2.8) +
        5 * sweep(-7, 6);
      paint(x, y, silver, Math.max(smooth((15 - d) / 10), smooth((red - 222) / 12)));
    }
  for (let y = 283; y <= 495; y++)
    for (let x = 88; x <= 396; x++) {
      const red = data[(y * 1024 + x) * 4];
      const d = Math.min(
        ...[
          [136, 391],
          [184, 390],
          [232, 381],
          [285, 368],
          [336, 361],
        ].map(([u, v]) => Math.abs(x - u) + Math.abs(y - v)),
      );
      const w = x - 234;
      const lock = (start, slant, low, high, width) => {
        const t = (y - low) / (high - low);
        return t < 0 || t > 1
          ? 0
          : stroke(x - start - slant * t, width * Math.sin(t * Math.PI) + 0.15);
      };
      const cuts =
        38 * lock(201, 15, 305, 432, 2.8) +
        32 * lock(257, 31, 335, 442, 2.5) +
        21 * lock(166, -10, 341, 425, 2.5) +
        20 * lock(310, 18, 319, 411, 2.6) +
        12 * lock(240, -10, 337, 398, 2.8);
      const shine = 9 * stroke(y - 387 + w * 0.16, 22) * (0.7 + 0.3 * Math.cos(x * 0.15));
      const silver = 210 + 10 * smooth((y - 333) / 93) + shine - cuts;
      const middle = stroke(w, 79) * smooth((y - 275) / 10);
      paint(
        x,
        y,
        silver,
        Math.max(smooth((59 - d) / 19), smooth((red - 218) / 10) * smooth((y - 280) / 20), middle),
      );
    }
  views[slot] = await sharp(data, { raw: info }).png({ compressionLevel: 9 }).toBuffer();
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const f = read(readFileSync(folder + "oguri-v1.glb"));
  removeOrnaments(f);
  shortenPonytail(f);
  await restoreSilver(f);
  removeTail(f);
  f.doc.asset.extras.adaptation +=
    " Removed ears, forehead diamonds, cuff and grey lock. Restored silver crown and fringe shading. Shortened ponytail and ribbons to shoulder length.";
  writeFileSync(folder + "oguri-v3.glb", encode(f));
  writeFileSync(
    folder + "oguri-illuga-v3.glb",
    finishFittedOguri(readFileSync(folder + "oguri-illuga-v1.glb")),
  );
}
