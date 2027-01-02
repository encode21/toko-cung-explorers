import data from "./wardrobe-catalog.json" with { type: "json" };
export type WardrobeSlot =
  | "top"
  | "bottom"
  | "footwear"
  | "headwear"
  | "hairDecoration"
  | "eyewear"
  | "audio"
  | "neck"
  | "bag"
  | "back"
  | "aura";
export type WardrobeTier = "common" | "uncommon" | "rare" | "epic";
export interface WardrobeItem {
  id: string;
  slot: WardrobeSlot | "set" | "hair" | "expression";
  collection?:
    | "gloomy"
    | "oasis"
    | "forest"
    | "basic-casual"
    | "toko-cung-starter"
    | "mampang-65"
    | "senja"
    | "awan"
    | "lensa"
    | "midnight-comet"
    | "bromo-sunrise"
    | "arsa";
  /** The three preset IDs describe one suit. They aren't separately priced or owned. */
  setOnly?: boolean;
  tier?: WardrobeTier;
  description?: string;
  label: string;
  price: number;
  wing?: boolean;
  auraColor?: string;
  colors?: Record<string, string>;
  preset?: Partial<Record<WardrobeSlot | "hair" | "expression", string>>;
}
export const WARDROBE = data as WardrobeItem[];
export type GarmentSlot = "top" | "bottom" | "footwear";
export function isSeparate(item: WardrobeItem): item is WardrobeItem & { slot: GarmentSlot } {
  return (
    (item.slot === "top" || item.slot === "bottom" || item.slot === "footwear") &&
    (item.collection === "basic-casual" ||
      item.collection === "toko-cung-starter" ||
      item.collection === "mampang-65" ||
      item.collection === "senja" ||
      item.collection === "awan" ||
      item.collection === "lensa")
  );
}

export const SEPARATE_GARMENTS = WARDROBE.filter(isSeparate);

export const SLOT_LABELS: Record<WardrobeItem["slot"], string> = {
  hair: "Gaya rambut",
  top: "Atasan",
  bottom: "Bawahan",
  footwear: "Alas kaki",
  headwear: "Topi & bando",
  hairDecoration: "Hiasan rambut",
  eyewear: "Kacamata",
  audio: "Telinga & audio",
  neck: "Leher",
  bag: "Tas",
  back: "Sayap",
  // Keep the persisted slot name for existing profiles and purchases.
  aura: "Trailing",
  set: "Set outfit",
  expression: "Ekspresi",
};
// Hair and expression persist directly on the avatar.
export const WARDROBE_SLOTS = Object.keys(SLOT_LABELS).filter(
  (s) => s !== "set" && s !== "hair" && s !== "expression",
) as WardrobeSlot[];
export const CROWN_HATS = [
  "explorer-cap",
  "baseball-cap",
  "bucket-hat",
  "beanie",
  "mini-crown",
  "straw-hat",
  "beret",
  "oasis-veil",
];
export function itemOwned(
  item: WardrobeItem,
  owned: readonly string[],
  catalog: readonly WardrobeItem[] = WARDROBE,
) {
  return (
    item.price === 0 ||
    owned.includes(item.id) ||
    (!item.setOnly &&
      !!item.preset &&
      Object.values(item.preset).every(
        (id) =>
          id === "none" ||
          catalog.some((i) => i.id === id && (i.price === 0 || owned.includes(id))),
      ))
  );
}
