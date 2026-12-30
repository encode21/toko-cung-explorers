import { BufferGeometry, Uint16BufferAttribute } from "three";
import { dogCoats, isBreed } from "./dogCoats";
import { catCoats } from "./catCoats";
import type { PetKind } from "./model";
import { coatFile } from "./pet-files";
import { schedulePetAsset } from "./pet-cache";

// The finite coat catalog shares a small RGB table across all sizes and distances.
// Coat zero lives in COLOR_0, so it doesn't require a second request.
const palettes = new Map<string, Promise<Uint16Array>>();
export function loadPaint(kind: PetKind, coat: number, priority: number) {
  if (!coat || !(isBreed(kind) ? dogCoats[kind][coat] : kind === "kucing" && catCoats[coat]))
    return;
  const file = coatFile(kind, coat);
  let pending = palettes.get(file);
  if (!pending) {
    pending = schedulePetAsset(priority, async () => {
      const res = await fetch(file);
      if (!res.ok) throw new Error(file + " " + res.status);
      return new Uint16Array(await res.arrayBuffer());
    }).catch((error) => {
      palettes.delete(file);
      throw error;
    });
    palettes.set(file, pending);
  }
  return pending;
}
const painted = new WeakMap<BufferGeometry, Map<Uint16Array, BufferGeometry>>();
export function paint(source: BufferGeometry, table?: Uint16Array) {
  const ids = source.getAttribute("_paint");
  if (!table || !ids) return source;
  let variants = painted.get(source);
  if (!variants) {
    variants = new Map();
    painted.set(source, variants);
    source.addEventListener("dispose", () => {
      for (const mesh of variants!.values()) mesh.dispose();
      variants!.clear();
    });
  }
  const existing = variants.get(table);
  if (existing) return existing;
  const result = new BufferGeometry();
  result.setIndex(source.index);
  for (const [name, attr] of Object.entries(source.attributes)) result.setAttribute(name, attr);
  result.morphAttributes = source.morphAttributes;
  result.morphTargetsRelative = source.morphTargetsRelative;
  const base = source.getAttribute("color");
  const data = new Uint16Array(base.count * 3);
  for (let i = 0; i < ids.count; i++) {
    const row = ids.getX(i) - 1;
    if (row * 3 + 2 >= table.length) throw new Error("Missing coat swatch");
    for (let k = 0; k < 3; k++)
      data[i * 3 + k] = row < 0 ? Math.round(65535 * base.getComponent(i, k)) : table[row * 3 + k]!;
  }
  result.setAttribute("color", new Uint16BufferAttribute(data, 3, true));
  variants.set(table, result);
  return result;
}
