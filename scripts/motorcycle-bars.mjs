// Run with node scripts/motorcycle-bars.mjs after re-exporting a motorcycle.
// Separate whole connected components offline. A cut through a triangle strip
// would open the fairing when the handlebars rotate. The GLBs stay unchanged.
import { readFile, writeFile } from "node:fs/promises";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { Box3, Texture, Vector3 } from "three";

const loader = new GLTFLoader()
  .setMeshoptDecoder(MeshoptDecoder)
  .register(() => ({ name: "SkipImages", loadTexture: async () => new Texture() }));

function steeringPart(model, material, { min, max }) {
  // Bounds in metres in the bike's frame, with +Z forward. The Vespa headlight
  // and the Trail instrument pad turn. The Ducati windscreen and mirrors stay fixed.
  switch (model) {
    case "motorcycle":
      return min.y > 1.05;
    case "scooter":
      return min.y > 1.15;
    case "viar":
      return min.y > 1.125 && min.z > 0.5 && max.z < 1;
    case "sport-bike":
      return min.y > 1.17 && min.z > 0.05 && max.z < 0.485;
    case "cung-eclipse":
      return (
        ["Black", "Steel", "Aluminium"].includes(material) &&
        min.y > 0.9 &&
        min.z >= 0.2995 &&
        max.z < 0.61 &&
        max.y < 1.13
      );
  }
}

function intervals(mesh, model) {
  const pos = mesh.geometry.attributes.position,
    index = mesh.geometry.index.array;
  const parent = Int32Array.from({ length: pos.count }, (_, i) => i);
  function root(i) {
    while (i !== parent[i]) i = parent[i] = parent[parent[i]];
    return i;
  }
  const points = [],
    shared = new Map();
  for (let i = 0; i < pos.count; i++) {
    const p = new Vector3().fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
    points.push(p);
    // UV and hard normal seams may have duplicate positions.
    const key = p.toArray().join(",");
    if (shared.has(key)) parent[i] = shared.get(key);
    else shared.set(key, i);
  }
  for (let i = 0; i < index.length; i += 3) {
    parent[root(index[i + 1])] = root(index[i]);
    parent[root(index[i + 2])] = root(index[i]);
  }
  const boxes = new Map(),
    moving = new Set();
  for (let i = 0; i < pos.count; i++) {
    const id = root(i);
    if (!boxes.has(id)) boxes.set(id, new Box3());
    boxes.get(id).expandByPoint(points[i]);
  }
  for (const [id, box] of boxes) if (steeringPart(model, mesh.material.name, box)) moving.add(id);
  const spans = [];
  for (let i = 0; i < index.length; i += 3) {
    if (!moving.has(root(index[i]))) continue;
    if (spans.at(-1) === i) spans[spans.length - 1] += 3;
    else spans.push(i, i + 3);
  }
  return spans;
}

const result = {};
for (const [model, file] of Object.entries({
  motorcycle: "vespa-lx",
  scooter: "scooter",
  "sport-bike": "trail-mx",
  "cung-eclipse": "ducati-v4r",
  viar: "viar",
})) {
  for (const suffix of file === model ? [""] : ["", "-lite"]) {
    const data = await readFile("public/assets/vehicles/motorcycles/" + file + suffix + ".glb");
    const { scene } = await loader.parseAsync(new Uint8Array(data).buffer, "");
    scene.updateMatrixWorld(true);
    const parts = (result[model + suffix] = {});
    for (const mesh of scene.children) {
      if (!mesh.isMesh) continue;
      const spans = intervals(mesh, model);
      if (spans.length) parts[mesh.name] = [mesh.geometry.index.count, ...spans];
    }
  }
}
await writeFile("src/game/assets/motorcycle-bar-indices.json", JSON.stringify(result) + "\n");
