import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { AssetPart } from "./parts";

/** Static parts baked into one vertex-coloured geometry: one draw call instead of one per shape. */
export function mergeParts(parts: AssetPart[], shapeOf: (part: AssetPart) => T.BufferGeometry) {
  const o = new T.Object3D(),
    color = new T.Color();
  const pieces = parts.map((part) => {
    const source = shapeOf(part);
    const g = source.index ? source.toNonIndexed() : source.clone();
    for (const name of Object.keys(g.attributes))
      if (name !== "position" && name !== "normal") g.deleteAttribute(name);
    if (!g.getAttribute("normal")) g.computeVertexNormals();
    g.clearGroups();
    color.set(part.color);
    const count = g.getAttribute("position").count,
      colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) color.toArray(colors, i * 3);
    g.setAttribute("color", new T.BufferAttribute(colors, 3));
    o.position.set(...part.p);
    o.scale.set(...part.s);
    o.rotation.set(part.rx ?? 0, part.ry ?? 0, part.rz ?? 0);
    o.updateMatrix();
    return g.applyMatrix4(o.matrix);
  });
  const merged = mergeGeometries(pieces, false);
  pieces.forEach((g) => g.dispose());
  if (!merged) throw new Error("mergeParts: incompatible part geometries");
  merged.computeBoundingSphere();
  return merged;
}
