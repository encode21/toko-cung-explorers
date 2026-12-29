import { catCoat } from "@/game/pets/catCoats";
import type { PetItem, PetKind } from "@/game/pets/model";

export const petPalette = {
  kucing: "#9dd9b5",
  oyen: "#ffdb9f",
  persia: "#fbd6df",
  nila: "#aedeea",
  shiba: "#ffd6b0",
  husky: "#bee0f9",
  panda: "#b2eacb",
  gorila: "#e6c9fd",
  naga: "#88e3ed",
  pegasus: "#dfcfff",
  feniks: "#ffde89",
  naga_merah: "#ffbc98",
  raptor: "#abe4c7",
  kirana: "#a1ebde",
  naga_mecha: "#9cccfb",
  celestial: "#afb8f5",
  doberman: "#cec4ee",
  samoyed: "#a4e3ec",
  poodle: "#ffb6c1",
};

export function petDisplayName(kind: PetKind, info: PetItem) {
  return kind === "kucing" && info.owned && (!info.nickname || info.nickname === info.name)
    ? catCoat(kind, info.coat).name
    : (info.nickname ?? info.name);
}
