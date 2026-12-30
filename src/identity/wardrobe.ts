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
  | "back"
  | "aura";
export type WardrobeTier = "common" | "uncommon" | "rare" | "epic";
export interface WardrobeItem {
  id: string;
  slot: WardrobeSlot | "set" | "hair" | "expression";
  collection?: "gloomy" | "oasis" | "forest";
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
  back: "Tas & sayap",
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
    (!!item.preset &&
      Object.values(item.preset).every(
        (id) =>
          id === "none" ||
          catalog.some((i) => i.id === id && (i.price === 0 || owned.includes(id))),
      ))
  );
}
