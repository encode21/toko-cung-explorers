import { drawSenja } from "./senja-outfit";
import * as T from "three";
import drape from "./collection-drape.json";
import type { ExplorerAppearance } from "../../identity/explorer";
import { drawTop } from "./collection-tops";
import { drawBottom } from "./collection-bottoms";
import { drawShoes } from "./collection-shoes";

import { designFor, type ClothBuilder, type Collection, type Slot } from "./collection-pattern";
export { designFor } from "./collection-pattern";
export type Fabrics = { top?: T.Texture | undefined; bottom?: T.Texture | undefined };
export function fabricPath(
  model: "aether" | "oguri",
  look: ExplorerAppearance,
  slot: "top" | "bottom",
) {
  const style = designFor(look, slot);
  if (style === "senja") return ["/assets/wardrobe/fabric/senja.webp"];
  return style ? ["/assets/wardrobe/fabric/" + style + "-" + model + ".webp"] : [];
}

// Blender sculpts in garment space. Decode the signed offsets once per
// pattern, then use the same skin weights and animation as the other clothes.
const offsets = new Map<string, Int8Array>();
function drapeFor(style: Collection | undefined, female: boolean, slot: "top" | "bottom") {
  if (!style) return;
  const key = (style + "-" + (female ? "oguri" : "aether") + "-" + slot) as keyof typeof drape;
  let bytes = offsets.get(key);
  if (!bytes) {
    bytes = Int8Array.from(atob(drape[key]), (c) => c.charCodeAt(0));
    offsets.set(key, bytes);
  }
  return bytes;
}

type Vertex = (
  x: number,
  y: number,
  z: number,
  c: T.Color,
  slot: Slot,
  sleeve: boolean,
  side?: number,
) => void;
export function drawCollection(
  look: ExplorerAppearance,
  female: boolean,
  skin: T.Color,
  fit: Vertex,
  indices: number[],
  uv: number[],
  slots: number[],
) {
  const top = designFor(look, "top");
  const bottom = designFor(look, "bottom");
  const shoes = designFor(look, "footwear");
  if (!top && !bottom && !shoes) return false;
  let garment: Slot = "top";
  const white = new T.Color(0xffffff);
  let displacements = top === "senja" ? undefined : drapeFor(top, female, "top");
  let cursor = 0;
  function checkPattern() {
    if (displacements && cursor !== displacements.length)
      throw new Error("Outfit geometry changed. Rebuild using scripts/tailor-collections.mjs");
  }
  const d: ClothBuilder = {
    grid(cols, rows, surface, paint, side, slot = garment, sleeve = false) {
      const start = slots.length;
      const channel = garment === "top" ? 1 : garment === "bottom" ? 2 : 3;
      const color =
        typeof paint !== "string" ? white : paint === "skin" ? skin : new T.Color(paint);
      for (let j = 0; j <= rows; j++)
        for (let i = 0; i <= cols; i++) {
          const u = i / cols,
            v = j / rows;
          const p = surface(u, v);
          if (displacements && typeof paint !== "string") {
            p[0] += displacements[cursor++]! / 4096;
            p[1] += displacements[cursor++]! / 4096;
            p[2] += displacements[cursor++]! / 4096;
          }
          fit(...p, color, slot, sleeve, side);
          slots.push(channel);
          if (typeof paint === "string") uv.push(0, 0, 0);
          else {
            const [x, y] = paint(u, v);
            uv.push((x - 96) / 928, (y - 200) / 1100, channel);
          }
          if (i === 0 || j === 0) continue;
          const n = start + j * (cols + 1) + i;
          indices.push(n - cols - 2, n - 1, n, n, n - cols - 1, n - cols - 2);
        }
    },
  };
  if (top === "senja") drawSenja("top", skin, fit, indices, uv, slots);
  else drawTop(d, top ?? "neutral", female);
  checkPattern();
  garment = "bottom";
  displacements = bottom === "senja" ? undefined : drapeFor(bottom, female, "bottom");
  cursor = 0;
  const cropped = bottom === "senja" || drawBottom(d, bottom ?? "neutral", female, shoes);
  if (bottom === "senja") drawSenja("bottom", skin, fit, indices, uv, slots);
  checkPattern();
  garment = "footwear";
  displacements = undefined;
  if (shoes === "senja") drawSenja("footwear", skin, fit, indices, uv, slots);
  else drawShoes(d, shoes ?? "neutral", female, cropped);
  return true;
}

// Keep the same single skinned draw even when mixing two separately bought
// prints. The remaining vertices use the original skin and trim colours.
export function applyPrints(material: T.MeshLambertMaterial, maps: Fabrics) {
  const { top, bottom } = maps;
  if (!top && !bottom) return;
  const original = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => key + ":fabric";
  material.onBeforeCompile = (shader, renderer) => {
    original.call(material, shader, renderer);
    shader.uniforms["shirtPanel"] = { value: top ?? bottom };
    shader.uniforms["trouserPanel"] = { value: bottom ?? top };
    shader.vertexShader =
      "attribute vec3 fabricUV; varying vec3 vFabric;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n vFabric = fabricUV;",
      );
    shader.fragmentShader =
      "uniform sampler2D shirtPanel, trouserPanel; varying vec3 vFabric;\n" +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        `#include <map_fragment>
   if (vFabric.z > 1.5) diffuseColor.rgb *= texture2D(trouserPanel,vFabric.xy).rgb;
   else if (vFabric.z > 0.5) diffuseColor.rgb *= texture2D(shirtPanel,vFabric.xy).rgb;`,
      );
  };
}
