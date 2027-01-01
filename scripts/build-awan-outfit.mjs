// node scripts/build-awan-outfit.mjs /path/to/umamusume_biwa_hayahide_casual.glb
// Source and changes are documented in public/assets/wardrobe/awan.txt.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { NodeIO } from "@gltf-transform/core";
import { KHRMaterialsUnlit } from "@gltf-transform/extensions";
import sharp from "sharp";

const file = readFileSync(process.argv[2]);
if (
  createHash("sha256").update(file).digest("hex") !==
  "d4eb4a40d41758dcf7a95ffaa7ed34003f79a127231a53ec9922f3a428df40df"
)
  throw new Error("Expected the original Awan master before UV edits");
const doc = await new NodeIO().registerExtensions([KHRMaterialsUnlit]).readBinary(file);
// The first body is the shadow pass, overlaid on the exact same surface.
// Keep only the lit body. The head, hair and tail are separate primitives.
const mesh = doc.getRoot().listMeshes()[1].listPrimitives()[0];
const ids = mesh.getIndices().getArray();
const pos = mesh.getAttribute("POSITION");
const uv = mesh.getAttribute("TEXCOORD_0");
const map = mesh.getMaterial().getBaseColorTexture().getImage();
const { data, info } = await sharp(map).removeAlpha().raw().toBuffer({ resolveWithObject: true });

// Weld the GLB's per-face vertices only within a UV island. Separate
// vertices are still needed at print seams and the open toe of the sandal.
const unique = new Map();
const points = Array.from({ length: pos.getCount() }, (_, i) => [
  ...pos.getElement(i, []),
  ...uv.getElement(i, []),
]);
const parent = points.map((v, i) => {
  const key = v.map((n) => Math.round(n * 1e5)).join(",");
  if (!unique.has(key)) unique.set(key, i);
  return unique.get(key);
});
const vertex = parent.slice();
function find(i) {
  return parent[i] === i ? i : (parent[i] = find(parent[i]));
}
for (let j = 0; j < ids.length; j += 3) {
  for (const k of [1, 2]) parent[find(ids[j + k])] = find(ids[j]);
}
const groups = new Map();
for (const i of ids) {
  const root = find(i);
  if (!groups.has(root)) groups.set(root, []);
  groups.get(root).push(i);
}
const islands = Array.from(groups.values()).sort((a, b) => Math.min(...a) - Math.min(...b));
if (islands.length !== 135) throw Error("Unexpected number of UV islands");

// Source-locked UV islands, sorted by their first vertex in the master.
// Keep the ribbed collar on the knit. Both faces of the chain belong
// to the bag, and the knot and lined tails travel with the scarf.
function part(i) {
  if ([4, 7, 9, 22, 88, 94, 108, 114].includes(i)) return "foot";
  if ((i >= 3 && i <= 8) || (i >= 82 && i <= 119) || [123, 124, 129, 130, 133, 134].includes(i))
    return "footwear";
  if (
    i <= 2 ||
    i === 23 ||
    i === 24 ||
    (i >= 31 && i <= 33) ||
    (i >= 50 && i <= 60) ||
    (i >= 76 && i <= 81) ||
    [125, 127, 128, 131, 132].includes(i)
  )
    return "bottom";
  if (i >= 25 && i <= 30) return "top";
  if (i >= 34 && i <= 49) return "bag";
  if ([61, 63, 64, 75, 121, 122, 126].includes(i)) return "neck";
  // Exclude hands, forearms, legs, original shorts and neck.
}
const packed = {};
for (const slot of ["top", "bottom", "footwear", "neck", "bag"]) {
  const verts = [],
    index = [],
    remap = new Map();
  function encode(key, skin, tuck = false) {
    const [x, y, z, u, v] = points[key];
    const bytes = Buffer.alloc(10);
    const xyz = tuck ? [x * 0.85, 1.052, (z + 0.026) * 0.86 - 0.026] : [x, y, z];
    xyz.forEach((n, k) => bytes.writeInt16LE(Math.round(n * 20000), k * 2));
    if (slot === "footwear") {
      // Preserve the buckle, heel and leather palette without a third sampler.
      // The exposed foot uses the player's complexion on both rigs.
      const pixel = 3 * (Math.floor(v * info.height) * info.width + Math.floor(u * info.width));
      data.copy(bytes, 6, pixel, pixel + 3);
      bytes.writeUInt8(skin ? 1 : 0, 9);
    } else {
      bytes.writeUInt16LE(Math.round(u * 65535), 6);
      bytes.writeUInt16LE(Math.round(v * 65535), 8);
    }
    const id = verts.length;
    verts.push(bytes);
    return id;
  }
  for (const [i, group] of islands.entries()) {
    const kind = part(i);
    if (kind !== slot && !(kind === "foot" && slot === "footwear")) continue;
    for (const id of group) {
      const key = vertex[id];
      if (!remap.has(key)) remap.set(key, encode(key, kind === "foot"));
      index.push(remap.get(key));
    }
  }
  if (slot === "top") {
    // The master ends exactly at its own skirt. Extend just that final
    // edge inside the waistband of lower-cut jeans and other separates.
    const lower = new Map();
    const under = (key) => {
      if (!lower.has(key)) lower.set(key, encode(key, false, true));
      return lower.get(key);
    };
    const panel = islands[25];
    for (let i = 0; i < panel.length; i += 3) {
      for (let k = 0; k < 3; k++) {
        const a = vertex[panel[i + k]],
          b = vertex[panel[i + ((k + 1) % 3)]];
        if (points[a][1] > 1.108 || points[b][1] > 1.108) continue;
        index.push(remap.get(b), remap.get(a), under(a), remap.get(b), under(a), under(b));
      }
    }
  }
  const triangles = Buffer.alloc(2 * index.length);
  index.forEach((v, i) => triangles.writeUInt16LE(v, i * 2));
  packed[slot] = {
    vertices: Buffer.concat(verts).toString("base64"),
    indices: triangles.toString("base64"),
  };
  console.log(slot, verts.length, index.length / 3);
}
writeFileSync("src/game/avatar/awan-outfit.json", JSON.stringify(packed) + "\n");
await sharp(map)
  .resize(1024)
  .webp({ lossless: true })
  .toFile("public/assets/wardrobe/fabric/awan.webp");
