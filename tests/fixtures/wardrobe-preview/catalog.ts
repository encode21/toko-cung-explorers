import { DEFAULT_AVATAR, type HairStyle } from "@/identity/avatar";
import { DEFAULT_EXPLORER, equipExplorer } from "@/identity/explorer";
import type { Outfit } from "@/identity/outfit";
import {
  changePiece,
  changeSet,
  hasSet,
  isPlayerAccessory,
  isPlayerItem,
  isPlayerItemFor,
  isSeparate,
} from "@/identity/player-wardrobe";
import { WARDROBE, type WardrobeItem } from "@/identity/wardrobe";
import { assetUrl } from "@/lib/asset-url";

export const catalog = WARDROBE.filter(isPlayerItem);
export const collections = catalog
  .filter((i) => isSeparate(i) && i.slot === "top")
  .map((i) => i.collection!)
  .reverse();
export const label = (item: WardrobeItem) =>
  item.id === "salon-aether-short" ? "Pirang Pendek" : item.label;
export const model = (look: Outfit) => (look.explorer.gender === "female" ? "oguri" : "aether");
export function picture(look: Outfit, item: WardrobeItem) {
  const suffix = isSeparate(item) || item.setOnly ? "-" + model(look) : "";
  return assetUrl("/assets/wardrobe/" + item.id + suffix + ".png");
}
export function starter(): Outfit {
  return {
    explorer: changeSet({
      ...DEFAULT_EXPLORER,
      gender: "female",
      colors: { ...DEFAULT_EXPLORER.colors, skin: DEFAULT_AVATAR.skin },
    }),
    hair: DEFAULT_AVATAR.hair,
    expression: DEFAULT_AVATAR.expression,
  };
}
export function active(look: Outfit, item: WardrobeItem) {
  if (item.slot === "set") return hasSet(look.explorer, item);
  if (item.slot === "hair") return look.hair === item.id;
  if (item.slot === "expression") return false;
  return look.explorer[item.slot] === item.id;
}
export function wear(look: Outfit, item: WardrobeItem, remove = false): Outfit {
  const { explorer: e } = look;
  if (!isPlayerItemFor(item, e.gender)) return look;
  if (item.slot === "set") return { ...look, explorer: changeSet(e, remove ? undefined : item) };
  if (isSeparate(item)) return { ...look, explorer: changePiece(e, item, remove) };
  if (item.slot === "hair") {
    const hair = remove ? DEFAULT_AVATAR.hair : (item.id as HairStyle);
    const color = remove ? undefined : item.colors?.["hair"];
    return {
      ...look,
      hair,
      explorer: { ...e, colors: { ...e.colors, hair: color ?? DEFAULT_EXPLORER.colors.hair } },
    };
  }
  if (isPlayerAccessory(item))
    return { ...look, explorer: equipExplorer(e, item.slot, remove ? "none" : item.id) };
  return look;
}
export function complete(look: Outfit, collection: string) {
  const parts = catalog.filter((item) => item.collection === collection);
  if (!parts.every((item) => isPlayerItemFor(item, look.explorer.gender))) return look;
  return parts.reduce((draft, item) => wear(draft, item), look);
}
