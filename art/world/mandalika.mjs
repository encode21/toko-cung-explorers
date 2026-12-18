// node art/world/mandalika.mjs /path/to/shanghai_international_circuit_2018_layout.glb
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { meshopt, prune, textureCompress, weld } from "@gltf-transform/functions";
import { MeshoptEncoder } from "meshoptimizer";
import sharp from "sharp";

const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.encoder": MeshoptEncoder });
const doc = await io.read(process.argv[2]);
const root = doc.getRoot();
const output = "public/assets/mandalika";
const meshes = root.listMeshes();
const scene = root.listScenes()[0];
for (const child of scene.listChildren()) scene.removeChild(child);

// Sketchfab uses -Z up. Align the pit lane with +X, remove the second stand and all ads.
const c = Math.cos(0.228),
  s = Math.sin(0.228);
for (const id of [69, 115, 116, 120, 66, 126, 131, 132]) {
  const mesh = meshes[id];
  const p = mesh.listPrimitives()[0];
  const stand = [66, 126, 131, 132].includes(id);
  for (const attr of ["POSITION", "NORMAL"]) {
    const a = p.getAttribute(attr);
    const v = [];
    for (let i = 0; i < a.getCount(); i++) {
      const [x, z, down] = a.getElement(i, v);
      const along = x * c - z * s,
        across = x * s + z * c;
      a.setElement(
        i,
        attr === "NORMAL" ? [along, -down, across] : [along + 150, 3.21 - down, across - 348],
      );
    }
  }
  if (id === 131 || id === 132) {
    const index = p.getIndices(),
      pos = p.getAttribute("POSITION");
    const triangles = index.getArray();
    index.setArray(triangles.filter((_, i) => pos.getElement(triangles[i - (i % 3)], [])[0] < 250));
  }
  p.getMaterial().setRoughnessFactor(0.78);
  scene.addChild(doc.createNode(stand ? "Tribune" : "Paddock").setMesh(mesh));
}
for (const [name, index] of Object.entries({ asphalt: 76, gravel: 89 })) {
  await sharp(root.listTextures()[index].getImage())
    .resize(512, 512)
    .webp({ quality: 88 })
    .toFile(`${output}/${name}.webp`);
}
await MeshoptEncoder.ready;
await doc.transform(
  prune(),
  weld(),
  textureCompress({ encoder: sharp, targetFormat: "webp", quality: 90 }),
  meshopt({ encoder: MeshoptEncoder, level: "high", quantizePosition: 16 }),
);
await io.write(`${output}/paddock.glb`, doc);
