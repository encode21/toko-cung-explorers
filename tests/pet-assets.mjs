import { readFile } from "node:fs/promises";
import { mock } from "node:test";
import { Texture } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

// Parse the shipped geometry, bones and clips. Node has no image decoder.
export async function readPet(url) {
  const bytes = await readFile(new URL("../public" + url, import.meta.url));
  return new GLTFLoader()
    .register(() => ({ name: "node-texture", loadTexture: async () => new Texture() }))
    .parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), "");
}

export const petLoader = mock.method(GLTFLoader.prototype, "loadAsync", readPet);
