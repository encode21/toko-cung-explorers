// Convert a skinned Aether cut to one indexed mesh for the Explorer salon.
// UV islands, vertex fallback, LODs and motion all come from this source.
import { readFile, writeFile } from "node:fs/promises";
import sharp from "sharp";
import { MeshoptSimplifier as simplify } from "meshoptimizer";
import { MathUtils } from "three";

const { smoothstep, clamp } = MathUtils;

// Transfer the Aether bind coordinates to local V4 Head space. Each cut can
// refine this fit before quantization without affecting existing silhouettes.
export function fitExplorer(ox, oy, oz) {
  const back = smoothstep(0.62 - oz, 0.15, 0.88),
    neck = back * smoothstep(18.36 - oy, 0.2, 1.1);
  const temple = smoothstep(19.03 - oy, 0.13, 1.14) * smoothstep(oy - 16.7, 0, 0.8);
  const swept = smoothstep(oz, 0.35, 1.2) * temple;
  const mapped = ox * (0.268 + 0.038 * neck + 0.032 * temple);
  const y = (oy - 17.55) * 0.218 - 0.118 * neck - 0.037 * temple + 0.02 * swept;
  const z =
    (oz - 0.42) * 0.234 -
    0.021 -
    0.123 * neck +
    0.024 * swept +
    0.046 * neck * smoothstep(17.35 - oy, 0.06, 0.55);
  // Ease the inner wall out behind the ears while keeping the separated
  // ends free. V4 has fuller cheeks and shorter temples than Aether.
  const jaw = smoothstep(-y, 0.018, 0.226);
  const clearance = 0.351 - 0.129 * jaw;
  const boundary = Math.sqrt(Math.max(0, clearance ** 2 - ((z + 0.016 - 0.046 * jaw) * 1.12) ** 2));
  const side =
    smoothstep(Math.abs(mapped), 0.115, 0.2) *
    smoothstep(0.34 - y, 0, 0.12) *
    smoothstep(y + 0.25, 0, 0.075);
  const x = mapped + Math.sign(mapped) * side * Math.max(0, boundary - Math.abs(mapped)) * 0.92;
  return [x, y, z];
}

export async function buildPaintedSalon({
  cut,
  title,
  meshName,
  source,
  dimensions,
  edge = dimensions,
  fill,
  size,
  fit = fitExplorer,
  fitNormal,
  vertexFloor,
  protect,
}) {
  const src = await readFile("public/assets/characters/" + source);
  const bin = 28 + src.readUInt32LE(12);
  const gltf = JSON.parse(src.toString("utf8", 20, bin - 8));
  const view = (id) => {
    const v = gltf.bufferViews[id];
    return src.subarray(bin + (v.byteOffset || 0), bin + (v.byteOffset || 0) + v.byteLength);
  };
  function values(id) {
    const a = gltf.accessors[id],
      d = view(a.bufferView),
      Type = { 5126: Float32Array, 5123: Uint16Array, 5125: Uint32Array, 5121: Uint8Array }[
        a.componentType
      ];
    if (!Type || a.byteOffset || gltf.bufferViews[a.bufferView].byteStride)
      throw new Error("Unexpected " + title + " accessor");
    return new Type(d.buffer, d.byteOffset, d.byteLength / Type.BYTES_PER_ELEMENT);
  }
  const mesh = gltf.meshes.findIndex((m) => m.name === meshName);
  const surface = gltf.meshes[mesh].primitives[0];
  const { POSITION, NORMAL, TEXCOORD_0, JOINTS_0, WEIGHTS_0 } = surface.attributes;
  const p = values(POSITION),
    normals = values(NORMAL),
    uv = values(TEXCOORD_0),
    joint = values(JOINTS_0),
    weight = values(WEIGHTS_0);
  const joints = gltf.skins[gltf.nodes.find((n) => n.mesh === mesh).skin].joints.map(
    (i) => gltf.nodes[i].name,
  );
  const indices = Uint32Array.from(values(surface.indices));
  const base = gltf.materials[surface.material].pbrMetallicRoughness.baseColorTexture.index;
  const image = sharp(view(gltf.images[gltf.textures[base].source].bufferView));
  const { data: pixels, info } = await image
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  if (info.width !== dimensions || info.height !== dimensions)
    throw new Error("Unexpected " + title + " atlas dimensions");

  // Preserve the UV islands, with a little padding for filtering. Exclude
  // unrelated outfit pieces on the same source atlas.
  const origin = info.width - edge;
  const point = (i) => [uv[i * 2] * info.width - origin, uv[i * 2 + 1] * info.height - origin];
  const mask = Buffer.alloc(edge * edge);
  function rasterize(index) {
    for (let k = 0; k < index.length; k += 3) {
      const [ax, ay] = point(index[k]),
        [bx, by] = point(index[k + 1]),
        [cx, cy] = point(index[k + 2]);
      const det = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
      if (!det) continue;
      for (
        let y = Math.floor(Math.min(ay, by, cy));
        y <= Math.min(edge - 1, Math.max(ay, by, cy));
        y++
      ) {
        for (
          let x = Math.floor(Math.min(ax, bx, cx));
          x <= Math.min(edge - 1, Math.max(ax, bx, cx));
          x++
        ) {
          const u = ((x + 0.5 - ax) * (cy - ay) - (y + 0.5 - ay) * (cx - ax)) / det;
          const v = ((y + 0.5 - ay) * (bx - ax) - (x + 0.5 - ax) * (by - ay)) / det;
          if (u >= 0 && v >= 0 && u + v <= 1) mask[y * edge + x] = 255;
        }
      }
    }
  }
  await simplify.ready;
  // The source has two almost coincident border loops at UV seams by the
  // part. On coarser LODs they otherwise collapse in different directions,
  // exposing the scalp. Snap only paired boundary points, never the UVs.
  function seamPositions() {
    const remap = simplify.generatePositionRemap(p, 3);
    const edges = new Set(),
      count = remap.length;
    for (let i = 0; i < indices.length; i += 3) {
      for (let k = 0; k < 3; k++) {
        const a = remap[indices[i + k]],
          b = remap[indices[i + ((k + 1) % 3)]];
        const edge = Math.min(a, b) * count + Math.max(a, b);
        if (!edges.delete(edge)) edges.add(edge);
      }
    }
    const boundary = Array.from(
      new Set(Array.from(edges).flatMap((e) => [Math.floor(e / count), e % count])),
    );
    const source = Uint32Array.from(remap);
    for (const a of boundary)
      for (const b of boundary) {
        if (a >= b) continue;
        const dx = p[3 * a] - p[3 * b],
          dy = p[3 * a + 1] - p[3 * b + 1],
          dz = p[3 * a + 2] - p[3 * b + 2];
        if (Math.hypot(dx, dy, dz) < 0.005) source[b] = a;
      }
    return Uint32Array.from(remap, (i) => source[i]);
  }
  const seam = seamPositions();
  const welded = Float32Array.from(p, (_, i) => p[3 * seam[Math.floor(i / 3)] + (i % 3)]);
  const lock = protect
    ? Uint8Array.from({ length: p.length / 3 }, (_, i) =>
        protect(p[3 * i], p[3 * i + 1], p[3 * i + 2]) ? 1 : 0,
      )
    : null;
  const levels = [4480, 1480, 498].map((count) => {
    if (indices.length <= count * 3) return indices;
    const [index] = simplify.simplifyWithAttributes(
      indices,
      welded,
      3,
      uv,
      2,
      [0.07, 0.07],
      lock,
      count * 3,
      1,
      ["Permissive"],
    );
    if (index.length > count * 3) throw new Error(title + " exceeds triangle budget");
    return index;
  });
  rasterize(indices);
  rasterize(levels[0]);
  rasterize(levels[1]);
  const coverage = await sharp(mask, { raw: { width: edge, height: edge, channels: 1 } })
    .dilate(3)
    .greyscale()
    .raw()
    .toBuffer();
  const crop = Buffer.alloc(edge * edge * 3, fill);
  for (let i = 0; i < coverage.length; i++)
    if (coverage[i]) {
      const source = 3 * ((origin + Math.floor(i / edge)) * info.width + origin + (i % edge));
      pixels.copy(crop, i * 3, source, source + 3);
    }
  await sharp(crop, { raw: { width: edge, height: edge, channels: 3 } })
    .resize(size)
    .webp({ quality: 95 })
    .toFile("public/assets/characters/" + cut + "-hair-v1.webp");

  // Keep one vertex table across the three index sets. Positions are in V4
  // Head space. Translate the deeper Aether neck onto the shorter V4 skull.
  const ids = new Map();
  const chunks = levels.map((level) => {
    const bytes = Buffer.alloc(level.length * 2);
    level.forEach((i, k) => {
      if (!ids.has(i)) ids.set(i, ids.size);
      bytes.writeUInt16LE(ids.get(i), k * 2);
    });
    return bytes;
  });
  const vertices = Buffer.alloc(ids.size * 17);
  for (const [i, id] of ids) {
    const a = id * 17;
    const ox = welded[3 * i],
      oy = welded[3 * i + 1],
      oz = welded[3 * i + 2];
    const [x, y, z] = fit(ox, oy, oz);
    vertices.writeInt16LE(Math.round(x * 32767), a);
    vertices.writeInt16LE(Math.round(y * 32767), a + 2);
    vertices.writeInt16LE(Math.round(z * 32767), a + 4);
    const [u, v] = point(i);
    if (u < 0 || u > edge || v < 0 || v > edge) throw new Error("UV out of range " + [u, v]);
    vertices.writeUInt16LE(Math.round((u / edge) * 65535), a + 6);
    vertices.writeUInt16LE(Math.round((v / edge) * 65535), a + 8);
    const px =
      3 *
      ((origin + Math.min(Math.floor(v), edge - 1)) * info.width +
        origin +
        Math.min(Math.floor(u), edge - 1));
    pixels.copy(vertices, a + 10, px, px + 3);
    if (vertexFloor)
      for (let c = 0; c < 3; c++)
        vertices[a + 10 + c] = Math.max(vertexFloor[c], vertices[a + 10 + c]);
    let free = 0;
    for (let j = 4 * seam[i]; j < 4 * seam[i] + 4; j++)
      if (joints[joint[j]].startsWith(meshName)) free += weight[j];
    vertices[a + 13] = Math.round(255 * clamp(free, 0, 1));
    const normal = normals.subarray(3 * i, 3 * i + 3);
    const n = fitNormal ? fitNormal(ox, oy, oz, normal) : normal;
    for (let c = 0; c < 3; c++) vertices.writeInt8(Math.round(n[c] * 127), a + 14 + c);
  }
  const data = Buffer.concat([vertices, ...chunks]);
  const offsets = chunks.map((chunk, i) => [
    vertices.length + chunks.slice(0, i).reduce((sum, x) => sum + x.length, 0),
    chunk.length / 2,
  ]);
  console.log(
    title + " V4",
    ids.size,
    "vertices,",
    levels.map((l) => l.length / 3),
    "triangles,",
    data.length,
    "bytes",
  );
  await writeFile(
    "src/game/avatar/salon/" + cut + "-data.ts",
    "// Generated by scripts/build-" +
      cut +
      "-salon.mjs. Do not edit by hand.\n" +
      "export const levels = " +
      "[\n" +
      offsets.map(([offset, count]) => "  [" + offset + ", " + count + "],\n").join("") +
      "]" +
      " as const;\n" +
      'export const packed =\n  "' +
      data.toString("base64") +
      '";\n',
  );
}
