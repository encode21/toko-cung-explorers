// node scripts/build-senja-outfit.mjs /path/to/umamusume_buena_vista_casual.glb
// Source and changes are documented in public/assets/wardrobe/senja.txt.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { NodeIO } from "@gltf-transform/core";
import sharp from "sharp";

const file = readFileSync(process.argv[2]);
if (
  createHash("sha256").update(file).digest("hex") !==
  "cb4806484f91aa2cd7c7cd422619b11c2611fcd58bfbe6abcbde991db2a63be6"
)
  throw new Error("Expected the original Senja master before UV edits");
const doc = await new NodeIO().readBinary(file);
// The first body is the shadow pass, overlaid on the exact same surface.
// Keep only the lit body. The head, hair and tail are separate primitives.
const mesh = doc.getRoot().listMeshes()[1].listPrimitives()[0];
const ids = mesh.getIndices().getArray();
const pos = mesh.getAttribute("POSITION");
const uv = mesh.getAttribute("TEXCOORD_0");
const map = mesh.getMaterial().getBaseColorTexture().getImage();
const { data, info } = await sharp(map).removeAlpha().raw().toBuffer({ resolveWithObject: true });

// This master is unrolled per face. Rejoin matching positions within a UV
// island, without ever welding the yellow stockings onto the boot shafts.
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
if (islands.length !== 293) throw Error("Unexpected number of UV islands");

// The island IDs are stable for the pinned master. Keep both the insets
// behind the pleats and the stitched trim, with the same UVs as the GLB.
function part(i) {
  if ([81, 93].includes(i)) return; // yellow socks
  if ((i >= 23 && i <= 103) || i === 195 || (i >= 221 && i <= 258) || i >= 261) return "footwear";
  if ((i >= 1 && i <= 20) || (i >= 173 && i <= 193) || i === 196) return "bottom";
  if (
    i === 122 ||
    (i >= 126 && i <= 137) ||
    (i >= 153 && i <= 157) ||
    (i >= 162 && i <= 166) ||
    i === 211 ||
    i === 216
  )
    return; // old body, hands, neck and shorts
  if (i === 139 || i === 140) return "neckline";
  return "top";
}
const packed = {};
for (const slot of ["top", "bottom", "footwear"]) {
  const verts = [],
    index = [],
    remap = new Map();
  for (const [i, group] of islands.entries()) {
    const kind = part(i);
    if (kind !== slot && !(kind === "neckline" && slot === "top")) continue;
    for (const id of group) {
      const key = vertex[id];
      if (!remap.has(key)) {
        const [x, y, z, u, v] = points[key];
        const bytes = Buffer.alloc(10);
        [x, y, z].forEach((n, k) => bytes.writeInt16LE(Math.round(n * 20000), k * 2));
        // The boots' ties, eyelets and panels are solid colour islands.
        // Baking them here avoids a third sampler when mixing three styles.
        if (slot === "footwear") {
          const px = 3 * (Math.floor(v * info.height) * info.width + Math.floor(u * info.width));
          data.copy(bytes, 6, px, px + 3);
        } else if (kind !== "neckline") {
          bytes.writeUInt16LE(Math.round(u * 65535), 6);
          bytes.writeUInt16LE(Math.round(v * 65535), 8);
        }
        remap.set(key, verts.length);
        verts.push(bytes);
      }
      index.push(remap.get(key));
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
writeFileSync("src/game/avatar/senja-outfit.json", JSON.stringify(packed) + "\n");
await sharp(map)
  .resize(1024)
  .webp({ lossless: true })
  .toFile("public/assets/wardrobe/fabric/senja.webp");
