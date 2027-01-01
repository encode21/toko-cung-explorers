import { isHandFreeJump } from "../avatar/jump-clips.ts";
import { castMs, escapeMs, fightMs, flightMs } from "./float";
import { fishingPhase, isRodId, type FishTier, type FishTrophy } from "./model";
import type { FishingState } from "./state";

// Spectators need only the pose and the finish, never the bite timer or catch outcome.
export type RodMode = "carry" | "ready" | "cast" | "wait" | "reel";
export type RodPose = { rodId: string; mode: RodMode };
export type DisplayFish = FishTrophy & { show?: number };
export type PublicFish = Omit<DisplayFish, "proof">;
export const SHOW_MS = 5500;

export function rodMode(s: FishingState, now: number): RodMode | null {
  if (!s.open) return s.carryRod && !s.trophy ? "carry" : null;
  const cast = s.data?.cast;
  if (!cast) return "ready";
  const server = now + s.clockOffset;
  const phase = fishingPhase(cast, server);
  if (phase === "caught" && s.data?.catch && s.revealStarted !== null)
    return now - s.revealStarted < fightMs(s.data.catch.tier) + flightMs * 0.52 ? "reel" : null;
  if (phase === "missed") {
    const ended = cast.status === "missed" ? s.data!.serverNow : cast.expiresAt;
    return server - ended < escapeMs * 0.6 ? "reel" : "ready";
  }
  if (phase === "bite" || s.pending?.action === "reel") return "reel";
  return s.castStarted !== null && now - s.castStarted < castMs ? "cast" : "wait";
}

export function visibleRod(rod: RodPose | null | undefined, anim?: string) {
  if (!rod || !isRodId(rod.rodId)) return null;
  if (rod.mode === "carry")
    return !anim || anim === "Idle" || anim === "Walk" || anim === "Run" || isHandFreeJump(anim)
      ? rod
      : null;
  return anim === "CarryBox" && ["ready", "cast", "wait", "reel"].includes(rod.mode) ? rod : null;
}

// A spectator may never have opened their own bag. Derive labels locally from
// the signed species id instead of displaying free-form text from other clients.
const species: Record<string, readonly [string, FishTier]> = {
  wader: ["Wader Madu", "Basic"],
  nila: ["Nila Pita", "Basic"],
  perch: ["Perch Mint", "Uncommon"],
  gupi: ["Gupi Batik", "Uncommon"],
  maskoki: ["Maskoki Merah", "Uncommon"],
  koi: ["Koi Senja", "Rare"],
  cupang: ["Cupang Merak", "Rare"],
  diskus: ["Diskus Jingga", "Rare"],
  lele: ["Lele Ekor Merah", "Rare"],
  arwana: ["Arwana Aurora", "Epic"],
  superred: ["Arwana Super Red", "Epic"],
  tuna: ["Tuna Sirip Kuning", "Epic"],
  todak: ["Todak Perak", "Epic"],
  naga: ["Naga Danau", "Legendary"],
  emas: ["Ikan Mas Keramat", "Legendary"],
  palung: ["Raja Palung", "Legendary"],
};

export function fishSpecies(id: string) {
  return Object.hasOwn(species, id) ? species[id] : undefined;
}

export function fishCaption(fish: PublicFish) {
  const item = fishSpecies(fish.fishId);
  if (!item || !Number.isFinite(fish.bestCm) || fish.bestCm <= 0 || fish.bestCm > 130) return null;
  const [name, tier] = item;
  const cm = fish.bestCm.toLocaleString("id-ID", { maximumFractionDigits: 1 });
  return { text: "Lihat ikanku!\n" + name + "\n" + cm + " cm · " + tier, tier };
}
