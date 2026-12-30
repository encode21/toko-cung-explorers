import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { readFile } from "node:fs/promises";
import { mock } from "node:test";
import { Box3, Texture, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

// Parse the shipped geometry, bones and clips. Node has no image decoder.
export async function readPet(url) {
  const bytes = await readFile(new URL("../public" + url, import.meta.url));
  return new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .register(() => ({ name: "node-texture", loadTexture: async () => new Texture() }))
    .parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), "");
}

export const petLoader = mock.method(GLTFLoader.prototype, "loadAsync", readPet);

// Select the vertices controlled by a joint family once per mesh/LOD, then
// sample those vertices after skinning. GLB joints have no geometry children.
export function weightedBounds(rig, match) {
  const box = new Box3(),
    vertex = new Vector3();
  const parts = rig.root.getObjectsByProperty("isSkinnedMesh", true).map((part) => {
    const { skinIndex, skinWeight } = part.geometry.attributes;
    const indices = [];
    for (let i = 0; i < skinIndex.count; i++) {
      let weight = 0;
      for (let j = 0; j < 4; j++)
        if (match(part.skeleton.bones[skinIndex.getComponent(i, j)].name)) {
          weight += skinWeight.getComponent(i, j);
        }
      if (weight > 0.5) indices.push(i);
    }
    return { part, indices };
  });
  return () => {
    box.makeEmpty();
    for (const { part, indices } of parts)
      for (const i of indices)
        box.expandByPoint(part.getVertexPosition(i, vertex).applyMatrix4(part.matrixWorld));
    if (box.isEmpty()) throw new Error("No skin vertices matched the requested joints");
    return box;
  };
}

export function dragonWing(rig, side) {
  rig.root.updateMatrixWorld(true);
  return weightedBounds(rig, (name) => name.startsWith("Wing") && name.endsWith(side))();
}
