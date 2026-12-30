import type { PetKind } from "./model";
export const converted: readonly PetKind[] = [
  "gorila",
  "naga_merah",
  "naga_mecha",
  "pegasus",
  "feniks",
  "raptor",
  "panda",
  "shiba",
  "husky",
  "doberman",
  "poodle",
  "samoyed",
  "oyen",
  "kucing",
  "persia",
];
export function petFile(kind: PetKind, stage: number, lod: number) {
  return "/assets/pets/" + kind + "/" + (stage === 3 ? "" : stage + "/") + "LOD" + lod + ".glb";
}
export function coatFile(kind: PetKind, coat: number) {
  return "/assets/pets/" + kind + "/coats/" + coat + ".bin";
}
