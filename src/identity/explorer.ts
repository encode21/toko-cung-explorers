import { incompatibleGarment } from "./garment-variants.ts";
import {
  WARDROBE,
  WARDROBE_SLOTS,
  CROWN_HATS,
  SEPARATE_GARMENTS,
  isSeparate,
  type WardrobeSlot,
} from "./wardrobe.ts";
const fullSuits = WARDROBE.flatMap((item) => (item.setOnly && item.preset ? [item.preset] : []));
// Mesh IDs available on the original Explorer rig. New garments bind to Aether and Oguri.
export const EXPLORER_ITEMS = Object.fromEntries(
  WARDROBE_SLOTS.map((slot) => [
    slot,
    [
      ...WARDROBE.filter((i) => i.slot === slot && !isSeparate(i)).map((i) => ({
        id: i.id,
        label: i.label,
      })),
      ...(["top", "bottom", "footwear"].includes(slot) ? [] : [{ id: "none", label: "Tanpa" }]),
    ],
  ]),
) as Record<WardrobeSlot, { id: string; label: string }[]>;
export const EXPLORER_GENDERS = [
  { id: "male", label: "Pria" },
  { id: "female", label: "Wanita" },
] as const;
export const EXPLORER_AGES = [
  { id: "child", label: "Anak-anak" },
  { id: "adult", label: "Dewasa" },
] as const;
export const EXPLORER_BUILDS = [
  { id: "regular", label: "Sedang" },
  { id: "slim", label: "Kurus" },
  { id: "heavy", label: "Gemuk" },
  { id: "muscular", label: "Berotot" },
] as const;
export type ExplorerSlot = WardrobeSlot;
export type ExplorerAppearance = {
  version: 2;
  gender: (typeof EXPLORER_GENDERS)[number]["id"];
  age: (typeof EXPLORER_AGES)[number]["id"];
  build: (typeof EXPLORER_BUILDS)[number]["id"];
  colors: Record<
    | "skin"
    | "hair"
    | "jacket"
    | "trim"
    | "pants"
    | "shoes"
    | "backpack"
    | "hem"
    | "laces"
    | "accessory"
    | "glow",
    string
  >;
} & Record<ExplorerSlot, string>;
export const DEFAULT_EXPLORER: ExplorerAppearance = {
  version: 2,
  gender: "male",
  age: "adult",
  build: "regular",
  top: "explorer-jacket",
  bottom: "jeans",
  footwear: "boots",
  hairDecoration: "none",
  neck: "none",
  bag: "none",
  headwear: "explorer-cap",
  eyewear: "none",
  audio: "none",
  back: "explorer-pack",
  aura: "none",
  colors: {
    skin: "#c88a5f",
    hair: "#302720",
    jacket: "#b92025",
    trim: "#c0a062",
    pants: "#384947",
    shoes: "#42352d",
    backpack: "#687b61",
    hem: "#f4d494",
    laces: "#ffffff",
    accessory: "#efb555",
    glow: "#6de1ff",
  },
};
export function normalizeExplorer(raw: unknown): ExplorerAppearance {
  const r = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const result = { ...DEFAULT_EXPLORER, colors: { ...DEFAULT_EXPLORER.colors } };
  if (r["version"] !== 1 && r["version"] !== 2) return result;
  for (const slot of Object.keys(EXPLORER_ITEMS) as ExplorerSlot[]) {
    const id = r[slot];
    if (EXPLORER_ITEMS[slot].some((item) => item.id === id)) Object.assign(result, { [slot]: id });
  }
  for (const item of SEPARATE_GARMENTS) {
    if (r[item.slot] === item.id) result[item.slot] = item.id;
  }
  // Set-only components have no individual catalog entries. Accept them only as a unit.
  for (const preset of fullSuits) {
    if (Object.entries(preset).every(([slot, id]) => r[slot] === id)) {
      Object.assign(result, preset);
      break;
    }
  }
  for (const [key, options] of [
    ["gender", EXPLORER_GENDERS],
    ["age", EXPLORER_AGES],
    ["build", EXPLORER_BUILDS],
  ] as const) {
    if (options.some((option) => option.id === r[key])) Object.assign(result, { [key]: r[key] });
  }
  // Never forward stale pieces after a model switch, including remote and device presets.
  for (const slot of ["top", "bottom", "footwear"] as const) {
    if (incompatibleGarment(result[slot], result.gender)) result[slot] = DEFAULT_EXPLORER[slot];
  }
  const colors = r["colors"];
  if (colors && typeof colors === "object")
    for (const key of Object.keys(result.colors) as (keyof ExplorerAppearance["colors"])[]) {
      const value = (colors as Record<string, unknown>)[key];
      if (typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value))
        result.colors[key] = value.toLowerCase();
    }
  // Headphone band occupies the crown. Selecting headphones removes either cap.
  if (result.audio === "headphones") result.headwear = "none";
  if (CROWN_HATS.includes(result.headwear)) result.hairDecoration = "none";
  return result;
}
export function equipExplorer(appearance: ExplorerAppearance, slot: ExplorerSlot, id: string) {
  if (incompatibleGarment(id, appearance.gender)) return appearance;
  const tint =
    id !== appearance[slot]
      ? WARDROBE.find((item) => item.id === id && item.slot === slot)?.colors
      : undefined;
  return normalizeExplorer({
    ...appearance,
    [slot]: id,
    ...(tint ? { colors: { ...appearance.colors, ...tint } } : {}),
    ...(slot === "headwear" && id !== "none"
      ? { audio: appearance.audio === "headphones" ? "none" : appearance.audio }
      : {}),
    ...(slot === "hairDecoration" && id !== "none" && CROWN_HATS.includes(appearance.headwear)
      ? { headwear: "none" }
      : {}),
  });
}
