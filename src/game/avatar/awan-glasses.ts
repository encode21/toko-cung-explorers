import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Mesh,
  MeshBasicMaterial,
  SRGBColorSpace,
} from "three";
import { count, frame } from "./awan-glasses-data.ts";

// The shared frame is packed relative to the midpoint of the source irises.
// Return a fresh, independently disposable mesh in each rig's local Head space.
export function createAwanGlasses(id: "aether" | "oguri") {
  const data = new DataView(Uint8Array.from(atob(frame), (c) => c.charCodeAt(0)).buffer);
  const male = id === "aether";
  const unit = male ? 89 : 1000;
  const positions: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  const color = new Color();
  for (let i = 0; i < count * 9; i += 9) {
    const x = data.getInt16(i, true) * 0.01;
    const y = data.getInt16(i + 2, true) * 0.01;
    const z = data.getInt16(i + 4, true) * 0.01;
    positions.push(
      (x * (male ? 1.25 : 1)) / unit,
      (male ? 114 + y * 1.22 : 70 + y) / unit,
      (male ? 122 + z * 1.22 : 92 + z) / unit,
    );
    color.setRGB(
      data.getUint8(i + 6) / 255,
      data.getUint8(i + 7) / 255,
      data.getUint8(i + 8) / 255,
      SRGBColorSpace,
    );
    colors.push(color.r, color.g, color.b);
  }
  for (let i = count * 9; i < data.byteLength; i += 2) indices.push(data.getUint16(i, true));
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new Mesh(
    geometry,
    new MeshBasicMaterial({ vertexColors: true, side: DoubleSide, toneMapped: false }),
  );
  mesh.name = "awan-eyewear";
  return mesh;
}
