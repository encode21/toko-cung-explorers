import { Color, Mesh, MeshBasicMaterial, type Object3D, Vector2 } from "three";
import { HAIR_GRADIENTS, SALON_STYLES } from "../../identity/avatar.ts";
import { isFittedCut } from "../../identity/player-wardrobe.ts";
import { sharedAvatarModel } from "../../net/avatar-model.ts";
import type { LocalAvatar } from "../../state/local-avatar.ts";

export { isFittedCut };

// Only these salon styles have a separate fit for each character. Never accept
// arbitrary paths from a profile or from presence.
const fitted = {
  "salon-lensa": {
    mesh: "Lensa_Hair",
    aether: "/assets/characters/aether-lensa-v1.glb",
    oguri: "/assets/characters/oguri-lensa-v1.glb",
  },
  "salon-awan": {
    mesh: "Awan_Hair",
    aether: "/assets/characters/aether-awan-v1.glb",
    oguri: "/assets/characters/oguri-awan-v1.glb",
  },
  "salon-senja": {
    mesh: "Senja_Hair",
    aether: "/assets/characters/aether-senja-v1.glb",
    oguri: "/assets/characters/oguri-senja-v1.glb",
  },
  "salon-illuga": {
    mesh: "Illuga_Hair",
    aether: "/assets/characters/aether-illuga-v1.glb",
    oguri: "/assets/characters/oguri-illuga-v3.glb",
  },
  "salon-aether-short": {
    mesh: "AetherShort_Hair",
    aether: "/assets/characters/aether-short-v1.glb",
    oguri: "/assets/characters/oguri-aether-short-v2.glb",
  },
} as const;

export function usesFittedHair(model: LocalAvatar | null, hair?: string) {
  return !!sharedAvatarModel(model) && isFittedCut(hair);
}

// On Aether the free short slot restores Valeriy without a paid item or a new profile ID.
export function usesValeriyStarter(model: LocalAvatar | null, hair: string) {
  return model === "aether" && (hair === "short" || hair === "cap");
}

export function aetherAssetUrl(hair?: string) {
  return isFittedCut(hair) ? fitted[hair].aether : "/assets/characters/aether-valeriy-v1.glb";
}

export function sharedAssetUrl(model: LocalAvatar, hair?: string) {
  if (model === "oguri")
    return isFittedCut(hair) ? fitted[hair].oguri : "/assets/characters/oguri-v3.glb";
  return aetherAssetUrl(hair);
}

// Only the dyed instance owns a material. Keep the original atlas, UVs,
// geometry and unlit shading shared between players.
export function dyeFittedHair(scene: Object3D, style?: string, color?: string) {
  if (!isFittedCut(style)) return;
  const root = color?.toLowerCase();
  const natural = SALON_STYLES.find((cut) => cut.id === style)?.colors?.["hair"];
  if (!root || !natural || root === natural || !/^#[0-9a-f]{6}$/.test(root)) return;
  const hair = scene.getObjectByName(fitted[style].mesh);
  if (!(hair instanceof Mesh) || !(hair.material instanceof MeshBasicMaterial)) return;
  const base = new Color(natural);
  const tint = (hex: string) => {
    const dye = new Color(hex);
    return dye.setRGB(dye.r / base.r, dye.g / base.g, dye.b / base.b);
  };
  const original = hair.material;
  const material = original.clone();
  const tip = HAIR_GRADIENTS[root]?.tip;
  const bounds = hair.geometry.boundingBox;
  const ribbon = style === "salon-senja" || style === "salon-lensa";
  if ((tip || ribbon) && bounds && bounds.max.y > bounds.min.y) {
    const size = new Vector2(bounds.max.y, 1 / (bounds.max.y - bounds.min.y));
    // Evaluate along the bind-pose axis so the dye follows each lock in motion.
    material.customProgramCacheKey = () => (ribbon ? "salon-fitted-ribbon" : "salon-fitted-ombre");
    material.onBeforeCompile = (shader) => {
      shader.uniforms["hairExtent"] = { value: size };
      shader.uniforms["hairRoot"] = { value: tint(root) };
      shader.uniforms["hairTip"] = { value: tint(tip ?? root) };
      shader.vertexShader =
        "uniform vec2 hairExtent; varying float vHairDepth;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          vHairDepth = (hairExtent.x - position.y) * hairExtent.y;
          ${ribbon ? "if (uv.x < .49 && uv.y > .5) vHairDepth = -1.;" : ""}`,
        );
      shader.fragmentShader =
        "uniform vec3 hairRoot, hairTip; varying float vHairDepth;\n" +
        shader.fragmentShader.replace(
          "#include <map_fragment>",
          `#include <map_fragment>
          ${ribbon ? "if (vHairDepth > -.5)" : ""} diffuseColor.rgb *= mix(hairRoot, hairTip, smoothstep(0.39, 0.96, vHairDepth));`,
        );
    };
  } else material.color.multiply(tint(root));
  hair.material = material;
  return () => {
    hair.material = original;
    material.dispose();
  };
}
