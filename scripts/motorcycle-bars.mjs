// Run with node scripts/motorcycle-bars.mjs after re-exporting a motorcycle.
// Separate whole connected components offline. A cut through a triangle strip
// would open the fairing when the fork turns. The GLBs stay unchanged.
import { readFile, writeFile } from "node:fs/promises";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { Box3, Texture, Vector3 } from "three";

const loader = new GLTFLoader()
  .setMeshoptDecoder(MeshoptDecoder)
  .register(() => ({ name: "SkipImages", loadTexture: async () => new Texture() }));

function steeringPart(model, material, { min, max }) {
  // Bounds of complete parts in the unsteered GLB, in metres (+Z forward).
  // Classify before export so both LODs can reuse their own source vertices.
  const width = Math.max(Math.abs(min.x), Math.abs(max.x));
  switch (model) {
    case "motorcycle":
      // Vespa lamp pod, mirrors, fork, painted mudguard and its chrome crest.
      return min.y > 1.02 || (width < 0.12 && min.y > 0.23 && max.y < 0.65 && min.z > 0.38);
    case "scooter":
    case "viar": {
      const cargo = model === "viar";
      const bars = cargo ? min.y > 1.125 && min.z > 0.5 && max.z < 1 : min.y > 1.15;
      // Separate the two fork legs, axle caps, brake hardware and mudguard
      // from the fixed apron, footboard and body-mounted lights.
      const fork =
        width < 0.165 &&
        min.y > 0.24 &&
        min.y < 0.55 &&
        max.y < 1.05 &&
        min.z > (cargo ? 0.8 : 0.53);
      const stem = material === "Alloy" && width < 0.05 && min.y > 0.82 && max.y > 1.2;
      return bars || fork || stem;
    }
    case "sport-bike":
      // The number plate, trail lamp, tall fender, brake hose and fork
      // decals are mounted on the clamps. Exclude the tank and radiator.
      return (
        (min.y > 1.17 && min.z > 0.05 && max.z < 0.485) ||
        (min.z > 0.27 && min.y > 0.26 && max.z > 0.5) ||
        (min.z > 0.24 && min.y > 0.96) ||
        (material === "Trim" && min.y > 1.14 && min.z > 0.12 && max.z < 0.3)
      );
    case "cung-eclipse": {
      // Clip-ons and top yoke, fork tubes and lower yoke, brake calipers,
      // painted fender and small fasteners. The windscreen and winglets
      // attach to the frame. The floating brake discs live in FrontWheel.
      const bars =
        ["Black", "Steel", "Aluminium", "Carbon"].includes(material) &&
        min.y > 0.9 &&
        min.z >= 0.2995 &&
        min.z < 0.61 &&
        max.z < 0.623 &&
        max.y < 1.13;
      const fork = material === "Magnesium" && min.z > 0.46 && width < 0.17;
      const lower = min.y > 0.28 && max.y < 0.76 && min.z > 0.59 && width < 0.165;
      const hose =
        width < 0.16 &&
        min.z > 0.46 &&
        max.z < 0.65 &&
        ((material === "Black" && min.y > 0.74 && max.y < 0.96) ||
          (material === "Carbon" && min.y > 0.49 && max.y < 0.96));
      return bars || fork || lower || hose;
    }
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
