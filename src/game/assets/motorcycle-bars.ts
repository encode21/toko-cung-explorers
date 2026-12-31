import { BufferAttribute, BufferGeometry, type Mesh } from "three";
import indices from "./motorcycle-bar-indices.json";
import type { MotorcycleModel } from "../vehicles/motorcycles";

type Split = { body?: BufferGeometry; bars?: BufferGeometry };
const splitCache = new WeakMap<BufferGeometry, Split>();
const ranges: Record<string, Record<string, number[]>> = indices;

// Share vertex data between the two pivots. Each geometry only needs its
// own index. Cached instances disappear together with the source GLB.
export function splitHandlebar(mesh: Mesh, model: MotorcycleModel | "viar", lite: boolean): Split {
  const source = mesh.geometry;
  const previous = splitCache.get(source);
  if (previous) return previous;
  const spans = (lite ? (ranges[model + "-lite"] ?? ranges[model]) : ranges[model])?.[mesh.name];
  const index = source.index;
  if (!index || !spans || spans[0] !== index.count) return { body: source };
  if (spans.length === 3 && spans[1] === 0 && spans[2] === index.count) return { bars: source };
  const original = index.array;
  const boundaries = [0, ...spans.slice(1), index.count];
  function subset(moving: boolean) {
    const first = moving ? 1 : 0;
    let count = 0;
    for (let i = first; i + 1 < boundaries.length; i += 2)
      count += boundaries[i + 1]! - boundaries[i]!;
    const entries =
      original instanceof Uint32Array ? new Uint32Array(count) : new Uint16Array(count);
    let cursor = 0;
    for (let i = first; i + 1 < boundaries.length; i += 2) {
      const block = original.subarray(boundaries[i], boundaries[i + 1]);
      entries.set(block, cursor);
      cursor += block.length;
    }
    const geometry = new BufferGeometry();
    geometry.attributes = source.attributes;
    geometry.setIndex(new BufferAttribute(entries, 1));
    geometry.boundingBox = source.boundingBox;
    geometry.boundingSphere = source.boundingSphere;
    return geometry;
  }
  const result = { body: subset(false), bars: subset(true) };
  source.addEventListener("dispose", () => {
    result.body.dispose();
    result.bars.dispose();
    splitCache.delete(source);
  });
  splitCache.set(source, result);
  return result;
}
