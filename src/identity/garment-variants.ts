import type { ExplorerAppearance } from "./explorer.ts";
import { WARDROBE, type GarmentSlot } from "./wardrobe.ts";

export type GarmentVariant = "MALE" | "FEMALE" | "UNISEX";
type Gender = ExplorerAppearance["gender"];
type Clothing = Pick<ExplorerAppearance, GarmentSlot | "gender">;
const slots = ["top", "bottom", "footwear"] as const;

// The server sells IDs, never a second SKU per cut. This is the local asset
// manifest, independent of prices, owned items and retired NPC cosmetics.
const paired = ["MALE", "FEMALE"] as const;
const imported = ["FEMALE"] as const;
const variants = new Map<string, readonly GarmentVariant[]>();
const singles = new Map<string, GarmentSlot>();
const sets = new Map<string, Pick<Clothing, GarmentSlot>>();

// These stand-alone meshes fit only the male head. Keep legacy salon fits unisex.
export const maleCuts = [
  "salon-midnight-shag",
  "salon-chestnut-curtains",
  "salon-silver-crop",
  "salon-copper-wolf-cut",
  "salon-teal-top-knot",
  "salon-champagne-quiff",
  "salon-bara-pendek",
  "salon-surya",
] as const;
for (const id of maleCuts) variants.set(id, ["MALE"]);
export function isMaleCut(id?: string): id is (typeof maleCuts)[number] {
  return maleCuts.some((style) => style === id);
}

function piece(id: string, slot: GarmentSlot, cuts: readonly GarmentVariant[]) {
  singles.set(id, slot);
  variants.set(id, cuts);
}
piece("explorer-jacket", "top", paired);
piece("jeans", "bottom", paired);
piece("boots", "footwear", paired);
for (const slot of slots) {
  piece("basic-casual-" + slot, slot, paired);
  piece("toko-cung-starter-" + slot, slot, paired);
  piece("mampang-65-" + slot, slot, paired);
  piece("senja-" + slot, slot, imported);
  piece("awan-" + slot, slot, imported);
  piece("lensa-" + slot, slot, imported);
}

function suit(id: string, cuts: readonly GarmentVariant[]) {
  const parts = WARDROBE.find((item) => item.slot === "set" && item.id === id)?.preset;
  if (!parts?.top || !parts.bottom || !parts.footwear) throw new Error("Missing set " + id);
  sets.set(id, { top: parts.top, bottom: parts.bottom, footwear: parts.footwear });
  variants.set(id, cuts);
  for (const slot of slots) variants.set(parts[slot]!, cuts);
}
suit("set-midnight-comet", paired);
suit("set-bromo-sunrise", paired);
suit("set-arsa", ["MALE"]);
suit("set-gloomy", ["UNISEX"]);
suit("set-oasis", imported);
suit("set-forest", imported);
// Ownership alias for the same dress in old receipts.
variants.set("set-oasis-dress", imported);

export function garmentVariant(id: string, gender: Gender): GarmentVariant | undefined {
  const cuts = variants.get(id);
  if (!cuts || (gender !== "male" && gender !== "female")) return;
  const specific = gender === "male" ? "MALE" : "FEMALE";
  if (cuts.includes(specific)) return specific;
  return cuts.includes("UNISEX") ? "UNISEX" : undefined;
}

export function canWear(id: string, gender: Gender, requested?: GarmentVariant) {
  const resolved = garmentVariant(id, gender);
  return resolved !== undefined && (requested === undefined || resolved === requested);
}

// Older NPC costumes are still decoded by the legacy explorer editor.
// The player wardrobe and gateway require an explicitly registered variant.
export function incompatibleGarment(id: string, gender: Gender) {
  return variants.has(id) && !canWear(id, gender);
}

// Authoritative rig takes precedence over stale profile gender during a
// local model switch or while another player's profile is being refreshed.
export function compatibleLook(look: Clothing, gender = look.gender) {
  if (slots.every((slot) => singles.get(look[slot]) === slot && canWear(look[slot], gender)))
    return true;
  for (const [id, preset] of sets) {
    if (canWear(id, gender) && slots.every((slot) => look[slot] === preset[slot])) return true;
  }
  return false;
}
