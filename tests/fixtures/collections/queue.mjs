// Permanent audit codes are independent of how the shop is sorted.
import { canWear, compatibleLook } from "../../../src/identity/garment-variants.ts";
import { DEFAULT_EXPLORER } from "../../../src/identity/explorer.ts";
import { WARDROBE } from "../../../src/identity/wardrobe.ts";
import {
  changePiece,
  changeSet,
  isPlayerItem,
  isSeparate,
} from "../../../src/identity/player-wardrobe.ts";

export const slots = ["top", "bottom", "footwear"];
export const codes = [
  null,
  "basic-casual",
  "toko-cung-starter",
  "mampang-65",
  "senja",
  "awan",
  "lensa",
];
export const references = [
  "basic-casual",
  "toko-cung-starter",
  "midnight-comet",
  "mampang-65",
  "bromo-sunrise",
];

// Sheet numbers also identify the archived front/back references. Append new
// styles after the neutral sheets so comparisons never refer to another look.
export const auditStyles = [
  ...references,
  "gloomy",
  "oasis",
  "forest",
  "senja",
  "awan",
  "stock",
  "001",
  "lensa",
  "arsa",
];

export function modelGender(model) {
  if (model === "aether") return "male";
  if (model === "oguri") return "female";
  throw Error("Unregistered outfit model " + model);
}

// Validate the requested IDs before changing pieces. The wardrobe's saved-look
// fallback would otherwise make a disallowed request look like a successful fit.
export function availableStyles(gender) {
  const styles = new Map();
  const base = changeSet({ ...DEFAULT_EXPLORER, gender });
  const items = WARDROBE.filter((i) => isPlayerItem(i) && (i.slot === "set" || isSeparate(i)));
  for (const style of new Set(items.map((i) => i.collection))) {
    if (!style) throw Error("Missing collection id in wardrobe");
    const parts = items.filter((i) => i.collection === style);
    if (!parts.every((i) => canWear(i.id, gender))) continue;
    const set = parts.find((i) => i.slot === "set");
    const look = set
      ? changeSet(base, set)
      : parts.reduce((value, item) => changePiece(value, item), base);
    if (
      !compatibleLook(look) ||
      !slots.every(
        (slot) => look[slot] === (set?.preset?.[slot] ?? parts.find((i) => i.slot === slot)?.id),
      )
    )
      throw Error("Invalid " + gender + " outfit " + style);
    styles.set(style, look);
  }
  return styles;
}

export function mixCodes(gender) {
  const options = slots.map((slot) =>
    codes.flatMap((style, i) => (!style || canWear(style + "-" + slot, gender) ? [String(i)] : [])),
  );
  return options[0].flatMap((a) => options[1].flatMap((b) => options[2].map((c) => a + b + c)));
}

// Resolve a thumbnail or mixed sheet from the same stable code as the offline
// inventory. No texture or model is loaded until all three pieces are checked.
export function mixLook(base, code) {
  if (!mixCodes(base.gender).includes(code))
    throw Error("Invalid mix " + code + " for " + base.gender);
  return slots.reduce((look, slot, i) => {
    const style = codes[Number(code[i])];
    if (!style) return look;
    const item = WARDROBE.find(
      (item) => item.slot === slot && isSeparate(item) && item.collection === style,
    );
    if (!item || !canWear(item.id, base.gender)) throw Error("Missing " + slot + " in " + code);
    const next = changePiece(look, item);
    if (next[slot] !== item.id) throw Error("Unexpected fallback for " + item.id);
    return next;
  }, changeSet(base));
}
