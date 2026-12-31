import { avatarFromSeed, OUTFIT_UNIFORM, type AvatarConfig } from "@/identity/avatar";
import { isFemaleLook, NPC_AVATARS } from "@/identity/characters";
import { DEFAULT_EXPLORER, type ExplorerAppearance } from "@/identity/explorer";
import type { WarungEventKind } from "./model";

type Costume = Partial<Omit<ExplorerAppearance, "colors">> & {
  colors?: Partial<ExplorerAppearance["colors"]>;
};
/** Story visitors are recognised by real wardrobe pieces, so everything follows the chibi body. */
function costume(kind: WarungEventKind | undefined, female: boolean): Costume {
  switch (kind) {
    case "sultan":
      return {
        top: female ? "royal" : "overshirt",
        bottom: female ? "flare" : "jeans",
        footwear: "slip-on",
        eyewear: "sunglasses",
        neck: female ? "pearl-strand" : "bow-tie",
        colors: {
          jacket: "#1b1c22",
          trim: "#e3b23c",
          pants: "#1b1c22",
          shoes: "#111114",
          accessory: "#e3b23c",
        },
      };
    case "palak":
      return {
        build: "muscular",
        top: "tshirt",
        bottom: "jeans",
        footwear: "boots",
        eyewear: "sunglasses",
        colors: { jacket: "#1d1d20", trim: "#b3262b", pants: "#2c3442", shoes: "#1a1613" },
      };
    case "ojol":
      return {
        top: "hoodie",
        headwear: "baseball-cap",
        back: "urban-pack",
        colors: {
          jacket: "#15803d",
          trim: "#f4f7f2",
          pants: "#23272e",
          backpack: "#1fa64a",
          accessory: "#15803d",
        },
      };
    default:
      return {};
  }
}

/** Keep each customer's identity while dressing the same rounded rig used by the main player. */
export function customerAppearance(preset: string, kind?: WarungEventKind): AvatarConfig {
  const avatar = NPC_AVATARS[preset] ?? avatarFromSeed(preset);
  const female = isFemaleLook(avatar);
  const { colors, ...pieces } = costume(kind, female);
  return {
    ...avatar,
    explorer: {
      ...DEFAULT_EXPLORER,
      gender: female ? "female" : "male",
      top:
        avatar.outfit === "smart" || avatar.outfit === "warehouse"
          ? "overshirt"
          : avatar.outfit === "driver"
            ? "hoodie"
            : "tshirt",
      bottom: avatar.outfit === "warehouse" ? "cargo" : "jeans",
      footwear: "sneakers",
      headwear: avatar.hair === "cap" ? "baseball-cap" : "none",
      eyewear: avatar.accessory === "glasses" ? "round-glasses" : "none",
      audio: avatar.accessory === "headset" ? "headphones" : "none",
      neck: avatar.accessory === "scarf" ? "neck-scarf" : "none",
      back: "none",
      ...pieces,
      colors: {
        ...DEFAULT_EXPLORER.colors,
        skin: avatar.skin,
        hair: avatar.hairColor,
        jacket: OUTFIT_UNIFORM[avatar.outfit] ?? avatar.outfitColor,
        trim: "#f6edda",
        pants: avatar.pantsColor ?? "#384355",
        shoes: avatar.shoesColor ?? "#f2efe8",
        ...colors,
      },
    },
  };
}

const FEMALE_TITLE = /^(Bu|Ibu|Mbak|Teh|Mpok|Nek|Neng|Ceu|Tante|Dek Salsa|Dek Rara|Dek Nayla)\b/;
/** Story visitors are named per event ("Bu Romlah", "Bang Jago"): dress the look to match the name. */
export function lookForName(name: string, preset: string) {
  const female = FEMALE_TITLE.test(name);
  const base = NPC_AVATARS[preset];
  if (base && isFemaleLook(base) === female) return preset;
  return female
    ? /^(Mpok|Teh|Ceu)/.test(name)
      ? "npc-hijab-a"
      : "npc-shopper-1"
    : "npc-pedestrian-2";
}
