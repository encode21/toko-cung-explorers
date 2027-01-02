/**
 * Aksi sosial antar pemain (sapa / pukul) via Supabase broadcast.
 * Korban pukulan menerapkan Fall lokal seperti tabrakan mobil.
 */

import type { WorldChannel as RealtimeChannel } from "@/net/realtime";
import { getActiveChannel, playerId, remoteStates } from "@/net/useWorldChannel";
import { useNet } from "@/net/net-store";
import { useGame } from "@/state/game-store";
import { localGangId } from "@/game/gang/store";
import { isMeal, type MealPose } from "../avatar/meal";
import { sameGang } from "@/game/gang/model";
import {
  CHAT_EMOTES,
  isChatEmoteAnimation,
  type ChatEmoteAnimation,
  type ChatEmoteId,
} from "./chat-emotes";
import { BLOWS, helpless, nextBlow, startSwing } from "./fight";

export { CHAT_EMOTES, type ChatEmoteId } from "./chat-emotes";

export type SocialKind = "wave" | "punch";

export interface SocialAction {
  from: string;
  fromName: string;
  to: string;
  kind: SocialKind;
  at: number;
  gangId?: number | null;
  /** Punch: which blow of the combo, and the ms it takes to step up first. */
  step?: number;
  wait?: number;
}

export type RemoteAnim = MealPose | "Wave" | "Hit" | "Fall" | "GetUp" | ChatEmoteAnimation;

interface PendingHit {
  vx: number;
  vz: number;
  vy: number;
  source: "punch" | "ride" | "traffic";
  /** Falls on the back, still facing the other one. */
  back?: boolean;
}

interface RemoteAnimState {
  anim: RemoteAnim;
  until: number;
}

let pendingHit: PendingHit | null = null;
const remoteAnims = new Map<string, RemoteAnimState>();
let localAnim: { anim: RemoteAnim; until: number } | null = null;
type LocalPose = {
  x: number;
  y: number;
  z: number;
  ry: number;
  down: boolean;
  busy: boolean;
  air?: boolean;
};
let getLocalPose: (() => LocalPose | null) | null = null;
let chatEmoteGuard: (() => string | null) | null = null;

/** The live controller supplies physics checks without coupling HUD actions to Rapier. */
export function registerChatEmoteGuard(guard: (() => string | null) | null) {
  chatEmoteGuard = guard;
  if (!guard) cancelChatEmote();
}

export function selectChatEmote(id: ChatEmoteId): { ok: boolean; message: string } {
  const emote = CHAT_EMOTES.find((entry) => entry.id === id);
  if (!emote) return { ok: false, message: "Emote tidak tersedia." };
  if (!chatEmoteGuard) return { ok: false, message: "Tunggu sampai karakter siap." };
  const blocked = chatEmoteGuard();
  if (blocked) return { ok: false, message: blocked };
  if (getActiveChatEmote() === id) {
    return { ok: true, message: `Emote ${emote.label.toLowerCase()} sedang berjalan.` };
  }
  setLocalSocialAnim(emote.animation, emote.seconds * 1000);
  return {
    ok: true,
    message: Number.isFinite(emote.seconds)
      ? `Emote ${emote.label.toLowerCase()}.`
      : `${emote.label}. Bergerak atau lompat untuk berdiri.`,
  };
}

export function getActiveChatEmote(): ChatEmoteId | null {
  const animation = peekLocalSocialAnim();
  return CHAT_EMOTES.find((emote) => emote.animation === animation)?.id ?? null;
}

export function cancelChatEmote() {
  if (isChatEmoteAnimation(localAnim?.anim)) localAnim = null;
}

export function registerLocalPose(fn: (() => LocalPose | null) | null) {
  getLocalPose = fn;
}
export const localPose = () => getLocalPose?.() ?? null;

export function queueSocialHit(
  vx: number,
  vz: number,
  vy = 2.1,
  source: PendingHit["source"] = "traffic",
  back?: boolean,
) {
  pendingHit = { vx, vz, vy, source, ...(back ? { back } : {}) };
}

export function consumeSocialHit() {
  const hit = pendingHit;
  pendingHit = null;
  return hit;
}

export function setLocalSocialAnim(anim: RemoteAnim, ms = 900) {
  localAnim = { anim, until: performance.now() + ms };
}

export function cancelSocialPoseOnMove() {
  if (isMeal(localAnim?.anim) || isChatEmoteAnimation(localAnim?.anim)) localAnim = null;
}

export function peekLocalSocialAnim(): RemoteAnim | null {
  if (!localAnim) return null;
  if (performance.now() > localAnim.until) {
    localAnim = null;
    return null;
  }
  return localAnim.anim;
}

export function setRemoteSocialAnim(id: string, anim: RemoteAnim, ms: number) {
  remoteAnims.set(id, { anim, until: performance.now() + ms });
}

export function peekRemoteSocialAnim(id: string): RemoteAnim | null {
  const s = remoteAnims.get(id);
  if (!s) return null;
  if (performance.now() > s.until) {
    remoteAnims.delete(id);
    return null;
  }
  return s.anim;
}

export function canInteractWithPlayer(id: string) {
  const target = remoteStates.get(id);
  const game = useGame.getState();
  const [x, y, z] = game.playerPos;
  return (
    !!target &&
    !(target.boat?.end && Date.parse(target.boat.end) > Date.now()) &&
    !game.pendingTeleport &&
    sameGang(localGangId(), target.gangId) &&
    Math.hypot(target.x - x, target.y - y, target.z - z) <= 3
  );
}

export function handleSocialAction(action: SocialAction) {
  if (action.from === playerId || !sameGang(localGangId(), action.gangId)) return;
  if (action.kind === "punch") return watchPunch(action);
  if (!canInteractWithPlayer(action.from)) return;
  setRemoteSocialAnim(action.from, "Wave", 2400);
  if (action.to === playerId) {
    useGame.getState().setToast(`${action.fromName} menyapa kamu`);
  }
}
/** Everybody nearby sees the swing. Whether it lands is judged at the moment of contact. */
function watchPunch(action: SocialAction) {
  const from = remoteStates.get(action.from);
  const me = localPose();
  const target = action.to === playerId ? me : remoteStates.get(action.to);
  if (!from || !me || Math.hypot(from.x - me.x, from.z - me.z) > 60) return;
  // A blow at this player only counts from somebody who is really there.
  if (action.to === playerId && !canInteractWithPlayer(action.from)) return;
  const step = BLOWS[Number(action.step)] ? Number(action.step) : 0;
  const wait = Math.min(300, Math.max(0, Number(action.wait) || 0));
  startSwing(
    action.from,
    step,
    performance.now(),
    from,
    target ? { x: target.x, z: target.z, id: action.to } : undefined,
    wait,
  );
  if (action.to === playerId && step === 0)
    useGame.getState().setToast(`${action.fromName} mengajak berantem!`);
}

export function sendSocialAction(
  channel: RealtimeChannel | null,
  action: Omit<SocialAction, "from" | "at"> & { from?: string },
) {
  const payload: SocialAction = {
    ...action,
    from: action.from ?? playerId,
    at: Date.now(),
    gangId: localGangId(),
  };
  const ch = channel ?? getActiveChannel();
  if (ch) void ch.send({ type: "broadcast", event: "social", payload });
  return payload;
}

/** Dipanggil dari HUD / F — sapa atau pukul pemain terdekat. Pukul tanpa sasaran = memukul angin. */
export function performSocialAct(kind: SocialKind, to: string, toName: string) {
  const from = localPose();
  const target = remoteStates.get(to);
  if (!from || (to && (!target || !canInteractWithPlayer(to)))) {
    useGame.getState().setToast("Pemain sudah menjauh");
    return;
  }
  const fromName = useNet.getState().name || "Pengunjung";

  if (kind === "wave") {
    setLocalSocialAnim("Wave", 2400);
    sendSocialAction(null, { fromName, to, kind });
    useGame.getState().setToast(`Kamu menyapa ${toName}`);
    return;
  }

  const now = performance.now();
  const step = nextBlow(playerId, now, from.air);
  if (step === undefined || from.down || helpless(playerId, now)) return;
  cancelChatEmote();
  const swing = startSwing(
    playerId,
    step,
    now,
    from,
    target && { x: target.x, z: target.z, id: to },
  );
  sendSocialAction(null, { fromName, to, kind, step, wait: Math.round(swing.wait) });
}
