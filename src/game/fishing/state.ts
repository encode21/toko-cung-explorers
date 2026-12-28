import { create } from "zustand";
import type { DisplayFish } from "./display";
import type { FishingSnapshot } from "./model";

// Keep this store independent of gameplay actions so catch listeners can
// subscribe before the home, mobility and fishing modules finish loading.
export type Action = "cast" | "reel";
export type Pull = { step: number; pulledAt: number; tapTimes?: readonly number[] };
export interface FishingState {
  carryRod: boolean;
  open: boolean;
  browsing: boolean;
  busy: boolean;
  error: string | null;
  rodId: string;
  data: FishingSnapshot | null;
  tapTimes: readonly number[];
  clockOffset: number;
  castStarted: number | null;
  revealStarted: number | null;
  pending: { action: Action; castId: string; pull: Pull | undefined } | null;
  trophy: DisplayFish | null;
  trophyId: string | null;
  miss: string | null;
}
export const useFishing = create<FishingState>(() => ({
  carryRod: false,
  open: false,
  browsing: false,
  busy: false,
  error: null,
  rodId: "bamboo",
  data: null,
  tapTimes: [],
  clockOffset: 0,
  castStarted: null,
  revealStarted: null,
  pending: null,
  trophy: null,
  trophyId: null,
  miss: null,
}));
