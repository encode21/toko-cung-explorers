import { felineRig } from "./feline";
import { dogRig } from "./dog";
import { quadrupedRig } from "./quadruped";
import { mechaRig } from "./mecha";
import { celestialRig } from "./celestial";
import { dragonRig } from "./dragon";
import { redDragonRig } from "./red-dragon";
import { skinnedPetRig } from "./skinned-pet";
import { raptorRig } from "./raptor";
import { phoenixRig } from "./phoenix";
import { pegasusRig } from "./pegasus";
import { safariRig } from "./safari";
import type { PetKind } from "./model";

import { eggRig, petScale, worldScale } from "./pet-scale";
export { petScale, positionRider } from "./pet-scale";
export function companionRig(kind: PetKind, stage = 3, accessory = 1, mounted = false, coat = 0) {
  const size = petScale(stage, kind);
  if (stage === 4) return eggRig(kind, size);
  // Scarf rewards keep their network ID, but use the plain neck in every view.
  const wearsCollar = accessory === 2;
  switch (kind) {
    case "kucing":
    case "oyen":
    case "persia":
      return felineRig(kind, stage, wearsCollar, mounted, size, coat);
    case "doberman":
    case "samoyed":
    case "poodle":
      return dogRig(kind, stage, wearsCollar, mounted, size, coat);
    case "naga_mecha":
      return mechaRig(stage, wearsCollar, mounted, size);
    case "celestial":
      return celestialRig(stage, wearsCollar, mounted && stage === 3, size);
    case "naga":
      return dragonRig(stage, wearsCollar, mounted && stage === 3, size);
    case "naga_merah":
      return redDragonRig(stage, wearsCollar, mounted, size);
    case "kirana":
    case "nila":
      return skinnedPetRig(kind, stage, wearsCollar, kind === "kirana" && mounted, size);
    case "raptor":
      return raptorRig(stage, wearsCollar, mounted, size);
    case "feniks":
      return phoenixRig(stage, wearsCollar, mounted, size);
    case "pegasus":
      return pegasusRig(stage, wearsCollar, mounted, size);
    case "panda":
    case "gorila":
      return safariRig(kind, stage, wearsCollar, mounted, size);
    default:
      return quadrupedRig(kind, stage, wearsCollar, mounted, size);
  }
}

/** Keep the same proportions in the world on foot and in the hand.
 * Catalog previews keep a separate display scale. */
export function worldPetRig(
  kind: PetKind,
  stage: number,
  accessory: number,
  mounted = false,
  coat = 0,
) {
  return worldScale(companionRig(kind, stage, accessory, mounted, coat), kind, stage);
}
