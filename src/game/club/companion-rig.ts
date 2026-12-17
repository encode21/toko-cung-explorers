import * as T from "three";
import { createDrinkCup } from "../avatar/drink-cup.ts";
import type { Performer } from "./performers.ts";
import { fitMikaFootwear } from "./mika-footwear.ts";
import type { CompanionAppearance, MikaFootwear } from "./companion-appearance.ts";

export const COMPANION_URL = "/assets/characters/club-companion-shaped.glb";

export const GUEST_SCALE_Y = 1.09;
export const GUEST_HIP_Y = 0.46;

// The scan has pointed toes. Rotate the ankles toward flat contact on low
// cushions, then flex the calves to fit the floor while keeping the hips fixed.
function fitFeet(
  pos: T.BufferAttribute | T.InterleavedBufferAttribute,
  seatHeight: number,
  footwear: MikaFootwear,
) {
  const floor = GUEST_HIP_Y - (seatHeight - 0.005) / GUEST_SCALE_Y;
  if (floor <= 0 && footwear === "none") return; // Bar stools leave the legs hanging naturally.
  const soles = [Infinity, Infinity];
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y >= 0.18) continue;
    const side = pos.getX(i) < 0 ? 0 : 1;
    const angle = 0.68 * (1 - T.MathUtils.smoothstep(y, 0.09, 0.18));
    const ankleZ = side === 0 ? 0.38 : 0.36;
    const dz = pos.getZ(i) - ankleZ;
    const dy = y - 0.14;
    const footY = 0.14 + dy * Math.cos(angle) + dz * Math.sin(angle);
    pos.setY(i, footY);
    pos.setZ(i, ankleZ + dz * Math.cos(angle) - dy * Math.sin(angle));
    soles[side] = Math.min(soles[side]!, footY);
  }
  if (footwear !== "none") return fitMikaFootwear(pos, footwear, floor, soles);
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y >= 0.43) continue;
    const sole = soles[pos.getX(i) < 0 ? 0 : 1]!;
    const lift = (floor - sole) * (1 - T.MathUtils.smoothstep(y, 0.13, 0.43));
    pos.setY(i, y + lift);
    pos.setZ(i, pos.getZ(i) + Math.max(0, lift) * 0.86);
  }
  return undefined;
}

// The unlit atlas bakes shadows into the skin and dark satin. Multiply its
// linear colors so the texture folds and highlights survive palette changes.
const hairNeutral = new T.Color("#724d3d");
const skinNeutral = new T.Color("#f5dcd3");
const relativeTint = (tint: T.Color, hex: string, base: T.Color) => {
  tint.set(hex);
  tint.setRGB(tint.r / base.r, tint.g / base.g, tint.b / base.b);
};

// The matching folded fabric in the standing pose has the same dark base.
export function setCompanionDressColor(tint: T.Color, top: string | null) {
  if (top) tint.set(top).multiplyScalar(17).addScalar(0.2);
  else tint.setRGB(1, 1, 1);
}

function companionMaterial(source: T.MeshBasicMaterial, style: Performer) {
  const material = source.clone();
  const originalHair = new T.Color(
    style.id === "sari" ? "#b8a7e9" : style.id === "mika" ? "#ffbb9f" : "#8ea1bb",
  );
  const hair = originalHair.clone(),
    skin = new T.Color(),
    top = new T.Color();
  // Refine the cloth mask per texel. Vertices on the border of the dress
  // also cover skin, so vertex-level dye alone bleeds onto the arms.
  material.onBeforeCompile = (shader) => {
    shader.uniforms["guestHair"] = { value: hair };
    shader.uniforms["guestSkin"] = { value: skin };
    shader.uniforms["guestTop"] = { value: top };
    shader.vertexShader =
      `attribute vec3 guestMask;
      varying vec3 vGuestMask;
      ` +
      shader.vertexShader.replace(
        "#include <color_vertex>",
        `#include <color_vertex>
        vGuestMask = guestMask;`,
      );
    shader.fragmentShader =
      `uniform vec3 guestHair, guestSkin, guestTop;
      varying vec3 vGuestMask;
      ` +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        vec3 base = diffuseColor.rgb;
        float satin = vGuestMask.x * (1.0 - smoothstep(0.037, 0.087, base.r))
                    * (1.0 - smoothstep(0.004, 0.018, base.r - base.b));
        float skin = vGuestMask.z * smoothstep(0.09, 0.24, base.r);
        diffuseColor.rgb *= mix(vec3(1.), guestTop, satin);
        diffuseColor.rgb *= mix(vec3(1.), guestSkin, skin);
        diffuseColor.rgb *= mix(vec3(1.), guestHair, vGuestMask.y);`,
      );
  };
  return {
    material,
    tint(look?: CompanionAppearance, player = false) {
      if (look?.hair) relativeTint(hair, look.hair, hairNeutral);
      else if (player) hair.setRGB(0.09, 0.18, 0.41);
      else hair.copy(originalHair);
      if (look?.skin) relativeTint(skin, look.skin, skinNeutral);
      else skin.setRGB(1, 1, 1);
      setCompanionDressColor(top, look?.top ?? null);
    },
  };
}

// Pose weights for the seated scan. Both hands meet at the glass, so a common
// elbow axis keeps the fingers together. The cushion and feet stay fixed.
export function createCompanionRig(
  source: T.Object3D,
  style: Performer,
  seatHeight: number,
  footwear: MikaFootwear = "none",
) {
  const original = source.getObjectByName("Guest") as T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>;
  const geometry = original.geometry.clone();
  const pos = geometry.getAttribute("position");
  const shoes = fitFeet(pos, seatHeight, style.id === "mika" ? footwear : "none");
  const palette = companionMaterial(original.material, style);
  const mask = new T.Uint8BufferAttribute(new Uint8Array(pos.count * 3), 3, true);
  geometry.setAttribute("guestMask", mask);
  const regions = geometry.getAttribute("_style");
  const indices = new Uint16Array(pos.count * 4);
  const weights = new Float32Array(pos.count * 4);
  const smooth = T.MathUtils.smoothstep;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i);
    // Mark regions in seated bind space, before the player can stand.
    const hair = regions.getY(i);
    const body = (1 - hair) * smooth(y, 0.37, 0.43);
    const dress = body * (1 - smooth(y, 0.985, 1.035)) * (1 - smooth(z, 0.26, 0.31));
    mask.setXYZ(i, dress, hair, body);
    const head = smooth(y, 0.955, 1.085);
    // The scan has fused wrists and knees. Keep all seam duplicates moving
    // together with smooth spatial weights and a short, two-handed toast.
    const arms =
      (1 - smooth(y, 0.65, 0.76)) *
      smooth(z, 0.151, 0.238) *
      (1 - smooth(Math.abs(x), 0.038, 0.107)) *
      (1 - smooth(z, 0.31, 0.37)) *
      smooth(y, 0.425, 0.475);
    const torso = smooth(y, 0.57, 0.77) * (1 - arms);
    indices.set([0, 1, 2, 3], i * 4);
    weights.set([1 - arms - torso, torso * (1 - head), torso * head, arms], i * 4);
  }
  geometry.setAttribute("skinIndex", new T.Uint16BufferAttribute(indices, 4));
  geometry.setAttribute("skinWeight", new T.Float32BufferAttribute(weights, 4));
  const mesh = new T.SkinnedMesh(geometry, palette.material);
  // GLTFLoader keeps Blender shape key names on the source mesh only.
  if (original.morphTargetDictionary) mesh.morphTargetDictionary = original.morphTargetDictionary;
  const root = new T.Bone(),
    spine = new T.Bone(),
    neck = new T.Bone(),
    elbows = new T.Bone();
  spine.position.set(0, 0.67, 0.067);
  neck.position.set(0, 0.368, 0.041);
  elbows.position.set(0, 0.055, 0.132);
  root.add(spine);
  spine.add(neck, elbows);
  mesh.add(root);
  if (shoes) root.add(shoes);
  mesh.bind(new T.Skeleton([root, spine, neck, elbows]));
  // Match the larger head-to-body proportions of the Explorer while keeping the seat anchor.
  neck.scale.set(1.35, 1.53, 1.47);
  const glass = createDrinkCup(false);
  glass.scale.setScalar(0.59);
  glass.position.set(0, -0.127, 0.14);
  glass.visible = true;
  elbows.add(glass);
  return {
    mesh,
    glass,
    applyAppearance(look?: CompanionAppearance, player = false) {
      palette.tint(look, player);
      const influences = mesh.morphTargetInfluences;
      if (!influences) return;
      influences.fill(0);
      const index = mesh.morphTargetDictionary?.[look?.build ?? "regular"];
      if (index !== undefined) influences[index] = 1;
    },
    animate(t: number, toast: number) {
      spine.rotation.x = 0.033 * Math.sin(t * 1.85) + toast * 0.064;
      neck.rotation.set(
        -0.19 + 0.046 * Math.sin(t * 2.65) + toast * 0.06,
        0.14 * Math.sin(t * 1.15),
        0.04 * Math.sin(t),
      );
      elbows.rotation.x = -0.014 - 0.27 * toast;
      glass.rotation.x = -elbows.rotation.x - 0.17 * toast;
    },
    dispose() {
      shoes?.geometry.dispose();
      shoes?.material.dispose();
      geometry.dispose();
      palette.material.dispose();
      mesh.skeleton.dispose();
    },
  };
}
