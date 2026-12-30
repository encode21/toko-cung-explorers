import { MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";
import { BufferAttribute, BufferGeometry } from "three";

export async function prepare() {
  await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);
}

// This lookup belongs to the offline paint pass, not the GLB extras.
const originals = new WeakMap();
export const sourceIndices = (geometry) => originals.get(geometry);

// Keep original attribute streams intact (including packed, normalized
// colours and skin weights). Only the simplification metric is floating point.
function gather(attribute, source) {
  const size = attribute.itemSize;
  const values = new attribute.array.constructor(source.length * size);
  const step = attribute.isInterleavedBufferAttribute ? attribute.data.stride : size;
  const offset = attribute.isInterleavedBufferAttribute ? attribute.offset : 0;
  for (let i = 0; i < source.length; ++i)
    for (let k = 0; k < size; ++k)
      values[i * size + k] = attribute.array[source[i] * step + offset + k];
  return new BufferAttribute(values, size, attribute.normalized);
}

// Rounded boxes are triangle soup. The seam of a sphere also has roundoff
// near sin(2π). Weld only if *all* streams match, retaining UV, pigment,
// hard-normal, and joint splits. Never round the stored vertex attributes.
function weld(geometry, attributes) {
  const a = geometry.attributes.position;
  const positions = new Float32Array(a.count * 3);
  const lookup = new Map();
  const unique = new Uint32Array(a.count);
  const retained = [];
  for (let i = 0; i < a.count; ++i) {
    let key = "";
    for (const attr of attributes) {
      for (let k = 0; k < attr.itemSize; ++k) {
        const value = attr.getComponent(i, k);
        if (!Number.isFinite(value)) throw new Error("Nonfinite pet vertex");
        const scaled = Math.round(value * 1e7);
        key += scaled + ",";
        if (attr === a) positions[3 * i + k] = scaled / 1e7;
      }
    }
    let index = lookup.get(key);
    if (index === undefined) {
      lookup.set(key, (index = retained.length));
      retained.push(i);
      positions.copyWithin(3 * index, 3 * i, 3 * i + 3);
    }
    unique[i] = index;
  }
  const indices = geometry.index
    ? Uint32Array.from(geometry.index.array, (i) => unique[i])
    : unique;
  return { positions: positions.subarray(0, 3 * retained.length), indices, retained };
}

// Pieces merges independent features (iris, catchlight, teeth, claws, etc.)
// into the same draw call. Anchor the six extremes of every island so the
// smallest details survive and the lowest foot vertex stays in place.
function anchors(positions, indices, shared) {
  const parent = shared.slice();
  function root(i) {
    while (i !== parent[i]) i = parent[i] = parent[parent[i]];
    return i;
  }
  for (let i = 0; i < indices.length; i += 3) {
    const p = root(indices[i]);
    parent[root(indices[i + 1])] = parent[root(indices[i + 2])] = p;
  }
  const extremes = new Map();
  for (const i of indices) {
    const id = root(i);
    let ends = extremes.get(id);
    if (!ends) extremes.set(id, (ends = Array(6).fill(i)));
    for (let k = 0; k < 3; ++k) {
      const value = positions[3 * i + k];
      if (value < positions[3 * ends[k] + k]) ends[k] = i;
      if (value > positions[3 * ends[k + 3] + k]) ends[k + 3] = i;
    }
  }
  const locked = new Uint8Array(parent.length);
  for (const ends of extremes.values()) for (const i of ends) locked[i] = 1;
  return locked;
}

function metric({ position, normal, uv, color, skinIndex, skinWeight }, retained) {
  const fields = [
    [normal, 0.22],
    [color, 0.68],
    [uv, 0.4],
  ].filter(([attr]) => attr);
  const weights = fields.flatMap(([attr, w]) => Array(attr.itemSize).fill(w));
  // glTF influence slots may change order between vertices. Compare the
  // actual weight of each bone, never its integer palette index.
  const bones = new Map();
  if (skinIndex && skinWeight)
    for (let i = 0; i < position.count; ++i)
      for (let k = 0; k < skinWeight.itemSize; ++k) {
        const bone = skinIndex.getComponent(i, k),
          w = skinWeight.getComponent(i, k);
        if (w) bones.set(bone, (bones.get(bone) ?? 0) + w);
      }
  const channels = new Map();
  for (const [id] of [...bones].sort((a, b) => b[1] - a[1])) {
    if (weights.length >= 32) break;
    channels.set(id, weights.length);
    weights.push(0.65);
  }
  const stride = weights.length;
  const data = new Float32Array(retained.length * stride);
  for (let j = 0; j < retained.length; ++j) {
    const i = retained[j];
    let offset = j * stride;
    for (const [attr] of fields)
      for (let k = 0; k < attr.itemSize; ++k) data[offset++] = attr.getComponent(i, k);
    if (channels.size)
      for (let k = 0; k < skinWeight.itemSize; ++k) {
        const channel = channels.get(skinIndex.getComponent(i, k));
        if (channel !== undefined) data[j * stride + channel] += skinWeight.getComponent(i, k);
      }
  }
  return { weights, data };
}

// On an extremely flat feature, two opposite sides can collapse onto the
// same edge. Pin the affected one-ring and retry. Ignore existing intentional
// double surfaces, such as wings with separate front and back normals.
function protectFolds(input, output, shared, locks) {
  const n = shared.length;
  const folds = new Set();
  const incidence = new Map();
  function edge(a, b) {
    const key = Math.min(a, b) * n + Math.max(a, b);
    const count = (incidence.get(key) ?? 0) + 1;
    incidence.set(key, count);
    if (count === 3) folds.add(key);
  }
  function scan(indices) {
    for (let i = 0; i < indices.length; i += 3) {
      const a = shared[indices[i]],
        b = shared[indices[i + 1]],
        c = shared[indices[i + 2]];
      edge(a, b);
      edge(b, c);
      edge(c, a);
    }
  }
  scan(output);
  if (!folds.size) return false;
  const bad = new Set(folds);
  incidence.clear();
  folds.clear();
  scan(input);
  const pin = new Set();
  for (const key of bad)
    if (!folds.has(key)) {
      pin.add(Math.floor(key / n));
      pin.add(key % n);
    }
  if (!pin.size) return false;
  for (let i = 0; i < input.length; i += 3) {
    const a = input[i],
      b = input[i + 1],
      c = input[i + 2];
    if (pin.has(shared[a]) || pin.has(shared[b]) || pin.has(shared[c]))
      locks[a] = locks[b] = locks[c] = 1;
  }
  return true;
}

export function optimizeGeometry(geometry, ratio) {
  if (!(ratio > 0 && ratio <= 1)) throw new RangeError("Expected a pet triangle ratio in (0, 1]");
  const attributes = Object.values(geometry.attributes);
  const morphs = Object.values(geometry.morphAttributes).flat();
  const { positions, indices, retained } = weld(geometry, attributes.concat(morphs));
  const { weights, data } = metric(geometry.attributes, retained);
  const shared = MeshoptSimplifier.generatePositionRemap(positions, 3);
  const locks = anchors(positions, indices, shared);
  const result = new BufferGeometry();
  const groups = geometry.groups.length ? geometry.groups : [{ start: 0, count: indices.length }];
  const flags = ["LockBorder", "RegularizeLight"];
  let end = 0;
  for (const group of groups) {
    const input = indices.slice(group.start, group.start + group.count);
    const goal = Math.max(3, 3 * Math.round((input.length * ratio) / 3));
    let output = input;
    for (let attempt = 0; goal < input.length && attempt < 4; attempt++) {
      const [simplified] = MeshoptSimplifier.simplifyWithAttributes(
        input,
        positions,
        3,
        data,
        weights.length,
        weights,
        locks,
        goal,
        0.12,
        flags,
      );
      if (!simplified.length) break;
      output = simplified;
      if (!protectFolds(input, output, shared, locks)) break;
    }
    if (geometry.groups.length) result.addGroup(end, output.length, group.materialIndex);
    indices.set(output, end);
    end += output.length;
  }
  const finalIndices = indices.subarray(0, end);
  // Do not reorder triangles across material groups.
  const [remap, count] = MeshoptEncoder.reorderMesh(finalIndices, groups.length === 1, false);
  const source = new Uint32Array(count);
  for (let i = 0; i < remap.length; ++i) if (remap[i] < count) source[remap[i]] = retained[i];
  result.setIndex(
    new BufferAttribute(count < 65536 ? new Uint16Array(finalIndices) : finalIndices.slice(), 1),
  );
  for (const [name, attr] of Object.entries(geometry.attributes))
    result.setAttribute(name, gather(attr, source));
  for (const [name, attrs] of Object.entries(geometry.morphAttributes))
    result.morphAttributes[name] = attrs.map((attr) => gather(attr, source));
  result.morphTargetsRelative = geometry.morphTargetsRelative;
  result.name = geometry.name;
  originals.set(result, source);
  return result;
}
