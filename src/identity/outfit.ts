import { incompatibleGarment } from "./garment-variants.ts";
import { DEFAULT_AVATAR, type HairStyle, type Expression } from "./avatar.ts";
import { DEFAULT_EXPLORER, normalizeExplorer, type ExplorerAppearance } from "./explorer.ts";
import { CROWN_HATS, type WardrobeItem, type WardrobeSlot } from "./wardrobe.ts";

// The Explorer slots and the two identity fields always travel together
// in a fitting. Presets never overwrite age, build, skin or motion trails.
export type Outfit = { explorer: ExplorerAppearance; hair: HairStyle; expression: Expression };

export function wearSet(before: Outfit, item: WardrobeItem): Outfit {
  if (incompatibleGarment(item.id, before.explorer.gender)) return before;
  const { hair, expression, ...clothes } = item.preset!;
  const clearHat = hair && !clothes.headwear && CROWN_HATS.includes(before.explorer.headwear);
  return {
    hair: (hair as HairStyle | undefined) ?? before.hair,
    expression: (expression as Expression | undefined) ?? before.expression,
    explorer: normalizeExplorer({
      ...before.explorer,
      ...clothes,
      ...(clearHat ? { headwear: "none" } : {}),
      colors: { ...before.explorer.colors, ...item.colors },
    }),
  };
}

export function wearingSet(current: Outfit, item: WardrobeItem) {
  return Object.entries(item.preset!).every(
    ([slot, id]) =>
      (slot === "hair" || slot === "expression"
        ? current[slot]
        : current.explorer[slot as WardrobeSlot]) === id,
  );
}

export function takeOffSet(current: Outfit, item: WardrobeItem, previous?: Outfit): Outfit {
  const { hair, expression, ...clothes } = item.preset!;
  const explorer = { ...current.explorer, colors: { ...current.explorer.colors } };
  const restore = previous?.explorer ?? DEFAULT_EXPLORER;
  for (const key of Object.keys(clothes) as WardrobeSlot[]) explorer[key] = restore[key];
  for (const key of Object.keys(item.colors ?? {}) as (keyof ExplorerAppearance["colors"])[])
    explorer.colors[key] = restore.colors[key];
  if (hair && previous && !clothes.headwear) explorer.headwear = restore.headwear;
  return {
    hair: hair ? (previous?.hair ?? DEFAULT_AVATAR.hair) : current.hair,
    expression: expression
      ? (previous?.expression ?? DEFAULT_AVATAR.expression)
      : current.expression,
    explorer: normalizeExplorer(explorer),
  };
}

// The dress appears as one choice in the offer. Its top and skirt keep
// independent ownership, pricing, and closet controls.
export function outfitPieces(parts: WardrobeItem[]) {
  const skirt = parts.find((p) => p.id === "forest-skirt");
  const pair = skirt && parts.some((p) => p.id === "forest-dress");
  return parts
    .filter((p) => !pair || p !== skirt)
    .map((p) =>
      p.id === "forest-dress" && pair
        ? { ...p, label: "Gaun Anak Hutan", icon: "forest-gown", items: [p, skirt] }
        : { ...p, icon: p.id, items: [p] },
    );
}
