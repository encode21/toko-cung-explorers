import { useGLTF } from "@react-three/drei";
import { useEffect, useMemo } from "react";
import * as T from "three";

/** Unpack the quantized GLB once so every copy shares one draw call. */
export function useAsset(name: string) {
  const { scene } = useGLTF(`/assets/bromo/${name}.glb`);
  const geometry = useMemo(() => {
    scene.updateMatrixWorld(true);
    const mesh = scene.getObjectByProperty("isMesh", true) as T.Mesh;
    const copy = new T.BufferGeometry();
    for (const key of ["position", "normal", "color"]) {
      const source = mesh.geometry.getAttribute(key);
      const values = new Float32Array(source.count * 3);
      for (let i = 0; i < source.count; i++)
        values.set([source.getX(i), source.getY(i), source.getZ(i)], i * 3);
      copy.setAttribute(key, new T.BufferAttribute(values, 3));
    }
    copy.setIndex(mesh.geometry.index);
    return copy.applyMatrix4(mesh.matrixWorld);
  }, [scene]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return geometry;
}

const PAINT = new T.Color("#df5526");
/** The jeep parts share one paint colour. Mask it for instancing, or apply `paint` right away. */
export function usePaintable(name: string, paint?: string) {
  const source = useAsset(name);
  const geometry = useMemo(() => {
    const copy = source.clone(),
      color = copy.getAttribute("color"),
      tint = new T.Color(paint ?? "#fff");
    const mask = new Float32Array(color.count);
    for (let i = 0; i < color.count; i++) {
      const r = color.getX(i);
      if (
        r < 0.2 ||
        Math.abs(color.getY(i) / r - PAINT.g / PAINT.r) > 0.02 ||
        Math.abs(color.getZ(i) / r - PAINT.b / PAINT.r) > 0.02
      )
        continue;
      mask[i] = 1;
      const shade = r / PAINT.r;
      color.setXYZ(i, shade * tint.r, shade * tint.g, shade * tint.b);
    }
    return copy.setAttribute("paintMask", new T.BufferAttribute(mask, 1));
  }, [source, paint]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return geometry;
}
