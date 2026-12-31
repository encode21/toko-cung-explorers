import { Color, Mesh, MeshBasicMaterial, type Object3D, Vector2 } from "three";
import { HAIR_GRADIENTS, SALON_STYLES } from "../../identity/avatar.ts";
import { sharedAvatarModel } from "../../net/avatar-model.ts";
import type { LocalAvatar } from "../../state/local-avatar.ts";

const illuga = "salon-illuga";
const natural = SALON_STYLES.find((style) => style.id === illuga)?.colors?.["hair"] ?? "#a6a3a4";
const silver = new Color(natural);

export function usesIlluga(model: LocalAvatar | null, hair?: string) {
  return !!sharedAvatarModel(model) && hair === illuga;
}

// On Aether the free short slot restores Valeriy without a paid item or a new profile ID.
// The preview must still use Explorer for other salon cuts that have no Aether fit.
export function usesValeriyStarter(model: LocalAvatar | null, hair: string) {
  return model === "aether" && (hair === "short" || hair === "cap");
}

// World, FPS and dungeon share the same trusted URLs, including remote profiles.
// Never construct a model URL from a player's style or accept one from presence.
export function aetherAssetUrl(hair?: string) {
  return hair === illuga
    ? "/assets/characters/aether-illuga-v1.glb"
    : "/assets/characters/aether-valeriy-v1.glb";
}

export function sharedAssetUrl(model: LocalAvatar, hair?: string) {
  if (model === "oguri")
    return hair === illuga
      ? "/assets/characters/oguri-illuga-v1.glb"
      : "/assets/characters/oguri-v1.glb";
  return aetherAssetUrl(hair);
}

function tint(hex: string) {
  const color = new Color(hex);
  return color.setRGB(color.r / silver.r, color.g / silver.g, color.b / silver.b);
}

// Only the dyed instance owns a material. Keep the original map, UVs, unlit
// shading and skinned geometry shared, including the chestnut at the nape.
export function dyeIlluga(scene: Object3D, color?: string) {
  const root = color?.toLowerCase();
  if (!root || root === natural || !/^#[0-9a-f]{6}$/.test(root)) return;
  const hair = scene.getObjectByName("Illuga_Hair");
  if (!(hair instanceof Mesh) || !(hair.material instanceof MeshBasicMaterial)) return;
  const original = hair.material;
  const material = original.clone();
  const tip = HAIR_GRADIENTS[root]?.tip;
  const bounds = hair.geometry.boundingBox;
  if (tip && bounds && bounds.max.y > bounds.min.y) {
    const size = new Vector2(bounds.max.y, 1 / (bounds.max.y - bounds.min.y));
    // Evaluate along the bind-pose axis so the dye follows each lock in motion.
    material.customProgramCacheKey = () => "aether-illuga-ombre";
    material.onBeforeCompile = (shader) => {
      shader.uniforms["hairExtent"] = { value: size };
      shader.uniforms["hairRoot"] = { value: tint(root) };
      shader.uniforms["hairTip"] = { value: tint(tip) };
      shader.vertexShader =
        "uniform vec2 hairExtent; varying float vHairDepth;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          vHairDepth = (hairExtent.x - position.y) * hairExtent.y;`,
        );
      shader.fragmentShader =
        "uniform vec3 hairRoot, hairTip; varying float vHairDepth;\n" +
        shader.fragmentShader.replace(
          "#include <map_fragment>",
          `#include <map_fragment>
          diffuseColor.rgb *= mix(hairRoot, hairTip, smoothstep(0.39, 0.96, vHairDepth));`,
        );
    };
  } else material.color.multiply(tint(root));
  hair.material = material;
  return () => {
    hair.material = original;
    material.dispose();
  };
}
