import { incompatibleGarment } from "./garment-variants.ts";
import { WARDROBE } from "./wardrobe.ts";
import { normalizeExplorer, type ExplorerAppearance } from "./explorer.ts";
import { normalizeEquipment, type EquippedCosmetics } from "./cosmetics.ts";
/** Shared V2 appearance configuration. Existing saved profiles remain valid. */
export type HairStyle =
  | "short"
  | "spiky"
  | "bob"
  | "buns"
  | "cap"
  | "buzz"
  | "sidepart"
  | "ponytail"
  | "hijab"
  | "twintails"
  | "waves"
  | "braids"
  | "curtains"
  | "pixie"
  | "curls"
  | "hime"
  | "topknot"
  | "sidetail"
  | `salon-${string}`;
export type Expression =
  "smile" | "grin" | "wink" | "calm" | "face-gloomy" | "face-oasis" | "face-forest";
export type OutfitId = "casual" | "smart" | "cashier" | "warehouse" | "driver";
export type Accessory = "none" | "glasses" | "headset" | "scarf";

export interface AvatarConfig {
  /** NPC-only detailing; never accepted from saved player appearance. */
  mascot?: "ko-asu" | "koko-cung";
  /** NPC-only, like `mascot`. */
  uniform?: "police";
  explorer?: ExplorerAppearance;
  equipped?: EquippedCosmetics;
  hair: HairStyle;
  hairColor: string;
  /** Optional explicit sRGB tint. Legacy profiles derive no brow color from hair. */
  browColor?: string;
  skin: string;
  expression: Expression;
  outfit: OutfitId;
  outfitColor: string;
  accessory: Accessory;
  /** Optional garment palette; old saved profiles remain compatible. */
  pantsColor?: string;
  shoesColor?: string;
}

export const HAIR_STYLES: { id: HairStyle; label: string }[] = [
  { id: "short", label: "Pendek" },
  { id: "spiky", label: "Jabrik" },
  { id: "bob", label: "Bob" },
  { id: "buns", label: "Cepol" },
  { id: "cap", label: "Topi" },
  { id: "buzz", label: "Cepak" },
  { id: "sidepart", label: "Belah samping" },
  { id: "ponytail", label: "Kuncir" },
  { id: "hijab", label: "Hijab" },
  { id: "twintails", label: "Kuncir dua" },
  { id: "waves", label: "Bergelombang" },
  { id: "braids", label: "Kepang" },
  { id: "curtains", label: "Belah tengah" },
  { id: "pixie", label: "Pixie" },
  { id: "curls", label: "Ikal pendek" },
  { id: "hime", label: "Hime" },
  { id: "topknot", label: "Cepol tinggi" },
  { id: "sidetail", label: "Kuncir samping" },
];
// Keep starter choices (including seeded NPCs) separate from purchased styles.
export const SALON_STYLES = WARDROBE.filter((item) => item.slot === "hair");
const validHair = new Set([...HAIR_STYLES, ...SALON_STYLES].map((style) => style.id));
// Chat portraits and the legacy V2 rig support only the starter silhouettes.
export function simplifiedHair(style: HairStyle): HairStyle {
  if (!style.startsWith("salon-")) return style;
  const cut = style.slice(6);
  if (cut === "midnight-shag" || cut === "surya") return "spiky";
  if (cut === "chestnut-curtains") return "curtains";
  if (cut === "silver-crop") return "buzz";
  if (cut === "copper-wolf-cut") return "waves";
  if (cut === "teal-top-knot") return "topknot";
  if (cut === "champagne-quiff" || cut === "bara-pendek") return "sidepart";
  if (cut === "forest" || cut === "senja" || cut === "awan") return "waves";
  if (["plait", "kitsch", "spiral", "aqua", "blush"].includes(cut)) return "twintails";
  if (["mint", "honey", "onyx"].includes(cut)) return "braids";
  if (["citrus", "dumpling", "ocean", "rose", "sprout"].includes(cut)) return "buns";
  if (["cocoa", "peach", "plum", "brush", "antenna"].includes(cut)) return "topknot";
  if (
    [
      "sport",
      "iris",
      "berry",
      "waterfall",
      "lensa",
      "vixen",
      "punk",
      "bow",
      "samurai",
      "hawk",
      "cornrows",
    ].includes(cut)
  )
    return "ponytail";
  if (
    [
      "aether-short",
      "sun",
      "bat",
      "scarlet",
      "quiff",
      "hedgehog",
      "ivy",
      "crest",
      "snow",
      "peak",
    ].includes(cut)
  )
    return "spiky";
  if (["silver", "recede", "crop"].includes(cut)) return "buzz";
  if (["afro", "puff", "swirl"].includes(cut)) return "curls";
  if (
    [
      "veil",
      "clip",
      "maple",
      "illuga",
      "ink",
      "bubble",
      "curtain",
      "fairy",
      "lilac",
      "vanilla",
      "violet",
      "ruby",
    ].includes(cut)
  )
    return "bob";
  if (["bowl", "flat", "baby", "chestnut", "curtain-bowl"].includes(cut)) return "short";
  return "sidepart";
}

export const DEFAULT_BROW_COLOR = "#51352F";
export const HAIR_COLORS = ["#1f1a17", "#4a2f22", "#8a5a34", "#d9b26a", "#b7413a", "#3b4f8a"];
// Each ombré swatch persists as the root color in the existing profile palette.
export const HAIR_GRADIENTS: Record<string, { label: string; tip: string }> = {
  "#21233f": { label: "Biru malam", tip: "#71beff" },
  "#194553": { label: "Laguna", tip: "#68efcf" },
  "#673951": { label: "Sakura", tip: "#ffacc3" },
  "#62477a": { label: "Lavender", tip: "#f4e1ff" },
};
export const SKIN_TONES = ["#f6d7bd", "#eac09a", "#d9a47a", "#b97f57", "#8d5a3b"];
export const EXPRESSIONS: { id: Expression; label: string }[] = [
  { id: "smile", label: "Senyum" },
  { id: "grin", label: "Ceria" },
  { id: "wink", label: "Kedip" },
  { id: "calm", label: "Kalem" },
];
export const OUTFITS: { id: OutfitId; label: string }[] = [
  { id: "casual", label: "Kasual" },
  { id: "smart", label: "Smart casual" },
  { id: "cashier", label: "Seragam kasir" },
  { id: "warehouse", label: "Rompi gudang" },
  { id: "driver", label: "Seragam kurir" },
];
export const OUTFIT_COLORS = ["#3f86c9", "#4fb39a", "#e0a83a", "#d65a8a", "#5c6b80", "#f2efe8"];
export const ACCESSORIES: { id: Accessory; label: string }[] = [
  { id: "none", label: "Tanpa" },
  { id: "glasses", label: "Kacamata" },
  { id: "headset", label: "Headset" },
  { id: "scarf", label: "Syal" },
];

/** Warna tetap untuk seragam peran (preset). */
export const OUTFIT_UNIFORM: Partial<Record<OutfitId, string>> = {
  cashier: "#d9503f",
  warehouse: "#e8862e",
  driver: "#2f5f9e",
};

export const DEFAULT_AVATAR: AvatarConfig = {
  hair: "short",
  hairColor: HAIR_COLORS[0]!,
  skin: SKIN_TONES[1]!,
  expression: "smile",
  outfit: "casual",
  outfitColor: OUTFIT_COLORS[0]!,
  accessory: "none",
};

/** Gabungkan JSON dari database dengan default, abaikan nilai tak dikenal. */
export function normalizeAvatar(raw: unknown): AvatarConfig {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<
    Record<keyof AvatarConfig, unknown>
  >;
  const pick = <T extends string>(v: unknown, list: readonly T[], d: T): T =>
    typeof v === "string" && (list as readonly string[]).includes(v) ? (v as T) : d;
  const color = (v: unknown, d: string) =>
    typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v : d;
  const browColor = color(r.browColor, "");
  const explorer = r.explorer !== undefined ? normalizeExplorer(r.explorer) : undefined;
  return {
    ...(browColor ? { browColor } : {}),
    ...(explorer ? { explorer } : {}),
    ...(r.equipped !== undefined ? { equipped: normalizeEquipment(r.equipped) } : {}),
    hair:
      typeof r.hair === "string" &&
      validHair.has(r.hair) &&
      (!explorer || !incompatibleGarment(r.hair, explorer.gender))
        ? (r.hair as HairStyle)
        : DEFAULT_AVATAR.hair,
    hairColor: color(r.hairColor, DEFAULT_AVATAR.hairColor),
    skin: color(r.skin, DEFAULT_AVATAR.skin),
    expression: pick(
      r.expression,
      [...EXPRESSIONS.map((e) => e.id), "face-gloomy", "face-oasis", "face-forest"],
      DEFAULT_AVATAR.expression,
    ),
    outfit: pick(
      r.outfit,
      OUTFITS.map((o) => o.id),
      DEFAULT_AVATAR.outfit,
    ),
    outfitColor: color(r.outfitColor, DEFAULT_AVATAR.outfitColor),
    accessory: pick(
      r.accessory,
      ACCESSORIES.map((a) => a.id),
      DEFAULT_AVATAR.accessory,
    ),
    pantsColor: color(r.pantsColor, "#384355"),
    shoesColor: color(r.shoesColor, "#344452"),
  };
}

/** Avatar acak yang stabil per id — dipakai untuk pemain tanpa data. */
export function avatarFromSeed(seed: string): AvatarConfig {
  let h = 0;
  for (let i = 0; i < seed.length; i += 1) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  const at = <T>(list: readonly T[], k: number) => list[(h >>> k) % list.length]!;
  return {
    ...DEFAULT_AVATAR,
    hair: at(HAIR_STYLES, 1).id,
    hairColor: at(HAIR_COLORS, 3),
    skin: at(SKIN_TONES, 5),
    outfitColor: at(OUTFIT_COLORS, 7),
  };
}
