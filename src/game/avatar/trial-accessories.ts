import * as T from "three";
import { createAwanGlasses } from "./awan-glasses.ts";
import type { ExplorerAppearance } from "../../identity/explorer.ts";
import type { RenderTier } from "../engine/quality.ts";
import { createWardrobeEffects } from "./wardrobe-effects.ts";

const slots = ["headwear", "hairDecoration", "audio", "eyewear", "neck", "back"] as const;
type Slot = (typeof slots)[number];
type Model = "aether" | "oguri";

// Bind-space measurements in mm. Both head pivots face +Z, but one GLB
// stores its skeleton in metres, the other in Mixamo units. Measure the
// cut, not the animated world box (Oguri's ponytail extends below her waist).
const rigs = {
  aether: {
    head: "mixamorigHead_06",
    chest: "mixamorigSpine2_04",
    unit: 88.6,
    eye: 112,
    nose: 150,
    ear: 93,
    earY: 80,
  },
  oguri: {
    head: "Head_0108",
    chest: "Chest_0106",
    unit: 1000,
    eye: 70,
    nose: 117,
    ear: 78,
    earY: 54,
  },
};
// [socket span, crown height, crown depth, pin depth] by hairstyle.
const crowns = {
  aether: {
    base: [405, 305, 16, 143],
    short: [401, 297, 27, 137],
    illuga: [387, 302, 24, 144],
    senja: [408, 313, 8, 158],
  },
  oguri: {
    base: [306, 213, 17, 110],
    short: [343, 236, 13, 124],
    illuga: [336, 236, 16, 127],
    senja: [348, 240, 4, 136],
  },
} as const;

function fitHead(mount: T.Group, id: Model, slot: Slot, item: string, hair?: string) {
  const { unit, eye, nose, ear, earY } = rigs[id];
  const oguri = id === "oguri";
  const cut =
    hair === "salon-senja"
      ? "senja"
      : hair === "salon-aether-short"
        ? "short"
        : hair === "salon-illuga"
          ? "illuga"
          : "base";
  const [size, top, centerZ, templeZ] = crowns[id][cut];
  function place(y: number, z: number, sx: number, sy = sx, sz = sx) {
    mount.position.set(0, y / unit, z / unit);
    mount.scale.set(sx / unit, sy / unit, sz / unit);
  }
  if (slot === "eyewear") {
    const scale = oguri ? 275 : 349;
    if (item === "gloomy-blush") place(eye - 8, nose - 0.262 * scale, scale);
    else {
      const decorative = item === "star-glasses" || item === "heart-glasses";
      place(
        eye - scale * (decorative ? 0.068 : 0.024),
        nose - 0.319 * scale,
        scale,
        scale * 0.9,
        scale,
      );
    }
  } else if (slot === "hairDecoration") {
    // Set the pivot at the pin's contact point and turn it with the temple.
    const scale = size * 0.88;
    const pinDepth = item === "hair-bow" ? 0.256 : item === "star-clip" ? 0.28 : 0.305;
    const pivot = new T.Vector3(-0.225, 0.25, pinDepth);
    mount.rotation.y = -0.58;
    mount.rotation.x = -0.25;
    mount.scale.setScalar(scale / unit);
    mount.position
      .set(-size * 0.2, eye + size * 0.215, templeZ + 5)
      .divideScalar(unit)
      .sub(pivot.multiplyScalar(scale / unit).applyQuaternion(mount.quaternion));
  } else if (slot === "audio" && item !== "headphones") {
    const scale = ear / (item === "earrings" ? 0.418 : 0.37);
    place(earY, oguri ? 44 : 49, scale, scale * 1.25, scale);
  } else if (item === "mini-crown" || item === "halo") {
    place(top - size * 0.56, centerZ, size);
  } else if (item.endsWith("-band") || item === "devil-horns" || item === "headphones") {
    const height = item === "headphones" ? 0.55 : 0.535;
    const y = item === "headphones" ? earY : eye - size * 0.07;
    const width = item === "headphones" ? 0.91 : 0.945;
    const bandTop = cut === "short" ? top - 15 : top + 3;
    const arch = item === "headphones" ? (oguri && cut === "base" ? 23 : 14) : 0;
    place(y, centerZ, size * width, (bandTop + arch - y) / height, size);
  } else if (item.endsWith("-crown")) {
    place(top - size * 0.55, centerZ, size, size, size * 1.06);
  } else {
    // Clear the swept fringe and keep the crown above the ponytail tie.
    const cap = item === "explorer-cap" || item === "baseball-cap";
    const scale = size * 1.08;
    const lift = cut === "base" ? (oguri ? 15 : 0) : cap ? 12 : 5;
    // Aether Short sweeps back and outwards beside the upper brim.
    const flare =
      cut === "short" ? (item === "bucket-hat" || item === "straw-hat" ? 1.15 : 1.08) : 1;
    const depth = cap ? 1.21 : item === "beanie" ? 1.18 : 1.12;
    place(
      top + lift - scale * (item === "beanie" ? 0.44 : 0.49),
      centerZ + (cap ? 7 : 0),
      scale * flare,
      scale,
      scale * depth,
    );
    if (cut === "short") mount.position.x = -7 / unit;
  }
}

function fitChest(mount: T.Group, id: Model, look: ExplorerAppearance, collar = false) {
  const { unit } = rigs[id];
  const oguri = id === "oguri";
  // Scale the chest socket with the jacket. trial-proportions widens
  // the skin in bind space, independently of the underlying joint.
  const width = {
    regular: 1,
    slim: oguri ? 0.832 : 0.88,
    heavy: oguri ? 1.31 : 1.17,
    muscular: oguri ? 1.08 : 1.22,
  }[look.build];
  const scale = oguri ? 585 : 635;
  const height = (oguri ? 91 : 125) + (collar ? 0 : 10);
  const sy = scale * (collar ? 0.83 : 0.93);
  const sx = scale * width * (collar ? 0.87 : 0.95);
  const sz = scale * (1 + (width - 1) * 0.9) * (oguri ? 0.91 : 0.89);
  mount.scale.set(sx, sy, sz).divideScalar(unit);
  // Keep the knot against the collar as the pendant follows the chest.
  const knot = collar && look.neck === "bow-tie";
  const front = collar ? (knot ? (oguri ? -40 : -22) : 0) : -9;
  mount.position.set(0, height - sy * 1.63, front).divideScalar(unit);
}

// Local accessories are built with the outfit or directly on the head.
// Only the rigid socket items need the older equipment file.
export function needsAccessorySource(look: ExplorerAppearance) {
  return slots.some((slot) => {
    const key = look[slot];
    return (
      key !== "none" && key !== "awan-scarf" && key !== "lensa-necklace" && key !== "awan-eyewear"
    );
  });
}

export function createTrialAccessories(
  scene: T.Object3D,
  id: Model,
  source: T.Object3D | null,
  look: ExplorerAppearance,
  hair?: string,
) {
  const head = scene.getObjectByName(rigs[id].head);
  const chest = scene.getObjectByName(rigs[id].chest);
  const mounts: T.Group[] = [];
  const materials = new Map<T.Material, T.Material>();
  function dye(base: T.Material) {
    const cached = materials.get(base);
    if (cached) return cached;
    const copy = base.clone();
    if (copy instanceof T.MeshStandardMaterial || copy instanceof T.MeshBasicMaterial) {
      const color = look.colors[(copy.userData["dye"] ?? copy.name) as keyof typeof look.colors];
      if (color) copy.color.set(color);
      if (copy instanceof T.MeshStandardMaterial)
        copy.emissive
          .copy(copy.color)
          .multiplyScalar(copy.name === "glow" || copy.name === "WingGlow" ? 0.96 : 0.12);
    }
    materials.set(base, copy);
    return copy;
  }
  // An isolated effects root keeps set motes and the owned motion trail
  // working even with an empty backpack slot.
  const frame = new T.Group();
  frame.name = "VisualAge";
  fitChest(frame, id, look);
  chest?.add(frame);
  mounts.push(frame);
  let back: T.Object3D | undefined;
  const glasses = head && look.eyewear === "awan-eyewear" ? createAwanGlasses(id) : undefined;
  if (glasses) head?.add(glasses);
  for (const slot of slots) {
    if (slot === "eyewear" && glasses) continue;
    const key = look[slot];
    // Necklaces, scarves and bags are skinned in SharedOutfit. Never mount
    // a second, rigid scarf when the accessory layer is also requested.
    if (key === "none" || key === "awan-scarf" || key === "lensa-necklace") continue;
    const template = source
      ?.getObjectByName("Socket_" + slot)
      ?.children.find((child) => child.name === key);
    if (!template) continue;
    // The published V4 equipment is rigid. Reuse its geometry, textures
    // and hinge hierarchy, and give this wearer private dye materials.
    const item = template.clone(true);
    item.visible = true;
    item.traverse((node) => {
      if (!(node instanceof T.Mesh)) return;
      node.material = Array.isArray(node.material) ? node.material.map(dye) : dye(node.material);
    });
    const mount = new T.Group();
    mount.name = "Socket_" + slot;
    mount.add(item);
    if (slot === "back") {
      back = item;
      frame.add(mount);
    } else {
      mounts.push(mount);
      if (slot === "neck") {
        fitChest(mount, id, look, true);
        chest?.add(mount);
      } else {
        fitHead(mount, id, slot, key, hair);
        head?.add(mount);
      }
    }
  }
  const effects = createWardrobeEffects(frame);
  effects.apply(back, look, false);
  return Object.assign(
    () => {
      effects.dispose();
      glasses?.removeFromParent();
      glasses?.geometry.dispose();
      glasses?.material.dispose();
      for (const mount of mounts) mount.removeFromParent();
      for (const material of materials.values()) material.dispose();
    },
    {
      update(dt: number, tier: RenderTier = "MEDIUM", stepping = false, preview = false) {
        effects.update(dt, tier, stepping, preview);
      },
    },
  );
}
