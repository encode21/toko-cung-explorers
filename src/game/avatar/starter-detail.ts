import * as T from "three";
import type { RenderTier } from "../engine/quality.ts";

// Starter cuts are quantized meshes in the shared GLB. Keep the original vertex
// attributes (including the root UVs and relative morphs). Only the index
// changes at a distance. The helper is never needed in a wardrobe-only session.
const indices = new WeakMap<T.BufferGeometry, Partial<Record<RenderTier, T.BufferGeometry>>>();
let simplify: typeof import("meshoptimizer/simplifier").MeshoptSimplifier | undefined;
let requested = false;

export function starterDetail(source: T.BufferGeometry, tier: RenderTier, meshName = "") {
  const target = tier === "LOW" ? 500 : 1500;
  if (tier === "HIGH" || !source.index || source.index.count <= target * 3) return source;
  if (!simplify) {
    if (!requested) {
      requested = true;
      void import("meshoptimizer/simplifier")
        .then(async ({ MeshoptSimplifier }) => {
          if (!MeshoptSimplifier.supported) return;
          await MeshoptSimplifier.ready;
          simplify = MeshoptSimplifier;
        })
        .catch(() => {
          /* The original GLB is still drawable offline. */
        });
    }
    return source;
  }
  let levels = indices.get(source);
  if (!levels) {
    levels = {};
    indices.set(source, levels);
  }
  if (levels[tier]) return levels[tier];
  const attr = source.getAttribute("position");
  const xyz = new Float32Array(attr.count * 3);
  for (let i = 0; i < attr.count; i++) {
    xyz[3 * i] = attr.getX(i);
    xyz[3 * i + 1] = attr.getY(i);
    xyz[3 * i + 2] = attr.getZ(i);
  }
  // A purely positional collapse can cut across the nape and expose the
  // skull under a tied cut. Preserve the direction of the combed surface
  // and its local coverage gradient while keeping the same triangle budget.
  const index = new Uint32Array(source.index.array);
  const mask = source.getAttribute("color");
  const uv = source.getAttribute("uv");
  const normal = source.getAttribute("normal");
  let draw: Uint32Array;
  if (tier === "LOW" && mask && uv && normal && !source.hasAttribute("skinIndex")) {
    const density = new Float32Array(attr.count);
    const lock = new Uint8Array(attr.count);
    for (let i = 0; i < attr.count; i++) {
      density[i] = mask.getX(i);
      // Pin just the outward-facing nape rim of the main comb, leaving
      // the underside, crown and free tails available to the simplifier.
      if (
        mask.getZ(i) < 0.95 &&
        attr.getZ(i) < 0.205 &&
        uv.getY(i) > (meshName === "HairLocks_spiky" ? 0.86 : 0.97) &&
        normal.getZ(i) < -0.01
      )
        lock[i] = 1;
    }
    [draw] = simplify.simplifyWithAttributes(
      index,
      xyz,
      3,
      density,
      1,
      [0.08],
      lock,
      target * 3,
      0.18,
      ["RegularizeLight"],
    );
  } else {
    [draw] = simplify.simplify(index, xyz, 3, target * 3, 0.064, ["RegularizeLight"]);
  }
  if (!draw.length || draw.length >= source.index.count) return (levels[tier] = source);
  const geometry = new T.BufferGeometry();
  for (const [key, attribute] of Object.entries(source.attributes))
    geometry.setAttribute(key, attribute);
  geometry.morphTargetsRelative = source.morphTargetsRelative;
  if (tier !== "LOW" || source.hasAttribute("skinIndex"))
    geometry.morphAttributes = source.morphAttributes;
  geometry.setIndex(new T.Uint16BufferAttribute(draw, 1));
  source.addEventListener("dispose", () => geometry.dispose());
  return (levels[tier] = geometry);
}
