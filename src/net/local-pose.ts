/**
 * Pose animasi lokal yang di-broadcast ke pemain lain (Sit, Hit, Fall, Wave, …).
 * Diisi tiap frame dari Player; dibaca oleh RemotePlayers saat sync.
 */

import { create } from "zustand";
import type { DisplayFish, RodMode, RodPose } from "@/game/fishing/display";
import type { BoatPose } from "@/game/fleet/crew";
import type { PetLook } from "@/game/pets/model";

export let localBoat: BoatPose | undefined;
export function setLocalBoat(pose?: BoatPose) {
  localBoat = pose;
}

export let localPet: PetLook | undefined;
export let localPetFlying: boolean | undefined;
export function setLocalPet(look?: PetLook, flying?: boolean) {
  localPet = look;
  localPetFlying = flying;
}

let anim: string | undefined;
let parcel = false;
export const getLocalParcel = () => parcel;

// The HUD, avatar and presence share the items that are actually in hand.
// Special poses (vehicles, swimming, etc.) temporarily put both items away.
export const useFishingPose = create<{ rod: RodPose | null; trophy: DisplayFish | null }>(() => ({
  rod: null,
  trophy: null,
}));
export const getLocalRod = () => useFishingPose.getState().rod;
export const getLocalTrophy = () => useFishingPose.getState().trophy;

export function setLocalNetAnim(
  next: string | undefined,
  trophy: DisplayFish | null = null,
  mode: RodMode | null = null,
  rodId?: string,
  carryingParcel = false,
) {
  anim = next;
  parcel = carryingParcel && !trophy && !mode;
  const old = useFishingPose.getState();
  if (!mode || !rodId || trophy) {
    if (old.rod || old.trophy !== trophy) useFishingPose.setState({ rod: null, trophy });
  } else if (old.rod?.mode !== mode || old.rod.rodId !== rodId) {
    useFishingPose.setState({ rod: { mode, rodId }, trophy: null });
  }
}

export function getLocalNetAnim() {
  return anim;
}
