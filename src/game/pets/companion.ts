import { Group } from "three";
import type { CatPose } from "./cat-rig";
import { felineRig } from "./feline";
import { dogRig } from "./dog";
import { eggShell } from "./egg";
import { quadrupedRig } from "./quadruped";
import { mechaRig } from "./mecha";
import { redDragonRig } from "./red-dragon";
import { raptorRig } from "./raptor";
import { phoenixRig } from "./phoenix";
import { pegasusRig } from "./pegasus";
import { safariRig } from "./safari";
import type { PetKind } from "./model";
import { Pieces, disposeParts } from "./pieces";

// Peak visible height at unit scale in the idle cycle. Ignore the hover
// offset and reaction effects. A hatchling is one fifth of a 1.554 m avatar.
const babyHeight: Record<PetKind, number> = {
  oyen: 0.976,
  persia: 0.958,
  kucing: 0.976,
  shiba: 1.016,
  husky: 1.016,
  panda: 0.917,
  gorila: 1.083,
  naga: 1.42,
  pegasus: 1.3,
  feniks: 1.355,
  naga_merah: 1.48,
  raptor: 1.28,
  naga_mecha: 1.247,
  doberman: 0.939,
  poodle: 0.968,
  samoyed: 0.878,
};
export const petScale = (stage: number, kind: PetKind = "oyen") =>
  stage === 0 ? 1.554 / 5 / babyHeight[kind] : ([1, 0.73, 0.88, 1, 0.84][stage] ?? 1);

export function companionRig(kind: PetKind, stage = 3, accessory = 1, mounted = false, coat = 0) {
  const size = petScale(stage, kind);
  if (stage === 4) return eggRig(kind, size);
  switch (kind) {
    case "kucing":
    case "oyen":
    case "persia":
      return felineRig(kind, stage, accessory, mounted, size, coat);
    case "doberman":
    case "samoyed":
    case "poodle":
      return dogRig(kind, stage, accessory, mounted, size, coat);
    case "naga_mecha":
      return mechaRig(stage, accessory, mounted, size);
    case "naga_merah":
      return redDragonRig(stage, accessory, mounted, size);
    case "raptor":
      return raptorRig(stage, accessory, mounted, size);
    case "feniks":
      return phoenixRig(stage, accessory, mounted, size);
    case "pegasus":
      return pegasusRig(stage, accessory, mounted, size);
    case "panda":
    case "gorila":
      return safariRig(kind, stage, accessory, mounted, size);
    default:
      return quadrupedRig(kind, stage, accessory, mounted, size);
  }
}

function eggRig(kind: PetKind, size: number) {
  const root = new Group(),
    pivot = new Group(),
    b = new Pieces();
  root.scale.setScalar(size);
  root.add(pivot);
  eggShell(b, kind);
  const body = b.attach(pivot, [0, 0.46, 0]);
  return {
    root,
    body,
    saddleHeight: 0,
    dispose: () => disposeParts(root),
    animate(t: number, _dt: number, { roll, speed, happy }: CatPose) {
      pivot.rotation.z = roll * Math.PI * 2;
      pivot.position.y = 0.46 * (1 - Math.cos(pivot.rotation.z));
      body.position.y =
        0.7 +
        0.067 * Math.sin(t * 3) +
        (happy < 0.75 ? 0.18 * Math.abs(Math.sin(happy * 8.38)) : 0);
      body.rotation.set(
        0.08,
        0.045 * Math.min(speed, 1) * Math.sin(t * 6),
        0.115 * Math.sin(t * 3),
      );
      body.scale.y = 1 + 0.016 * Math.sin(t * 3.2);
    },
  };
}
