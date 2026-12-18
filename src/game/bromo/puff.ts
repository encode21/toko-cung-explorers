import * as T from "three";

/** Soft round sprite shared by crater smoke, mist and dust. */
export const puff = (() => {
  const size = 64;
  const data = new Uint8Array(size * size * 4).fill(255);
  for (let i = 0; i < size * size; i++) {
    const r = Math.hypot((i % size) - 31.5, Math.floor(i / size) - 31.5) / 31.5;
    data[i * 4 + 3] = 255 * Math.max(0, 1 - r) ** 1.6;
  }
  const texture = new T.DataTexture(data, size, size);
  texture.magFilter = T.LinearFilter;
  texture.needsUpdate = true;
  return texture;
})();
