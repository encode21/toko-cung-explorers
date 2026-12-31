import { DEFAULT_EXPLORER, type ExplorerAppearance } from "./explorer.ts";
import type { WardrobeItem } from "./wardrobe.ts";

// Only an absent outfit is a first visit. An explicit pair of Explorer hat
// and bag must survive dressing, saving and viewing another player.
export function sharedLook(look?: ExplorerAppearance): ExplorerAppearance {
  return look ?? { ...DEFAULT_EXPLORER, headwear: "none", back: "none" };
}

const garments = ["top", "bottom", "footwear"] as const;
const dyes = ["jacket", "trim", "pants", "hem", "shoes", "laces"] as const;

export function hasTrialOutfit(look: ExplorerAppearance) {
  return (
    garments.some((slot) => look[slot] !== DEFAULT_EXPLORER[slot]) ||
    dyes.some((key) => look.colors[key] !== DEFAULT_EXPLORER.colors[key])
  );
}

// The unedited starter slots represent the GLB's built-in costume. Picking
// a starter garment explicitly dresses the character in the catalog palette.
// This uses ordinary, editable dyes, without introducing new ownership IDs.
export function dressStarter(look: ExplorerAppearance, item: WardrobeItem): ExplorerAppearance {
  if (hasTrialOutfit(look) || !(item.preset?.top || garments.some((slot) => slot === item.slot)))
    return look;
  return {
    ...look,
    colors: {
      ...look.colors,
      jacket: "#c12b39",
      trim: "#ffd47d",
      pants: "#344969",
      shoes: "#584033",
      laces: "#fedba2",
    },
  };
}

export function restoreCostume(look: ExplorerAppearance): ExplorerAppearance {
  const colors = { ...look.colors };
  for (const key of dyes) colors[key] = DEFAULT_EXPLORER.colors[key];
  return {
    ...look,
    top: DEFAULT_EXPLORER.top,
    bottom: DEFAULT_EXPLORER.bottom,
    footwear: DEFAULT_EXPLORER.footwear,
    colors,
  };
}

export function starterGarments(look: ExplorerAppearance) {
  return garments.every((slot) => look[slot] === DEFAULT_EXPLORER[slot]);
}
