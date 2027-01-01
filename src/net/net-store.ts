import { create } from "zustand";
import { roomCodeFromUrl } from "@/net/room";
import type { MountainOutfitId } from "@/game/mountain/outfits";
import type { AvatarConfig } from "@/identity/avatar";
import type { sharedAvatarModel } from "./avatar-model";
import type { PublicFish, RodPose } from "@/game/fishing/display";

export interface RemoteState {
  boat?: import("@/game/fleet/crew").BoatPose | undefined;
  selfie?: import("@/game/photo/photo-camera").SelfieAim | null;
  gangId?: number | null;
  /** Appearance of the companion or mount. */
  pet?: import("@/game/pets/model").PetLook | undefined;
  /** False on the ground. Older clients omit this, even when flying. */
  petFlying?: boolean | undefined;
  mountainOutfit?: MountainOutfitId | null;
  summitBoard?: boolean;
  parcel?: boolean;
  rod?: RodPose | null;
  trophy?: PublicFish | null;
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  ry: number;
  /** Animasi pose (Sit / Hit / Fall / Wave / …) supaya remote terlihat sama. */
  anim?: string | undefined;
  /** Null means explicitly standing or using an emote, undefined is an older client. */
  seatId?: string | null;
  role?: string | undefined;
  avatar?: AvatarConfig | undefined;
  character?: string | null | undefined;
}

/** Latest poses in this room. Rendering and local interactions read the same snapshot. */
export const remoteStates = new Map<string, RemoteState>();

export interface ChatMessage {
  id: string;
  from: string;
  name: string;
  text: string;
  at: number;
}

export interface RosterEntry {
  /** Per-connection display choice, independent of the owned character in the profile. */
  avatarModel?: ReturnType<typeof sharedAvatarModel>;
  kalderaTier?: number;
  inArena?: boolean;
  busScene?: string;
  tollTraffic?: boolean;
  busClaim?: string | undefined;
  busTripScene?: string | undefined;
  level?: number;
  title?: string;
  adventureBadge?: string | null;
  missionSession?: string;
  /** Joined the kiosk kulakan queue at (ms); see game/warung/kiosk-queue.ts. */
  kioskSince?: number | undefined;
  available?: boolean;
  joinedAt?: number;
  userId?: string;
  profileRevision?: string;
  /** When this profile was last read from the server (ms). */
  profileAt?: number;
  id: string;
  name: string;
  role?: string | undefined;
  avatar?: AvatarConfig | undefined;
  character?: string | null | undefined;
}

const NAME_KEY = "tokocung-world-name";

function storedName() {
  if (typeof window === "undefined") return "";
  return window.localStorage.getItem(NAME_KEY) ?? "";
}

interface NetState {
  room: string;
  name: string;
  connected: boolean;
  connectionError: string;
  roster: RosterEntry[];
  chat: ChatMessage[];
  chatOpen: boolean;
  unread: number;

  setRoom: (room: string) => void;
  setName: (name: string) => void;
  setConnected: (v: boolean) => void;
  setRoster: (roster: RosterEntry[]) => void;
  pushChat: (msg: ChatMessage) => void;
  setChatOpen: (v: boolean) => void;
}

export const useNet = create<NetState>((set) => ({
  room: roomCodeFromUrl(),
  name: storedName(),
  connected: false,
  connectionError: "",
  roster: [],
  chat: [],
  chatOpen: false,
  unread: 0,

  setRoom: (room) => set({ room }),
  setName: (name) => {
    if (typeof window !== "undefined") window.localStorage.setItem(NAME_KEY, name);
    set({ name });
  },
  setConnected: (connected) => set({ connected }),
  setRoster: (roster) => set({ roster }),
  pushChat: (msg) =>
    set((s) => ({
      chat: [...s.chat, msg].slice(-40),
      unread: s.chatOpen ? 0 : s.unread + 1,
    })),
  setChatOpen: (chatOpen) => set({ chatOpen, unread: chatOpen ? 0 : 0 }),
}));
