// node art/world/night-dance-club.mjs /path/to/night_dance_club_lowpoly.glb
// Original by 00amza. See public/assets/world/night-dance-club.txt.
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { joinPrimitives, meshopt, prune, transformPrimitive } from "@gltf-transform/functions";
import { MeshoptEncoder } from "meshoptimizer";
import { Matrix4 } from "three";

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(process.argv[2]);
const root = doc.getRoot();
const scene = root.listScenes()[0];
const batches = new Map();
// Keep the old game coordinates. The sunken dance floor is Y=0, DJ faces +Z.
const align = new Matrix4().makeRotationY(-Math.PI / 2).setPosition(-1.67, 1.69, 2.13);
for (const node of root.listNodes()) {
  if (!node.getMesh()) continue;
  const name = node.getParentNode().getName();
  const prim = node.getMesh().listPrimitives()[0];
  const mat = prim.getMaterial();
  const id = mat.getName();
  transformPrimitive(
    prim,
    new Matrix4().multiplyMatrices(align, new Matrix4().fromArray(node.getWorldMatrix())).elements,
  );
  prim.setAttribute("TEXCOORD_1", null);
  const pos = prim.getAttribute("POSITION");
  const max = pos.getMax([]);
  const [x, y, z] = pos.getMin([]).map((v, i) => (v + max[i]) / 2);
  // Free the dance floor and the approach to the real, animated exit.
  if (y < 1 && Math.abs(x) < 6.5 && (name.startsWith("Table") || name.startsWith("SingleSofa")))
    continue;
  // Low cocktail tables leave a sightline to both hands and drinks from the seated camera.
  if (Math.abs(Math.abs(x) - 8.83) < 0.32) {
    if (name.startsWith("Table") && y < 1) {
      transformPrimitive(
        prim,
        new Matrix4()
          .makeScale(0.78, 0.65, 0.78)
          .setPosition(x * 0.22 - Math.sign(x) * 0.15, 0, z * 0.22).elements,
      );
    } else if (id === "DJSet" && y > 0.88 && y < 1.2) {
      transformPrimitive(
        prim,
        new Matrix4().makeTranslation(-Math.sign(x) * 0.15, -0.31, 0).elements,
      );
    }
  }
  if (id === "TVScreen" || id === "DiscoAura") continue;
  if (name === "BaseRoom") {
    const index = prim.getIndices();
    const indices = index.getArray();
    const keep = [];
    for (let i = 0; i < indices.length; i += 3) {
      const face = indices.slice(i, i + 3);
      const points = Array.from(face, (j) => pos.getElement(j, []));
      // Remove the original pole and TV casing. The live music player replaces the TV.
      if (points.every(([x, , z]) => Math.abs(x) < 0.3 && Math.abs(z) < 0.3)) continue;
      // The in-game LED panels flank the stage in place of the stock club logos.
      if (
        id === "neon" &&
        points.every(([x, , z]) => Math.abs(x) < 10.5 && Math.abs(z + 11.12) < 0.04)
      )
        continue;
      if (
        id === "DJSet_Baked" &&
        points.every(([x, y, z]) => Math.abs(x) < 2.4 && y > 4.5 && z > -8.52 && z < -8.28)
      )
        continue;
      keep.push(...face);
    }
    index.setArray(new Uint16Array(keep));
    // Retract the rounded runway, keeping its original marble trim and neon edge.
    for (let i = 0; i < pos.getCount(); i++) {
      const [x, y, z] = pos.getElement(i, []);
      if (Math.abs(x) < 2.73 && y < 0.94 && z > 1.4 && z < 2.9) pos.setElement(i, [x, y, z - 6.05]);
    }
  }
  if (id === "Disco") {
    // Clearance above the video sightline, including from the balcony.
    transformPrimitive(prim, new Matrix4().makeTranslation(0, 2.05, 0).elements);
  }
  if (!batches.has(id)) batches.set(id, []);
  batches.get(id).push(prim);
}
for (const child of scene.listChildren()) scene.removeChild(child);
for (const [id, prims] of batches) {
  const prim = joinPrimitives(prims);
  const mat = prim.getMaterial();
  if (id === "Array") mat.setBaseColorFactor([0.056, 0.042, 0.108, 1]).setRoughnessFactor(0.9);
  if (id === "neon") mat.setEmissiveTexture(mat.getBaseColorTexture()).setEmissiveFactor([1, 1, 1]);
  if (id === "Glass") mat.setBaseColorFactor([0.07, 0.23, 0.5, 0.24]).setAlphaMode("BLEND");
  if (id === "Disco")
    mat.setMetallicFactor(0.47).setRoughnessFactor(0.24).setEmissiveFactor([0.12, 0.09, 0.17]);
  if (id === "SpotLight")
    mat.setBaseColorFactor([0.14, 0.32, 0.82, 0.2]).setEmissiveFactor([0.04, 0.72, 1]);
  scene.addChild(doc.createNode(id).setMesh(doc.createMesh(id).addPrimitive(prim)));
}
await doc.transform(prune());
await MeshoptEncoder.ready;
io.registerDependencies({ "meshopt.encoder": MeshoptEncoder });
await doc.transform(meshopt({ encoder: MeshoptEncoder, level: "high", quantizePosition: 16 }));
await io.write("public/assets/world/night-dance-club.glb", doc);
