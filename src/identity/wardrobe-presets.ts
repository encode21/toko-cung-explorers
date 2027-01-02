import { compatibleLook, incompatibleGarment } from "./garment-variants.ts";
import { normalizeAvatar } from "./avatar.ts";
import type { Outfit } from "./outfit.ts";
import { hasSet } from "./player-wardrobe.ts";
import { itemOwned, WARDROBE_SLOTS, type WardrobeItem } from "./wardrobe.ts";

export const presetSlots = [1, 2, 3] as const;
export type PresetSlot = (typeof presetSlots)[number];
export type Presets = { active: PresetSlot; slots: Partial<Record<PresetSlot, Outfit>> };

const key = (id: string) => "toko-cung:wardrobe-presets:v1:" + id;

// Existing device slots can be opened and saved to an empty account slot.
// An older browser copy must never replace an account preset.
export function readPresets(account: string, saved?: Presets): Presets {
  let local: Presets | undefined;
  try {
    local = JSON.parse(window.localStorage.getItem(key(account)) ?? "null");
  } catch {
    // The account remains usable when storage is disabled or a local copy is corrupt.
  }
  const result: Presets = { active: 1, slots: {} };
  // Before the first account save, keep the device’s last equipped slot selected.
  const active = saved?.slots[saved.active] ? saved.active : local?.active;
  for (const slot of presetSlots) {
    if (active === slot) result.active = slot;
    const { explorer, hair, expression } = normalizeAvatar(
      saved?.slots[slot] ?? local?.slots?.[slot],
    );
    if (explorer) result.slots[slot] = { explorer, hair, expression };
  }
  return result;
}

function compatibleOutfit(look: Outfit) {
  return compatibleLook(look.explorer) && !incompatibleGarment(look.hair, look.explorer.gender);
}

// Only for servers which have not yet enabled account presets.
export function writePreset(account: string, slot: PresetSlot, look: Outfit) {
  if (!compatibleOutfit(look)) return false;
  const { slots } = readPresets(account);
  slots[slot] = { explorer: look.explorer, hair: look.hair, expression: look.expression };
  try {
    window.localStorage.setItem(key(account), JSON.stringify({ active: slot, slots }));
    return true;
  } catch {
    return false;
  }
}

// A stored ID is not proof of ownership. Check again against the current
// account's server snapshot, even when returning to a previously used slot.
export function canWear(look: Outfit, catalog: readonly WardrobeItem[], owned: readonly string[]) {
  if (!compatibleOutfit(look)) return false;
  const suit = catalog.find((item) => item.setOnly && hasSet(look.explorer, item));
  function allowed(id: string, slot: WardrobeItem["slot"]) {
    if (suit && (slot === "top" || slot === "bottom" || slot === "footwear"))
      return owned.includes(suit.id);
    const item = catalog.find((i) => i.id === id && i.slot === slot);
    return !!item && itemOwned(item, owned, catalog);
  }
  return (
    (!look.hair.startsWith("salon-") || allowed(look.hair, "hair")) &&
    (!look.expression.startsWith("face-") || allowed(look.expression, "expression")) &&
    WARDROBE_SLOTS.every(
      (slot) => look.explorer[slot] === "none" || allowed(look.explorer[slot], slot),
    )
  );
}
