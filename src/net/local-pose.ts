/**
 * Pose animasi lokal yang di-broadcast ke pemain lain (Sit, Hit, Fall, Wave, …).
 * Diisi tiap frame dari Player; dibaca oleh RemotePlayers saat sync.
 */

import type { FishTrophy } from "@/game/fishing/model";
import type { BoatPose } from "@/game/fleet/crew";
import type { PetLook } from "@/game/pets/model";

export let localBoat: BoatPose | undefined;
export function setLocalBoat(pose?: BoatPose) {
  localBoat = pose;
}

export let localPet: PetLook | undefined;
export function setLocalPet(look?: PetLook) {
  localPet = look;
}

let anim: string | undefined;
let trophy: FishTrophy | null = null;

export function setLocalNetAnim(next: string | undefined, heldFish: FishTrophy | null = null) {
  anim = next;
  trophy = heldFish;
}

export const getLocalTrophy = () => trophy;

export function getLocalNetAnim() {
  return anim;
}
