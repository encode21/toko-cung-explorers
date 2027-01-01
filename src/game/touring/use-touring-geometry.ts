import { useGLTF } from "@react-three/drei";
import * as T from "three";
import { REGIONAL_MODEL_URL } from "./regions";

const geometries = new WeakMap<T.Mesh, T.BufferGeometry>();

// Decode the GLB once in local metres. The existing branches use float attributes,
// and all sections share the same geometry before instancing.
export function useTouringGeometry(name: "Batang" | "Palem" | "Pinus" | "Rumput" | "Kerikil") {
  const { nodes } = useGLTF(REGIONAL_MODEL_URL);
  const mesh = nodes["GEO-" + name] as T.Mesh;
  const cached = geometries.get(mesh);
  if (cached) return cached;
  const geometry = new T.BufferGeometry();
  for (const key of ["position", "normal"]) {
    const source = mesh.geometry.getAttribute(key);
    const values = new T.Float32BufferAttribute(source.count * 3, 3);
    for (let i = 0; i < source.count; i++)
      values.setXYZ(i, source.getX(i), source.getY(i), source.getZ(i));
    geometry.setAttribute(key, values);
  }
  if (name === "Rumput" || name === "Kerikil")
    geometry.setAttribute("color", mesh.geometry.getAttribute("color"));
  geometry.setIndex(mesh.geometry.index);
  geometry.applyMatrix4(mesh.matrix);
  if (name === "Batang")
    geometry.setAttribute(
      "uv",
      new T.Float32BufferAttribute(geometry.getAttribute("position").count * 2, 2),
    );
  geometries.set(mesh, geometry);
  return geometry;
}
