/**
 * Pose animasi lokal yang di-broadcast ke pemain lain (Sit, Hit, Fall, Wave, …).
 * Diisi tiap frame dari Player; dibaca oleh RemotePlayers saat sync.
 */

import type { FishTrophy } from "@/game/fishing/model";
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
