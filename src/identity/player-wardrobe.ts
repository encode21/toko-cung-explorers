import { DEFAULT_AVATAR, type AvatarConfig } from "./avatar.ts";
import { DEFAULT_EXPLORER, type ExplorerAppearance } from "./explorer.ts";
import type { Outfit } from "./outfit.ts";
import { WARDROBE, SEPARATE_GARMENTS, isSeparate, type WardrobeItem } from "./wardrobe.ts";
export { isSeparate } from "./wardrobe.ts";

// Keep the server catalog intact for receipts, ownership of bundle parts and NPCs.
// Only styles fitted to both public models can be equipped by players.
export const fittedCuts = ["salon-illuga", "salon-aether-short", "salon-senja"] as const;
export function isFittedCut(id?: string): id is (typeof fittedCuts)[number] {
  return fittedCuts.some((style) => style === id);
}

const wings = new Set(WARDROBE.filter((item) => item.wing).map((item) => item.id));
const sets = WARDROBE.filter(
  (item) =>
    item.slot === "set" &&
    (item.setOnly || ["set-gloomy", "set-oasis", "set-forest"].includes(item.id)),
);
export function isPlayerItem(item: WardrobeItem) {
  return (
    isSeparate(item) ||
    item.slot === "aura" ||
    (item.slot === "back" && wings.has(item.id)) ||
    (item.slot === "hair" && isFittedCut(item.id)) ||
    (item.slot === "set" && sets.some((set) => set.id === item.id))
  );
}

export function hasSet(look: ExplorerAppearance, set: WardrobeItem) {
  return (
    !!set.preset &&
    look.top === set.preset.top &&
    look.bottom === set.preset.bottom &&
    look.footwear === set.preset.footwear
  );
}

// Rebuild from a neutral costume when switching to or removing a complete set.
// A bundle's legacy hairstyle, expression and decorations never replace the GLB head.
export function changeSet(look: ExplorerAppearance, set?: WardrobeItem): ExplorerAppearance {
  const { top, bottom, footwear } = set?.preset ?? DEFAULT_EXPLORER;
  const { skin, hair, glow, backpack } = { ...DEFAULT_EXPLORER.colors, ...look.colors };
  return {
    ...DEFAULT_EXPLORER,
    headwear: "none",
    back: wings.has(look.back) ? look.back : "none",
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
    if (look[slot] === id) result[slot] = id;
  }
  return result;
}

export function changePiece(look: ExplorerAppearance, item: WardrobeItem, remove = false) {
  if (!isSeparate(item) || (remove && look[item.slot] !== item.id)) return look;
  const next = separateLook(look);
  next[item.slot] = remove ? DEFAULT_EXPLORER[item.slot] : item.id;
  return next;
}

export function playerLook(look?: ExplorerAppearance, skin = DEFAULT_AVATAR.skin) {
  if (!look)
    return changeSet({ ...DEFAULT_EXPLORER, colors: { ...DEFAULT_EXPLORER.colors, skin } });
  const set = sets.find((item) => hasSet(look, item));
  return set ? changeSet(look, set) : separateLook(look);
}

export function playerOutfit(
  avatar?: Pick<AvatarConfig, "explorer" | "hair"> & { skin?: string },
): Outfit {
  const explorer = playerLook(avatar?.explorer, avatar?.skin);
  const hair = isFittedCut(avatar?.hair) ? avatar.hair : DEFAULT_AVATAR.hair;
  if (hair === DEFAULT_AVATAR.hair) explorer.colors.hair = DEFAULT_EXPLORER.colors.hair;
  return { explorer, hair, expression: DEFAULT_AVATAR.expression };
}
