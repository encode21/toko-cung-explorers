// node scripts/build-lensa-outfit.mjs /path/to/umamusume_etsuko_otonashi.glb
// Source and changes are documented in public/assets/wardrobe/lensa.txt.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { NodeIO } from "@gltf-transform/core";
import { KHRMaterialsUnlit } from "@gltf-transform/extensions";
import sharp from "sharp";

const file = readFileSync(process.argv[2]);
if (
  createHash("sha256").update(file).digest("hex") !==
  "f56048e2ca5c68f0fef54d4b8fa47151090ad407b06a2e64bb4e4bf13791cb11"
)
  throw new Error("Expected the original Lensa master before UV edits");
const doc = await new NodeIO().registerExtensions([KHRMaterialsUnlit]).readBinary(file);
// The first body is the shadow pass, overlaid on the exact same surface.
// Keep only the lit body. The head and hair are separate primitives.
const mesh = doc.getRoot().listMeshes()[1].listPrimitives()[0];
const ids = mesh.getIndices().getArray();
const pos = mesh.getAttribute("POSITION");
const uv = mesh.getAttribute("TEXCOORD_0");
const map = mesh.getMaterial().getBaseColorTexture().getImage();
const { data, info } = await sharp(map).removeAlpha().raw().toBuffer({ resolveWithObject: true });

// Weld the GLB's per-face vertices only within a UV island. Separate
// vertices are still needed at print seams and the inside of the cuffs.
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
if (islands.length !== 175) throw Error("Expected 175 UV islands on the Lensa master");

// Keep the lining, lapels, pen, two front buttons and both cuff buttons.
// Omit the auxiliary neck shadow cards (68 and 75) under the chain.
// Never include either hand, the old neck/head or the duplicate shadow pass.
function part(i) {
  if ((i >= 5 && i <= 8) || (i >= 68 && i <= 73) || i === 75 || i === 159) return;
  if ((i >= 13 && i <= 51) || (i >= 153 && i <= 158) || (i >= 167 && i <= 169)) return "bag";
  if (i >= 98 && i <= 119) return "neck";
  if (i >= 58 && i <= 65) return "bottom";
  if (i === 66 || i === 74 || (i >= 76 && i <= 97) || (i >= 160 && i <= 164) || i === 174)
    return "footwear";
  return "top";
}
const smooth = (x, a, b) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mix = (a, b, t) => a + (b - a) * t;
// The source and target share an X-aligned T pose. Ease the outer contour
// toward a tailored taper. Keep the lapels, placket and cuff detail in relief.
function tailor(x, y, z) {
  const w = Math.abs(x);
  if (w > 0.118 && y > 1.27) {
    const u = Math.max(0, (w - 0.12) / 0.408);
    const rise = y - 1.33;
    const limit = rise > 0 ? 0.046 - 0.011 * u : -0.051 + 0.015 * u;
    const blend = smooth(w, 0.12, 0.159) * (1 - smooth(w, 0.435, 0.477));
    y = mix(y, 1.33 + limit, 0.95 * blend * smooth(Math.abs(rise), 0.013, 0.024));
  }
  const edge = smooth(w, 0.074, 0.09) * (1 - smooth(y, 1.22, 1.27));
  const seam = 0.113 + 0.77 * (y - 1.178) ** 2;
  x = Math.sign(x) * mix(w, seam, 0.96 * edge);
  return [x, y, z];
}
const packed = {};
for (const slot of ["top", "bottom", "footwear", "neck", "bag"]) {
  const vertices = [],
    index = [],
    remap = new Map();
  for (const [i, group] of islands.entries()) {
    if (part(i) !== slot) continue;
    const skin = [66, 67, 74, 160, 161].includes(i);
    for (const id of group) {
      const key = vertex[id];
      if (!remap.has(key)) {
        const [x, y, z, u, v] = points[key];
        const bytes = Buffer.alloc(10);
        const coords = slot === "top" ? tailor(x, y, z) : [x, y, z];
        coords.forEach((n, k) => bytes.writeInt16LE(Math.round(n * 20000), 2 * k));
        if (slot === "top" || slot === "bottom") {
          // (0,0) is reserved for the wearer's exposed skin above the camisole.
          if (!skin) {
            bytes.writeUInt16LE(Math.round(u * 65535), 6);
            bytes.writeUInt16LE(Math.round(v * 65535), 8);
          }
        } else {
          // Shoes, leather strap, buckles and jewellery use solid colour islands.
          // Bake their colours so mixing in an Awan scarf never needs another map.
          const pixel = 3 * (Math.floor(v * info.height) * info.width + Math.floor(u * info.width));
          data.copy(bytes, 6, pixel, pixel + 3);
          bytes[9] = Number(skin);
        }
        remap.set(key, vertices.length);
        vertices.push(bytes);
      }
      index.push(remap.get(key));
    }
  }
  if (!index.length || index.length % 3 || vertices.length > 65535)
    throw Error("Invalid Lensa panel " + slot);
  const triangles = Buffer.alloc(index.length * 2);
  index.forEach((n, i) => triangles.writeUInt16LE(n, 2 * i));
  packed[slot] = {
    vertices: Buffer.concat(vertices).toString("base64"),
    indices: triangles.toString("base64"),
  };
  console.log(slot, vertices.length, index.length / 3);
}
writeFileSync("src/game/avatar/lensa-outfit.json", JSON.stringify(packed) + "\n");
await sharp(map).webp({ lossless: true }).toFile("public/assets/wardrobe/fabric/lensa.webp");
