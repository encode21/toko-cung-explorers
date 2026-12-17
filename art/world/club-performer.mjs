// node art/world/club-performer.mjs /path/to/girl_sexy.glb
// Source by tr.onurdk1, CC BY 4.0. See public/assets/characters/club-performer.txt.
import sharp from "sharp";
import { NodeIO } from "@gltf-transform/core";
import {
  ALL_EXTENSIONS,
  EXTMeshoptCompression,
  KHRMeshQuantization,
} from "@gltf-transform/extensions";
import {
  joinPrimitives,
  prune,
  weld,
  reorder,
  transformPrimitive,
} from "@gltf-transform/functions";
import { MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";
import { Matrix4 } from "three";
await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.encoder": MeshoptEncoder });
const doc = await io.read(process.argv[2]),
  root = doc.getRoot(),
  scene = root.listScenes()[0];
// The source splits a single textured surface into 14 parts with four identical UV sets.
const prims = root.listMeshes().flatMap((m) => m.listPrimitives());
for (const p of prims)
  for (const channel of ["TEXCOORD_1", "TEXCOORD_2", "TEXCOORD_3"]) p.setAttribute(channel, null);
const p = joinPrimitives(prims);
for (const child of scene.listChildren()) scene.removeChild(child);
scene.addChild(doc.createNode("Guest").setMesh(doc.createMesh("Guest").addPrimitive(p)));
// Seated in metres, +Z forward. Feet at zero and hip contact at 0.46 m.
transformPrimitive(
  p,
  new Matrix4()
    .makeRotationX(Math.PI / 2)
    .scale({ x: 1.2, y: 1.2, z: 1.2 })
    .setPosition(-0.006, 0, 0.134).elements,
);
await doc.transform(prune({ keepAttributes: true }), weld());
const uv = p.getAttribute("TEXCOORD_0"),
  pos = p.getAttribute("POSITION"),
  idx = p.getIndices();
// Keep UV seams intact around facial features, lace and fine hair strands.
const [simp] = MeshoptSimplifier.simplifyWithAttributes(
  idx.getArray(),
  pos.getArray(),
  3,
  uv.getArray(),
  2,
  [0.045, 0.045],
  null,
  3 * 19800,
  0.1,
  ["Prune", "Regularize"],
);

const [to, count] = MeshoptSimplifier.compactMesh(simp);

for (const a of p.listAttributes()) {
  const size = a.getElementSize(),
    src = a.getArray(),
    out = new Float32Array(count * size);
  for (let i = 0; i < to.length; i++)
    if (to[i] < count) for (let j = 0; j < size; j++) out[size * to[i] + j] = src[size * i + j];
  a.setArray(out);
}
const tex = root.listTextures()[0];
const {
  data,
  info: { width, height },
} = await sharp(tex.getImage()).removeAlpha().raw().toBuffer({ resolveWithObject: true });
// Keep the original embedded PNG byte-for-byte. Only the hair is tagged for
// tinting, with the face excluded so all original clothing and skin stay neutral.
const outStyles = new Uint8Array(3 * count);
for (let i = 0; i < count; i++) {
  const [x, y, z] = pos.getElement(i, []),
    [u, v] = uv.getElement(i, []);
  const offset = (Math.floor(v * height) * width + Math.floor(u * width)) * 3;
  const [r, g, b] = data.subarray(offset, offset + 3);
  const a = Math.abs(x);
  const hairColor = r > b + 7 && g > b + 1 && r < 153;
  const hair =
    y > 1.044
      ? z < 0.073 || y > 1.222 || x < -0.051 || x > 0.064 || (hairColor && x < -0.037)
      : (y > 0.755 && z < -0.066) ||
        (y > 0.85 && z < 0.001 && a < 0.127) ||
        (y > 0.97 && z < 0.021) ||
        (y > 0.776 &&
          hairColor &&
          (z < -0.013 ||
            (x < -0.015 && z > 0.148 && z < 0.211 && y > 0.939) ||
            (x < -0.1 && y > 0.89 && z > 0.159 && z < 0.207) ||
            (a > 0.123 && y > 0.978) ||
            (a > 0.087 && z < 0.094 && y > 0.983)));
  const face =
    z > 0.09 && y > 1.041 && y < 1.224 && a < 0.079 && (r > 159 || (a < 0.053 && y < 1.196));
  if (hair && !face && !(z > 0.213 && y < 0.99) && (y > 1.041 || r < 134 || z < -0.064))
    outStyles[3 * i + 1] = 255;
}
if (count > 65534 || simp.length / 3 > 22000) throw new Error("Unexpected club guest geometry");
idx.setArray(new Uint16Array(simp));
for (const [name, array] of [
  ["_STYLE", outStyles],
  ["COLOR_0", new Uint8Array(3 * count).fill(255)],
]) {
  p.setAttribute(
    name,
    doc
      .createAccessor()
      .setBuffer(pos.getBuffer())
      .setType("VEC3")
      .setNormalized(true)
      .setArray(array),
  );
}
await doc.transform(reorder({ encoder: MeshoptEncoder, target: "size" }));
// The meshopt normal filter stores normals in normalized signed bytes.
doc.createExtension(KHRMeshQuantization).setRequired(true);
doc
  .createExtension(EXTMeshoptCompression)
  .setRequired(true)
  .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
await io.write("public/assets/characters/club-performer.glb", doc);
