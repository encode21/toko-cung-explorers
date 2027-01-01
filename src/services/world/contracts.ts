import type { PlayerProfile } from "@/identity/profile-store";
import type { GameSnapshot } from "@/game/core/types";
export interface WorldAccount {
  id: string;
  displayName: string;
  /** Mode tamu: progress is lost when the guest expires. */
  guest?: boolean;
}
export interface WorldSession {
  introSeenAt: string | null;
  user: WorldAccount;
  profile: PlayerProfile;
  owned: string[];
  game: GameSnapshot;
}
export interface WorldChannel {
  id: string;
  capacity: number;
  occupied: number;
}
export interface ChannelLease {
  channel: string;
  connectionId: string;
  playerId: string;
  expiresAt: string;
  realtimeToken: string;
  visit?: { venue: string; visitId: string; courts: number } | null;
  /** Re-entry spot (null: first visit or a dungeon room). position null = the Rumah's default spot. */
  resume?: {
    scene: "touring" | "city" | "gang" | "home" | "bromo" | "seribu" | "pets";
    position: [number, number, number] | null;
    /** Bromo on foot. Recheck against the current heightmap before placing the avatar. */
    checkpoint?: boolean;
  } | null;
}
export type Json = null | string | number | boolean | Json[] | { [key: string]: Json };
export type WorldOperation =
  | "push-config"
  | "push-token"
  | "push-token-delete"
  | "daily-recap"
  | "sosmed"
  | "incidents"
  | "customer-shops"
  | "daily-quests"
  | "daily-login"
  | "daily-login-claim"
  | "daily-recap"
  | "daily-debug"
  | "intro-complete"
  | "cosmetics"
  | "buy-cosmetic"
  | "targets"
  | "save-targets"
  | "bromo"
  | "mountain"
  | "minigames"
  | "venues"
  | "mobility"
  | "fishing"
  | "club"
  | "home"
  | "warung"
  | "ojek"
  | "fleet"
  | "boat"
  | "energy"
  | "jobs"
  | "events"
  | "flights"
  | "roadside"
  | "charters"
  | "bus"
  | "community"
  | "voice"
  | "adventure"
  | "missions"
  | "pasar"
  | "kebun"
  | "pets"
  | "barn"
  | "komoditas"
  | "garasi"
  | "usaha"
  | "staff"
  | "story"
  | "finale"
  | "prolog"
  | "gang"
  | "dungeon"
  | "state"
  | "me"
  | "login"
  | "app-handoff"
  | "guest"
  | "funnel"
  | "register"
  | "pin-request"
  | "pin-setup"
  | "pin-reset"
  | "logout"
  | "profile"
  | "command"
  | "channels"
  | "join"
  | "leave"
  | "public-profile"
  | "connection-profile";
export type ApiResult =
  | {
      ok: true;
      value: Json;
      spentCash?: number;
      spentSavings?: number;
      cashDebits?: string;
      savingsDebits?: string;
    }
  | { ok: false; status: number; message: string; retryAfter?: number };
