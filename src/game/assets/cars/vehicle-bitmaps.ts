import { ImageBitmapLoader, Texture } from "three";
import type { GLTFParser } from "three-stdlib";

// A single GLB can contain 50+ images. Decode embedded bytes directly instead of
// opening and fetching a blob URL per image on the frame a convoy connects.
export function vehicleBitmaps(parser: GLTFParser) {
  return {
    name: "VehicleBitmaps",
    beforeRoot() {
      // Drei shares its GLTFLoader with the rest of the world.
      if (!parser.options.path.includes("/assets/vehicles/")) return null;
      const original = parser.loadImageSource.bind(parser);
      const images = new Map<number, Promise<Texture>>();
      parser.loadImageSource = (index, loader) => {
        const image = parser.json.images[index];
        if (!(loader instanceof ImageBitmapLoader) || image.bufferView === undefined)
          return original(index, loader);
        const cached = images.get(index);
        if (cached) return cached.then((texture) => texture.clone());
        const decoded = parser
          .getDependency("bufferView", image.bufferView)
          .then(async (bytes: ArrayBuffer) => {
            const blob = new Blob([bytes], { type: image.mimeType });
            const bitmap = await createImageBitmap(blob, {
              ...loader.options,
              colorSpaceConversion: "none",
            });
            const texture = new Texture(bitmap);
            texture.userData = { ...image.extras, mimeType: image.mimeType };
            texture.needsUpdate = true;
            return texture;
          })
          .catch(() => original(index, loader));
        images.set(index, decoded);
        return decoded;
      };
      return null;
    },
  };
}
