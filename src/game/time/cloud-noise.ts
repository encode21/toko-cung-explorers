import * as THREE from "three";

// One repeatable noise tile shared by all cloud layers. Project onto a high
// horizontal plane so the clouds recede towards the horizon as the camera turns.
export function cloudNoise() {
  const pixels = new Uint8Array(256 * 256);
  let seed = 431;
  for (let i = 0; i < pixels.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    pixels[i] = seed >>> 24;
  }
  const map = new THREE.DataTexture(pixels, 256, 256, THREE.RedFormat);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}
