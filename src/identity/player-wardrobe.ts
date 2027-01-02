import { DEFAULT_AVATAR, type AvatarConfig } from "./avatar.ts";
import { DEFAULT_EXPLORER, type ExplorerAppearance } from "./explorer.ts";
import { canWear, isMaleCut } from "./garment-variants.ts";
import type { Outfit } from "./outfit.ts";
import { WARDROBE, SEPARATE_GARMENTS, isSeparate, type WardrobeItem } from "./wardrobe.ts";
export { isSeparate } from "./wardrobe.ts";
export { isMaleCut, maleCuts } from "./garment-variants.ts";

// Keep the server catalog intact for receipts, ownership of bundle parts and NPCs.
// Styles in this list have a fit on both public models.
export const fittedCuts = [
  "salon-illuga",
  "salon-aether-short",
  "salon-senja",
  "salon-awan",
  "salon-lensa",
] as const;
export function isFittedCut(id?: string): id is (typeof fittedCuts)[number] {
  return fittedCuts.some((style) => style === id);
}

const wings = new Set(WARDROBE.filter((item) => item.wing).map((item) => item.id));
const sets = WARDROBE.filter(
  (item) =>
    item.slot === "set" &&
    (item.setOnly || ["set-gloomy", "set-oasis", "set-forest"].includes(item.id)),
);
// The crossbody bag has its own slot. Wings still use the legacy back slot.
const accessories = {
  eyewear: new Set(["awan-eyewear"]),
  neck: new Set(["awan-scarf", "lensa-necklace"]),
  bag: new Set(["awan-bag", "lensa-bag"]),
  back: wings,
};
type AccessorySlot = keyof typeof accessories;
function fittedAccessory(slot: AccessorySlot, id: string) {
  return accessories[slot].has(id) ? id : "none";
}

export function isPlayerAccessory(
  item: WardrobeItem,
): item is WardrobeItem & { slot: AccessorySlot | "aura" } {
  return (
    item.slot === "aura" ||
    (Object.hasOwn(accessories, item.slot) && accessories[item.slot as AccessorySlot].has(item.id))
  );
}

export function isPlayerItem(item: WardrobeItem) {
  return (
    isSeparate(item) ||
    isPlayerAccessory(item) ||
    (item.slot === "hair" && (isFittedCut(item.id) || isMaleCut(item.id))) ||
    (item.slot === "set" && sets.some((set) => set.id === item.id))
  );
}

const localItems = new Map(WARDROBE.map((item) => [item.id, item]));

export function isPlayerItemFor(item: WardrobeItem, gender: ExplorerAppearance["gender"]) {
  const local = localItems.get(item.id);
  if (!local || item.slot !== local.slot || !isPlayerItem(local)) return false;
  if (isSeparate(local) || local.slot === "set" || isMaleCut(local.id))
    return canWear(local.id, gender);
  return true;
}

export function hasSet(look: ExplorerAppearance, set: WardrobeItem) {
  return (
    !!set.preset &&
    canWear(set.id, look.gender) &&
    look.top === set.preset.top &&
    look.bottom === set.preset.bottom &&
    look.footwear === set.preset.footwear
  );
}

// Clearing a set restores the neutral shirt, trousers and shoes on either rig.
// A bundle's legacy hairstyle, expression and decorations never replace the GLB head.
export function changeSet(look: ExplorerAppearance, set?: WardrobeItem): ExplorerAppearance {
  if (set) {
    if (set.slot !== "set" || !isPlayerItemFor(set, look.gender)) return look;
    set = localItems.get(set.id);
  }
  const { top, bottom, footwear } = set?.preset ?? DEFAULT_EXPLORER;
  const { skin, hair, glow, backpack } = { ...DEFAULT_EXPLORER.colors, ...look.colors };
  return {
    ...DEFAULT_EXPLORER,
    headwear: "none",
    eyewear: fittedAccessory("eyewear", look.eyewear),
    neck: fittedAccessory("neck", look.neck),
    bag: fittedAccessory("bag", look.bag),
    back: fittedAccessory("back", look.back),
    age: look.age,
    gender: look.gender,
    build: look.build,
    aura: look.aura,
    top: top ?? DEFAULT_EXPLORER.top,
    bottom: bottom ?? DEFAULT_EXPLORER.bottom,
    footwear: footwear ?? DEFAULT_EXPLORER.footwear,
    colors: { ...DEFAULT_EXPLORER.colors, ...set?.colors, skin, hair, glow, backpack },
  };
}

function separateLook(look: ExplorerAppearance) {
  // A full set, including any old costume, must never leave a loose piece behind.
  const result = changeSet(look);
  for (const { id, slot } of SEPARATE_GARMENTS) {
    if (look[slot] === id && canWear(id, look.gender)) result[slot] = id;
  }
  return result;
}

export function changePiece(look: ExplorerAppearance, item: WardrobeItem, remove = false) {
  if (
    !isSeparate(item) ||
    !isPlayerItemFor(item, look.gender) ||
    (remove && look[item.slot] !== item.id)
  )
    return look;
  const next = separateLook(look);
  next[item.slot] = remove ? DEFAULT_EXPLORER[item.slot] : item.id;
  return next;
}

export function playerLook(
  look?: ExplorerAppearance,
  skin = DEFAULT_AVATAR.skin,
  gender = look?.gender ?? DEFAULT_EXPLORER.gender,
) {
  if (!look)
    return changeSet({ ...DEFAULT_EXPLORER, gender, colors: { ...DEFAULT_EXPLORER.colors, skin } });
  const active = look.gender === gender ? look : { ...look, gender };
  const set = sets.find((item) => hasSet(active, item));
  return set ? changeSet(active, set) : separateLook(active);
}

export function playerOutfit(
  avatar?: Pick<AvatarConfig, "explorer" | "hair"> & { skin?: string },
  gender?: ExplorerAppearance["gender"],
): Outfit {
  const explorer = playerLook(avatar?.explorer, avatar?.skin, gender);
  const hair =
    isFittedCut(avatar?.hair) || (isMaleCut(avatar?.hair) && canWear(avatar.hair, explorer.gender))
      ? avatar.hair
      : DEFAULT_AVATAR.hair;
  if (hair === DEFAULT_AVATAR.hair) explorer.colors.hair = DEFAULT_EXPLORER.colors.hair;
  return { explorer, hair, expression: DEFAULT_AVATAR.expression };
}
