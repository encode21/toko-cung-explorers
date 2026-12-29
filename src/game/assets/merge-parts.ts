import * as T from "three";
import type { AssetPart } from "./parts";

/** Static parts baked into one vertex-coloured geometry: one draw call instead of one per shape. */
export function mergeParts(parts: AssetPart[], shapeOf: (part: AssetPart) => T.BufferGeometry) {
  const o = new T.Object3D(),
    color = new T.Color(),
    normalMatrix = new T.Matrix3(),
    v = new T.Vector3();
  const sources = parts.map((part) => shapeOf(part));
  const size =
    sources.reduce((n, g) => n + (g.index?.count ?? g.getAttribute("position").count), 0) * 3;
  const positions = new Float32Array(size),
    normals = new Float32Array(size),
    colors = new Float32Array(size);
  // Expand indices straight into the final buffers. Approaching traffic can add hundreds
  // of parts at once, and cloning each shape also copies unused UVs and other attributes.
  let offset = 0;
  sources.forEach((source, i) => {
    const part = parts[i]!;
    let g = source;
    if (!g.hasAttribute("normal")) {
      g = source.index ? source.toNonIndexed() : source.clone();
      g.computeVertexNormals();
    }
    color.set(part.color);
    o.position.set(...part.p);
    o.scale.set(...part.s);
    o.rotation.set(part.rx ?? 0, part.ry ?? 0, part.rz ?? 0);
    o.updateMatrix();
    normalMatrix.getNormalMatrix(o.matrix);
    const position = g.getAttribute("position"),
      normal = g.getAttribute("normal"),
      count = g.index?.count ?? position.count;
    for (let j = 0; j < count; j++) {
      const k = g.index ? g.index.getX(j) : j;
      v.fromBufferAttribute(position, k).applyMatrix4(o.matrix).toArray(positions, offset);
      v.fromBufferAttribute(normal, k).applyNormalMatrix(normalMatrix).toArray(normals, offset);
      color.toArray(colors, offset);
      offset += 3;
    }
  });
  const merged = new T.BufferGeometry();
  merged.setAttribute("position", new T.BufferAttribute(positions, 3));
  merged.setAttribute("normal", new T.BufferAttribute(normals, 3));
  merged.setAttribute("color", new T.BufferAttribute(colors, 3));
  merged.computeBoundingSphere();
  return merged;
}
