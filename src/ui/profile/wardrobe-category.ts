import type { WardrobeItem } from "@/identity/wardrobe";

// Group filters only. A hat and a hair clip still own separate equipment slots.
export const categories = [
  { id: "all", label: "Semua" },
  { id: "hair", label: "Gaya rambut" },
  { id: "set", label: "Set outfit" },
  { id: "top", label: "Atasan" },
  { id: "bottom", label: "Bawahan" },
  { id: "footwear", label: "Alas kaki" },
  { id: "headwear", label: "Topi & hiasan" },
  { id: "accessories", label: "Aksesori" },
  { id: "bag", label: "Tas" },
  { id: "back", label: "Sayap" },
  { id: "aura", label: "Jejak" },
  { id: "expression", label: "Ekspresi" },
] as const;

export type WardrobeCategory = (typeof categories)[number]["id"];

export function categoryMatches(category: WardrobeCategory, slot: WardrobeItem["slot"]) {
  if (category === "all") return true;
  if (category === "headwear") return slot === "headwear" || slot === "hairDecoration";
  if (category === "accessories") return slot === "eyewear" || slot === "audio" || slot === "neck";
  return category === slot;
}
