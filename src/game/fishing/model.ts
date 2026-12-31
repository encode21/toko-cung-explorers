import { coastalSpot } from "./coast.ts";
import { beachApproach } from "../swimming/model.ts";
import type { TimingTarget } from "../timing-ring.ts";
export const FISHING_SPOT: [number, number, number] = [-564, 0.2, -66];
export const FISHING_ENTRANCE: [number, number, number] = [-534, 0, -47];
export const TACKLE_COUNTER: [number, number, number] = [-559, 0.2, -44.8];
export const TACKLE_VENDOR = { position: [-559, 0.77, -42.6], yaw: Math.PI };
const finishes: Record<string, [string, string]> = {
  bamboo: ["#e2a146", "#ef462d"],
  river: ["#337ac1", "#f24436"],
  coral: ["#f95c51", "#ff9940"],
  duck: ["#e93a68", "#ffce25"],
  lagoon: ["#13b4aa", "#f86999"],
  sailfish: ["#2362ca", "#16d8ec"],
  aurora: ["#9c55ed", "#5df2d0"],
  sun: ["#ffad23", "#f15123"],
  juara: ["#f4c542", "#1f8f6b"],
};
export function isRodId(id: unknown): id is string {
  return typeof id === "string" && Object.hasOwn(finishes, id);
}
export function rodFinish(id: string) {
  return isRodId(id) ? finishes[id]! : finishes["bamboo"]!;
}
export const FISHING_DROPOFF_RADIUS = 7;
export const FISHING_RADIUS = 2.4;
export const FISHING_DESTINATION = {
  id: "venue-fishing",
  label: "Fishing Spot",
  position: FISHING_SPOT,
  detail: "Dermaga di utara Pantai Cung · Jl. Pesisir Barat",
} as const;
export type FishTier = "Basic" | "Uncommon" | "Rare" | "Epic" | "Legendary";
export const TIER_COLORS: Record<FishTier, string> = {
  Basic: "#667a6d",
  Uncommon: "#378764",
  Rare: "#2483b0",
  Epic: "#9162b8",
  Legendary: "#b77c19",
};
export interface FishingRod {
  rareChance?: number;
  rareBonus?: number;
  tier?: FishTier;
  id: string;
  name: string;
  detail: string;
  window: number;
}
export function rareOdds(rod: FishingRod) {
  return rod.rareChance == null ? "" : "Ikan Rare " + rod.rareChance + "%";
}
export interface Fish {
  id: string;
  name: string;
  tier: FishTier;
  minCm: number;
  maxCm: number;
}
export interface FishCatch {
  proof?: string;
  fishId: string;
  tier: FishTier;
  sizeCm: number;
  /** Medal this catch just won for the fish of the week: 1 bronze, 2 silver, 3 gold. */
  medal?: number;
}
export interface BagFish extends FishCatch {
  id: string;
  favorite: boolean;
  inAquarium?: boolean;
  caughtAt: number;
  proof: string;
}
export interface FishingInventory extends FishingSnapshot {
  inventory: BagFish[];
}
export interface FishTrophy {
  fishId: string;
  bestCm: number;
  proof: string;
}
export interface FishingCast extends TimingTarget {
  id: string;
  rodId: string;
  status: "waiting" | "caught" | "missed" | "cancelled";
  reelTarget?: number;
  shadow?: { tier: FishTier; sizeCm: number; taps: number; startAt: number };
  biteAt: number;
  step: number;
}
export const FISH_MEDALS = ["perunggu", "perak", "emas"];
/** Fish of the week and angler rank (server WorldFishingMastery). */
export interface WeeklyFish {
  week: string;
  fishId: string;
  name: string;
  goalsCm: number[];
  bestCm: number | null;
  medal: number;
  rank: string;
  points: number;
  next: { points: number; title: string } | null;
}
export interface FishingSnapshot {
  weekly?: WeeklyFish;
  storage: "account";
  serverNow: number;
  rods: FishingRod[];
  ownedRods: string[];
  fish: Fish[];
  tiers: Record<FishTier, number>;
  collection: (FishTrophy & { tier: FishTier; count: number })[];
  cast: FishingCast | null;
  catch: FishCatch | null;
}
/** Second spot registered by the gang scene when that gang has an empang; null elsewhere. */
let extraSpot: [number, number, number] | null = null;
export const setFishingExtraSpot = (p: [number, number, number] | null) => void (extraSpot = p);
export const fishingExtraSpot = () => extraSpot;
export function atFishingSpot(p: readonly number[]) {
  if (extraSpot)
    return (
      Math.hypot(p[0]! - extraSpot[0], p[2]! - extraSpot[2]) <= FISHING_RADIUS &&
      Math.abs(p[1]! - 1.03) < 1.1
    );
  return !!coastalSpot(p);
}
export function fishingPhase(cast: FishingCast | null, now: number) {
  if (!cast) return "ready";
  if (cast.status !== "waiting") return cast.status;
  return now > cast.expiresAt ? "missed" : now >= cast.biteAt ? "bite" : "waiting";
}

/** Approach from the coastal footpath, cross the deck, then turn onto the fishing finger. */
export function fishingApproach(p: readonly number[]): [number, number, number] {
  const x = p[0]!,
    z = p[2]!;
  // Both lanes of Jl. Pesisir Barat are already at the coast.
  if (x > -525) {
    if (x <= -498 && z <= -51) return [-530, 0, -52];
    return beachApproach(p);
  }
  // Leave the headland before turning north, so the route stays out of the sea.
  if (x <= -540 && z > -40) return [-534, 0, Math.max(-20, Math.min(z, 5))];
  if (x > -540) return Math.abs(z + 47) > 0.8 ? FISHING_ENTRANCE : [-551, 0.2, -47];
  if (x > -561 && z < -54) return [-552, 0.2, -47];
  if (Math.abs(x - FISHING_SPOT[0]) > 0.6 && z >= -54) return [FISHING_SPOT[0], 0.2, -47];
  return FISHING_SPOT;
}

/** Cosmetic sequence starts only after the authoritative catch receipt. */
export const CATCH_REVEAL_MS = 2400;
export function catchRevealing(started: number | null, now: number) {
  return started !== null && now - started < CATCH_REVEAL_MS;
}
