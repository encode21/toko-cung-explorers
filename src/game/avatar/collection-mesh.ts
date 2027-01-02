import { assetUrl } from "../../lib/asset-url.ts";
import { compatibleLook } from "../../identity/garment-variants.ts";
import { starterGarments } from "../../identity/shared-look.ts";
import { drawArsaShoes } from "./arsa-shoes";
import { drawLensa } from "./lensa-outfit";
import { drawAwan } from "./awan-outfit";
import { drawSenja } from "./senja-outfit";
import * as T from "three";
import drape from "./collection-drape.json";
import type { ExplorerAppearance } from "../../identity/explorer";
import { drawTop } from "./collection-tops";
import { drawBottom } from "./collection-bottoms";
import { drawShoes } from "./collection-shoes";

import { collections, designFor, type ClothBuilder, type Slot } from "./collection-pattern";
export { designFor } from "./collection-pattern";
export type Fabrics = {
  top?: T.Texture | undefined;
  bottom?: T.Texture | undefined;
  trim?: T.Texture | undefined;
};
const awanMap = "/assets/wardrobe/fabric/awan.webp";
export function trimPath(look: ExplorerAppearance) {
  return look.neck === "awan-scarf" || look.bag === "awan-bag" ? [awanMap] : [];
}
export function fabricPath(
  model: "aether" | "oguri",
  look: ExplorerAppearance,
  slot: "top" | "bottom",
) {
  if (!compatibleLook(look, model === "oguri" ? "female" : "male")) return [];
  const style = designFor(look, slot);
  if (style === "arsa") return [];
  if (style === "lensa") return ["/assets/wardrobe/fabric/lensa.webp"];
  if (style === "awan") return [awanMap];
  if (style === "senja") return ["/assets/wardrobe/fabric/senja.webp"];
  return style ? [assetUrl("/assets/wardrobe/fabric/" + style + "-" + model + ".webp")] : [];
}

// Blender sculpts in garment space. Decode the signed offsets once per
// pattern, then use the same skin weights and animation as the other clothes.
const offsets = new Map<string, Int8Array>();
function drapeFor(style: ReturnType<typeof designFor>, female: boolean, slot: "top" | "bottom") {
  if (!style || style === "arsa" || style === "lensa" || style === "senja" || style === "awan")
    return;
  const key = (style + "-" + (female ? "oguri" : "aether") + "-" + slot) as keyof typeof drape;
  let bytes = offsets.get(key);
  if (!bytes) {
    bytes = Int8Array.from(atob(drape[key]), (c) => c.charCodeAt(0));
    offsets.set(key, bytes);
  }
  return bytes;
}

// Empty slots use the same local patterns as the missing pieces of a mix.
// Only complete legacy sets need garment geometry from the explorer GLB.
export function usesCollection(look: ExplorerAppearance) {
  return (
    starterGarments(look) ||
    !!(designFor(look, "top") || designFor(look, "bottom") || designFor(look, "footwear"))
  );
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
  seams?: number[],
) {
  if (!compatibleLook(look, female ? "female" : "male")) return false;
  if (!usesCollection(look)) return false;
  const top = designFor(look, "top");
  const bottom = designFor(look, "bottom");
  const shoes = designFor(look, "footwear");
  let garment: Slot = "top";
  const white = new T.Color(0xffffff);
  const thread = new T.Color();
  let displacements = drapeFor(top, female, "top");
  let cursor = 0;
  function checkPattern() {
    if (displacements && cursor !== displacements.length)
      throw new Error("Outfit geometry changed. Rebuild using scripts/tailor-collections.mjs");
  }
  const d: ClothBuilder = {
    join(a, b) {
      seams?.push(a, b);
    },
    grid(cols, rows, surface, paint, side, slot = garment, sleeve = false, sewn = false) {
      const start = slots.length;
      const channel = garment === "top" ? 1 : garment === "bottom" ? 2 : 3;
      const color =
        typeof paint !== "string" ? white : paint === "skin" ? skin : new T.Color(paint);
      for (let j = 0; j <= rows; j++)
        for (let i = 0; i <= cols; i++) {
          const u = i / cols,
            v = j / rows;
          const p = surface(u, v);
          // Reuse the unsculpted vertex for the print before applying fold offsets.
          const chart = typeof paint === "string" ? undefined : paint(u, v, p);
          if (displacements && chart && typeof chart !== "string") {
            p[0] += displacements[cursor++]! / 4096;
            p[1] += displacements[cursor++]! / 4096;
            p[2] += displacements[cursor++]! / 4096;
          }
          // Keep the duplicate UV edge on the same chest joints as the armhole.
          fit(
            ...p,
            typeof chart === "string" ? thread.set(chart) : color,
            slot,
            sleeve && !(sewn && j === 0),
            side,
          );
          slots.push(channel);
          if (!chart || typeof chart === "string") uv.push(0, 0, 0);
          else {
            const [x, y] = chart;
            uv.push((x - 96) / 928, (y - 200) / 1100, channel);
          }
          if (i === 0 || j === 0) continue;
          const n = start + j * (cols + 1) + i;
          indices.push(n - cols - 2, n - 1, n, n, n - cols - 1, n - cols - 2);
        }
      return start;
    },
  };
  if (top === "lensa") drawLensa("top", skin, fit, indices, uv, slots);
  else if (top === "awan") drawAwan("top", skin, fit, indices, uv, slots, female);
  else if (top === "senja") drawSenja("top", skin, fit, indices, uv, slots);
  else drawTop(d, top ?? "neutral", female);
  checkPattern();
  garment = "bottom";
  displacements = drapeFor(bottom, female, "bottom");
  cursor = 0;
  const cropped =
    bottom === "lensa"
      ? false
      : bottom === "senja" ||
        bottom === "awan" ||
        drawBottom(d, bottom ?? "neutral", female, shoes);
  if (bottom === "lensa") drawLensa("bottom", skin, fit, indices, uv, slots);
  else if (bottom === "awan") drawAwan("bottom", skin, fit, indices, uv, slots, female);
  else if (bottom === "senja") drawSenja("bottom", skin, fit, indices, uv, slots);
  checkPattern();
  garment = "footwear";
  displacements = undefined;
  if (shoes === "arsa") drawArsaShoes(d);
  else if (shoes === "lensa") drawLensa("footwear", skin, fit, indices, uv, slots);
  else if (shoes === "awan") drawAwan("footwear", skin, fit, indices, uv, slots, female);
  else if (shoes === "senja") drawSenja("footwear", skin, fit, indices, uv, slots);
  else drawShoes(d, shoes ?? "neutral", female, cropped);
  return true;
}

// Keep the same single skinned draw even when mixing two separately bought
// prints. The remaining vertices use the original skin and trim colours.
export function applyPrints(
  material: T.MeshLambertMaterial,
  maps: Fabrics,
  look?: ExplorerAppearance,
) {
  const { top, bottom, trim } = maps;
  if (!top && !bottom && !trim) return;
  const finish = (slot: "top" | "bottom") =>
    look && collections.some((name) => look[slot] === name + "-" + slot);
  const shirt = finish("top");
  const trousers = finish("bottom");
  const original = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.customProgramCacheKey = () =>
    key +
    (trim ? ":fabric:trim" : ":fabric") +
    (shirt ? ":yoke" : "") +
    (trousers ? ":trouser" : "");
  material.onBeforeCompile = (shader, renderer) => {
    original.call(material, shader, renderer);
    shader.uniforms["shirtPanel"] = { value: top ?? bottom ?? trim };
    shader.uniforms["trouserPanel"] = { value: bottom ?? top ?? trim };
    if (trim) shader.uniforms["trimPanel"] = { value: trim };
    shader.vertexShader =
      "attribute vec3 fabricUV; varying vec3 vFabric;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n vFabric = fabricUV;",
      );
    shader.fragmentShader =
      (trim ? "uniform sampler2D trimPanel;\n" : "") +
      "uniform sampler2D shirtPanel, trouserPanel; varying vec3 vFabric;\n" +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        `#include <map_fragment>
   ${trim ? "if (vFabric.z > 3.5) diffuseColor.rgb *= texture2D(trimPanel,vFabric.xy).rgb; else" : ""}
   if (vFabric.z > 1.5) diffuseColor.rgb *= texture2D(trouserPanel,vFabric.xy).rgb;
   else if (vFabric.z > 0.5) diffuseColor.rgb *= texture2D(shirtPanel,vFabric.xy).rgb;`,
      );
    if (shirt || trousers) {
      // Shape the transition between key light and shadow on woven panels.
      // Reuse the skinned normal, lighting and texture sample. The body,
      // imported garments, accessories and diagnostic material bypass it.
      const mask =
        shirt && trousers
          ? "vFabric.z > 0.5 && vFabric.z < 2.5"
          : shirt
            ? "abs(vFabric.z-1.0)<0.5"
            : "abs(vFabric.z-2.0)<0.5";
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
        if (${mask}) {
          float fabricKey=dot(normal,vec3(-.46,.56,.69));
          float fold=mix(.82,1.025,smoothstep(-.12,.055,fabricKey));
          float rimInk=smoothstep(.06,.33,abs(dot(normal,normalize(vViewPosition))));
          outgoingLight=mix(outgoingLight,diffuseColor.rgb * fold * mix(vec3(.96,.93,.95), vec3(.31,.34,.48),characterNight),.36);
          outgoingLight*=mix(.82,1.0,rimInk);
        }
        #include <opaque_fragment>`,
      );
    }
  };
}
