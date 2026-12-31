import * as T from "three";

/**
 * A render target that receives the same colours as the canvas. The sky, fog and mist shaders
 * finish in display colours, so a linear target would change them. Three applies its output
 * transform to XR targets, and RGBA8 stops a second sRGB encode.
 */
export function displayTarget(options: T.RenderTargetOptions) {
  const target = new T.WebGLRenderTarget(1, 1, options);
  (target as T.WebGLRenderTarget & { isXRRenderTarget: boolean }).isXRRenderTarget = true;
  target.texture.colorSpace = T.SRGBColorSpace;
  target.texture.internalFormat = "RGBA8";
  return target;
}
