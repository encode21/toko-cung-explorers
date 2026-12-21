import type { MeshStandardMaterial } from "three";

/** Apply only to a ride's own paint. Preserve the base colour, normals and baked shading. */
export function mattePaint(material: MeshStandardMaterial) {
  material.roughness = 0.78;
  // The Air ev bakes polished areas into the roughness channel of its AO texture.
  material.roughnessMap = null;
  material.metalness = Math.min(0.08, material.metalness);
  material.envMapIntensity = 0.42;
  if ("clearcoat" in material) material.clearcoat = 0;
  return material;
}
