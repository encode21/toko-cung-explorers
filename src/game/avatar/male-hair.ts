import { Color, Mesh, MeshBasicMaterial, type Object3D, Vector2, Vector3 } from "three";
import { HAIR_GRADIENTS, SALON_STYLES } from "../../identity/avatar.ts";
import { isMaleCut, type maleCuts } from "../../identity/player-wardrobe.ts";
import { CROWN_HATS } from "../../identity/wardrobe.ts";
import type { RenderTier } from "../engine/quality.ts";
import { createHairMotion } from "./hair-motion.ts";
import { lightCharacterMaterial } from "./trial-lighting.ts";

// The base character and its animation mixer are shared across these cuts.
// Resolve only catalog IDs, never a URL supplied by a profile or presence.
const assets: Record<(typeof maleCuts)[number], string> = {
  "salon-midnight-shag": "/assets/characters/hair/salon-midnight-shag.glb",
  "salon-chestnut-curtains": "/assets/characters/hair/salon-chestnut-curtains.glb",
  "salon-silver-crop": "/assets/characters/hair/salon-silver-crop.glb",
  "salon-copper-wolf-cut": "/assets/characters/hair/salon-copper-wolf-cut.glb",
  "salon-teal-top-knot": "/assets/characters/hair/salon-teal-top-knot.glb",
  "salon-champagne-quiff": "/assets/characters/hair/salon-champagne-quiff.glb",
  "salon-bara-pendek": "/assets/characters/hair/salon-bara-pendek.glb",
  "salon-surya": "/assets/characters/hair/salon-surya.glb",
};

export function maleHairUrl(model: string, style?: string) {
  return model === "aether" && isMaleCut(style) ? assets[style] : undefined;
}

// glTF positions are relative to Head in metres. One unit of the male bind
// skeleton is 89 mm. Child scaling and all animated poses are inherited once.
const headUnit = 0.089;
const mounted = new WeakMap<Object3D, () => void>();

export function attachMaleHair(
  scene: Object3D,
  asset: Object3D,
  style: string,
  color?: string,
  headwear = "none",
  night = { value: 0 },
  top?: string,
) {
  if (!isMaleCut(style)) return;
  const head = scene.getObjectByName("mixamorigHead_06");
  const starter = scene.getObjectByName("Valeriy_Hair");
  const source = asset.getObjectByProperty("isMesh", true);
  if (
    !head ||
    !starter ||
    !(source instanceof Mesh) ||
    !(source.material instanceof MeshBasicMaterial) ||
    !source.geometry.hasAttribute("uv")
  )
    return;

  const material = source.material.clone();
  const locks = new Mesh(source.geometry, material);
  const hat = CROWN_HATS.includes(headwear);
  locks.name = (hat ? "HairHat_" : "HairLocks_") + style;
  locks.userData["hairStyle"] = style;
  locks.castShadow = true;
  source.updateWorldMatrix(true, false);
  locks.applyMatrix4(source.matrixWorld);
  locks.position.divideScalar(headUnit);
  locks.scale.divideScalar(headUnit);

  const natural = SALON_STYLES.find((cut) => cut.id === style)?.colors?.["hair"];
  const root = color?.toLowerCase();
  const tint = (hex?: string) => {
    if (!natural || !hex || !/^#[0-9a-f]{6}$/.test(hex)) return new Color(1, 1, 1);
    const base = new Color(natural);
    const dye = new Color(hex);
    return dye.setRGB(dye.r / base.r, dye.g / base.g, dye.b / base.b);
  };
  // UV0 carries the motion and dye mask. The imported cuts use UV1 for the texture atlas.
  // Reuse the salon spring without per-player morph buffers.
  const motion = [0, 0];
  // The back of a raised collar moves with the chest. Express its clearance
  // in head space just before drawing, after both animation and pose solvers.
  // Compress the nape into the cut, leaving its silhouette and free ends
  // intact below the ears and avoiding a hard, flat clip at the collar.
  const nape = new Vector2(locks.geometry.boundingBox?.min.y ?? 0, 0);
  const chest = top && scene.getObjectByName("mixamorigSpine2_04");
  if (chest) {
    const hood = top === "midnight-comet-top" || top === "gloomy-hoodie";
    // Surya has two long points beside the neck that sit over the shoulders.
    const sideLocks = style === "salon-surya";
    const height = hood ? 0.06 : top === "arsa-top" ? 0.035 : sideLocks ? 0.022 : 0.003;
    const forward = new Vector3(),
      up = new Vector3();
    locks.onBeforeRender = () => {
      forward.setFromMatrixColumn(head.matrixWorld, 2).normalize();
      up.setFromMatrixColumn(chest.matrixWorld, 1).normalize();
      const tilt = Math.min(0.55, Math.max(hood ? -0.24 : -0.5, forward.dot(up)));
      const clearance = height + tilt * (hood ? 0.059 : 0.048);
      nape.y = Math.max(0, (hood && sideLocks ? Math.max(0.076, clearance) : clearance) - nape.x);
    };
  }
  material.customProgramCacheKey = () => "salon-head-local";
  material.onBeforeCompile = (shader) => {
    shader.uniforms["hairMotion"] = { value: motion };
    shader.uniforms["hairNape"] = { value: nape };
    shader.uniforms["hairRoot"] = { value: tint(root) };
    shader.uniforms["hairTip"] = { value: tint((root && HAIR_GRADIENTS[root]?.tip) || root) };
    shader.uniforms["hairHat"] = { value: Number(hat) };
    // Fold the widest tips under the brim on the imported cuts.
    shader.uniforms["hairSideTuck"] = {
      value: hat && (style === "salon-bara-pendek" || style === "salon-surya") ? 0.25 : 0,
    };
    // Retain the clipped sideburns and nape under the dyed long sections.
    shader.uniforms["hairDyeStart"] = {
      value: style === "salon-silver-crop" || style === "salon-teal-top-knot" ? 0.32 : 0,
    };
    shader.vertexShader =
      "uniform vec2 hairMotion, hairNape; uniform vec3 hairRoot, hairTip; uniform float hairHat, hairSideTuck, hairDyeStart; varying vec3 vHairTint;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        #if !defined(USE_ENVMAP) && !defined(USE_SKINNING)
          vec3 transformedNormal = normalMatrix * normal;
        #endif
        float tuck = hairHat * smoothstep(.103, .197, position.y);
        float fringe = smoothstep(.02, .137, position.z);
        transformed.xz *= 1. - mix(.21, .078, fringe) * tuck;
        transformed.xz *= 1. - hairSideTuck * smoothstep(.102, .155, max(abs(position.x), -position.z));
        transformed.y = mix(transformed.y, min(transformed.y, .272), tuck);
        float freeTip = step(.32, uv.x) * (1. - step(.957, uv.x)) *
                        smoothstep(.42, 1., uv.y) * (1. - tuck);
        transformed.x -= position.z * .068 * hairMotion.x * freeTip;
        transformed.yz += vec2(.004, -.009) * hairMotion.y * freeTip;
        float nape = (1. - smoothstep(.014, .059, position.z)) *
                     (1. - smoothstep(.092, .158, abs(position.x)));
        float lift = nape * hairNape.y * clamp((.153 - position.y) / (.153 - hairNape.x), 0., 1.);
        transformed.y += lift;
        transformed.z += .29 * lift * (1. - smoothstep(-.018, .019, position.z))
                            * (1. - smoothstep(.053, .092, abs(position.x)));
        vHairTint = uv.x < hairDyeStart || uv.x > .957 ? vec3(1.) :
                    mix(hairRoot, hairTip, smoothstep(.39, .96, uv.y));`,
      );
    shader.fragmentShader =
      "varying vec3 vHairTint;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        "#include <color_fragment>\n diffuseColor.rgb *= vHairTint;",
      );
  };
  lightCharacterMaterial(material, night);

  mounted.get(scene)?.();
  const visible = starter.visible;
  starter.visible = false;
  head.add(locks);
  const spring = createHairMotion(head, motion);
  spring.select(style, hat);
  function dispose() {
    if (mounted.get(scene) !== dispose) return;
    mounted.delete(scene);
    spring.clear();
    locks.removeFromParent();
    starter!.visible = visible;
    material.dispose();
  }
  mounted.set(scene, dispose);
  return Object.assign(dispose, {
    update(dt: number, tier: RenderTier, speed: number) {
      spring.update(dt, speed, tier);
    },
  });
}
