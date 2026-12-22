import type { RemoteParticipant, Room } from "livekit-client";
import { create } from "zustand";
import { ensureAudioContext, getAudioContext } from "@/game/audio/audio-context";
import { setVoiceDuck, useAudioSettings } from "@/game/audio/audio-manager";
import { connectionId, useChannels } from "@/net/channel-store";
import { worldRequest } from "@/services/world/client";
import { useGame } from "@/state/game-store";

export type VoicePerson = { id: string; name: string; speaking: boolean; here: boolean };
type Join = { enabled: boolean; room?: string | null; url: string; token: string; speak: boolean };

const MUTED = "tokocung-voice-muted-v1";
const RETRY_MS = 5000;

function savedMutes(): string[] {
  try {
    const ids: unknown = JSON.parse(localStorage.getItem(MUTED) ?? "[]");
    return Array.isArray(ids) ? ids.filter((id) => typeof id === "string") : [];
  } catch {
    return [];
  }
}

export const useVoice = create(() => ({
  connected: false,
  /** False for guest accounts and players an admin has silenced: they only listen. */
  speak: false,
  talking: false,
  /** Everyone met on voice this session, so a rude player can still be reported after leaving. */
  people: [] as VoicePerson[],
  muted: savedMutes(),
}));

let turn = 0;
let room: Room | null = null;
let off = false;
let wanted = false;
let applying = false;
let retry: ReturnType<typeof setTimeout> | undefined;

function refresh() {
  const { people: before, muted } = useVoice.getState();
  const here = [...(room?.remoteParticipants.values() ?? [])].map((p) => ({
    id: p.identity,
    name: p.name || "Pemain",
    speaking: p.isMicrophoneEnabled && !muted.includes(p.identity),
    here: true,
  }));
  const gone = before
    .filter((p) => !here.some((h) => h.id === p.id))
    .map((p) => ({ ...p, speaking: false, here: false }));
  useVoice.setState({ people: [...here, ...gone].slice(0, 12) });
  setVoiceDuck(useVoice.getState().talking || here.some((p) => p.speaking));
}

function volume(person: RemoteParticipant) {
  const { master, muted } = useAudioSettings.getState();
  person.setVolume(muted ? 0 : master);
}

function listen(person: RemoteParticipant) {
  const heard = !useVoice.getState().muted.includes(person.identity);
  for (const track of person.trackPublications.values()) track.setSubscribed(heard);
  volume(person);
}

function drop() {
  const old = room;
  room = null;
  useVoice.setState({ connected: false, talking: false });
  refresh();
  void old?.disconnect();
}

/** Follow the vehicle. The server hands out a new room for every set of passengers. */
export async function followVehicle(key: string | null) {
  const mine = ++turn;
  clearTimeout(retry);
  if (!key || off) {
    wanted = false;
    return drop();
  }
  const again = () => {
    if (mine === turn) retry = setTimeout(() => void followVehicle(key), RETRY_MS);
  };
  try {
    const channel = useChannels.getState().lease?.channel;
    const join = await worldRequest<Join>("voice", { action: "join", room: channel, connectionId });
    if (mine !== turn) return;
    if (!join.enabled) off = true;
    if (!join.enabled || !join.room) return drop();
    if (room?.name === join.room && room.state === "connected") return;
    const { Room, RoomEvent } = await import("livekit-client");
    if (mine !== turn) return;
    drop();
    const next = new Room({
      webAudioMix: { audioContext: ensureAudioContext() },
      audioCaptureDefaults: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
      // Releasing the button really closes the microphone, so the phone's recording light goes off.
      publishDefaults: { stopMicTrackOnMute: true },
    });
    next
      .on(RoomEvent.ParticipantConnected, (p) => (listen(p), refresh()))
      .on(RoomEvent.TrackPublished, (_, p) => (listen(p), refresh()))
      .on(RoomEvent.TrackSubscribed, (track, _, p) => {
        track.attach();
        volume(p);
      })
      .on(RoomEvent.TrackUnsubscribed, (track) => track.detach().forEach((el) => el.remove()))
      .on(RoomEvent.TrackMuted, refresh)
      .on(RoomEvent.TrackUnmuted, refresh)
      .on(RoomEvent.TrackUnpublished, refresh)
      .on(RoomEvent.ParticipantDisconnected, refresh)
      .on(RoomEvent.Disconnected, () => {
        if (room !== next) return;
        drop();
        again();
      });
    await next.connect(join.url, join.token, { autoSubscribe: false });
    if (mine !== turn) return void next.disconnect();
    room = next;
    next.remoteParticipants.forEach(listen);
    useVoice.setState({ connected: true, speak: join.speak });
    refresh();
    void applyMic();
  } catch (e) {
    if (import.meta.env.DEV) console.warn("[voice]", e);
    if (mine === turn) drop();
    again();
  }
}

/** One change at a time: a quick tap may be released while the permission prompt is still open. */
async function applyMic() {
  if (applying) return;
  applying = true;
  try {
    while (room && useVoice.getState().speak) {
      const active = room;
      const on = wanted;
      if (active.localParticipant.isMicrophoneEnabled !== on)
        await active.localParticipant.setMicrophoneEnabled(on);
      if (room === active && wanted === on) {
        useVoice.setState({ talking: on });
        break;
      }
    }
  } catch {
    wanted = false;
    useVoice.setState({ talking: false });
    useGame.getState().setToast("Mikrofon belum bisa dipakai. Izinkan mikrofon di pengaturan HP.");
  } finally {
    applying = false;
    refresh();
  }
}

export function talk(on: boolean) {
  if (wanted === on) return;
  wanted = on;
  if (on) void getAudioContext()?.resume();
  void applyMic();
}

export function toggleVoiceMute(id: string) {
  const { muted } = useVoice.getState();
  const next = muted.includes(id) ? muted.filter((m) => m !== id) : [...muted, id];
  useVoice.setState({ muted: next });
  try {
    localStorage.setItem(MUTED, JSON.stringify(next));
  } catch {
    /* optional storage */
  }
  room?.remoteParticipants.forEach(listen);
  refresh();
}

export async function reportVoice(id: string) {
  const toast = useGame.getState().setToast;
  try {
    const channel = useChannels.getState().lease?.channel;
    await worldRequest("voice", { action: "report", room: channel, connectionId, target: id });
    if (!useVoice.getState().muted.includes(id)) toggleVoiceMute(id);
    toast("Laporan terkirim. Pemain ini juga dibisukan.");
    return true;
  } catch (e) {
    toast(e instanceof Error ? e.message : "Laporan belum terkirim. Coba lagi.");
    return false;
  }
}

useAudioSettings.subscribe(() => room?.remoteParticipants.forEach(volume));
