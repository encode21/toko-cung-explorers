import { useFishing, type Action, type Pull } from "./state";
import { takeEnergy, useEnergy } from "@/game/energy/store";
import { energyBand } from "@/game/energy/model";
import { worldRequest } from "@/services/world/client";
import { useProfile } from "@/identity/profile-store";
import { useChannels, connectionId } from "@/net/channel-store";
import { useGame } from "@/state/game-store";
import { syncMobilityPosition } from "@/game/mobility/store";
import { createId } from "@/lib/id";
import { atFishingSpot, fishingPhase, type FishingSnapshot } from "./model";
import { SHOW_MS } from "./display";
import { castMs, clamp01, escapeProgress } from "./float";
import { reelTap } from "./reel";
import { timingZone } from "../timing-ring";

export { useFishing } from "./state";

let generation = 0;
export const fishingNow = () => performance.now() + useFishing.getState().clockOffset;
// The tackle, touch controls and keyboard share the same landing time.
export function castProgress(start: number | null) {
  return start === null ? 1 : clamp01((performance.now() - start) / castMs);
}
function session() {
  return { room: useChannels.getState().lease?.channel, connectionId };
}
async function request(action: Action, castId: string, pull?: Pull) {
  if (useFishing.getState().busy) return;
  const account = useProfile.getState().profile?.id;
  const context = session();
  if (!context.room || !account) {
    useFishing.setState({ error: "Masuk ke channel dunia untuk memancing." });
    return;
  }
  const ticket = ++generation;
  useFishing.setState({
    busy: true,
    error: null,
    pending: { action, castId, pull },
    ...(action === "cast" ? { tapTimes: [] } : {}),
  });
  try {
    // Refresh on casts and their retries only. A round trip during a pull would skew its timing.
    if (action === "cast") {
      const synced = await syncMobilityPosition("fishing");
      if (ticket !== generation) return;
      if (!atFishingSpot(useGame.getState().playerPos)) return closeFishing();
      if (synced?.channel !== context.room || synced.connectionId !== context.connectionId)
        throw new Error("Posisi belum terhubung. Coba lagi untuk memperbaruinya.");
    }
    const sent = performance.now();
    const data = await worldRequest<FishingSnapshot>("fishing", {
      ...context,
      action,
      ...(action === "cast" ? { mode: "float" } : {}),
      ...pull,
      castId,
      rodId: useFishing.getState().rodId,
    });
    if (
      ticket !== generation ||
      account !== useProfile.getState().profile?.id ||
      context.room !== session().room
    ) {
      // Cancel may have reached the server before an in-flight cast was created.
      if (action === "cast" && account === useProfile.getState().profile?.id)
        void worldRequest("fishing", { ...context, action: "cancel", castId }).catch(() => {});
      return;
    }
    takeEnergy(data);
    let miss = null;
    if (pull && data.cast?.status === "missed") {
      const zone = timingZone(data.cast, pull.pulledAt);
      if (data.cast.shadow)
        miss = pull.pulledAt < data.cast.biteAt ? "Terlalu cepat." : "Terlambat.";
      else if (zone === "green") miss = "Tarikan terlambat sampai ke server.";
      else if (zone === "yellow") miss = "Hampir! Masih di kuning.";
      else miss = pull.pulledAt < data.cast.greenAt ? "Terlalu cepat." : "Terlambat.";
    }
    useFishing.setState({
      data,
      miss,
      tapTimes: [],
      ...(action === "cast" ? { castStarted: performance.now() } : {}),
      revealStarted:
        action === "reel" && data.catch && data.cast?.status === "caught"
          ? performance.now()
          : null,
      clockOffset: data.serverNow - (sent + performance.now()) / 2,
      busy: false,
      pending: null,
    });
  } catch (e) {
    if (ticket !== generation) return;
    // Too tired to cast: repeat the way home, even if it was dismissed before.
    if (action === "cast" && energyBand(useEnergy.getState()) === "critical")
      useEnergy.setState({ rest: true });
    useFishing.setState({
      busy: false,
      error: e instanceof Error ? e.message : "Koneksi terputus. Coba lagi.",
    });
  }
}
export async function openFishing() {
  if (!atFishingSpot(useGame.getState().playerPos)) return;
  if (useFishing.getState().open) return;
  useFishing.setState({
    open: true,
    data: null,
    tapTimes: [],
    castStarted: null,
    error: null,
    miss: null,
    trophy: null,
    trophyId: null,
  });
  // A cast already returns the full snapshot, including gear and inventory.
  await castFishing();
}
function castFishing() {
  if (!atFishingSpot(useGame.getState().playerPos)) return closeFishing();
  return request("cast", createId());
}
export function retryFishing() {
  const pending = useFishing.getState().pending;
  return pending ? request(pending.action, pending.castId, pending.pull) : castFishing();
}
/** Movement never waits for the network. In-flight responses cannot reopen the activity. */
export function closeFishing() {
  const state = useFishing.getState();
  if (!state.open && !state.busy) return;
  ++generation;
  const castId = state.pending?.castId ?? state.data?.cast?.id;
  useFishing.setState({
    open: false,
    browsing: false,
    busy: false,
    data: null,
    tapTimes: [],
    revealStarted: null,
    pending: null,
    error: null,
  });
  if (castId)
    void worldRequest("fishing", { ...session(), action: "cancel", castId }).catch(() => {});
}
useProfile.subscribe((s, previous) => {
  if (s.profile?.id !== previous.profile?.id) {
    ++generation;
    useFishing.setState({
      open: false,
      browsing: false,
      busy: false,
      data: null,
      tapTimes: [],
      revealStarted: null,
      pending: null,
      error: null,
      rodId: "bamboo",
      carryRod: false,
      trophy: null,
      trophyId: null,
    });
  }
});
useChannels.subscribe((s, previous) => {
  if (s.lease?.channel !== previous.lease?.channel || (previous.playing && !s.playing)) {
    closeFishing();
    useFishing.setState({ trophy: null, trophyId: null });
  }
});

/** Shared by touch, keyboard and the tracker; never queues a jump during fishing. */
export function fishingAction() {
  const state = useFishing.getState();
  if (!state.open || state.busy || state.browsing || state.revealStarted !== null) return;
  if (state.error) return retryFishing();
  const cast = state.data?.cast;
  if (cast && castProgress(state.castStarted) < 1) return;
  const pulledAt = Math.round(fishingNow());
  const phase = fishingPhase(cast ?? null, pulledAt);
  if (cast && phase === "missed" && escapeProgress(cast, state.data!.serverNow, pulledAt) < 1)
    return;
  if (!cast || (phase !== "waiting" && phase !== "bite")) return castFishing();
  const pull = { step: cast.step, pulledAt };
  if (!cast.shadow) return request("reel", cast.id, pull);
  if (phase === "waiting") return request("reel", cast.id, { ...pull, tapTimes: [pulledAt] });

  // Give immediate feedback, then submit all taps together so network latency
  // doesn't consume the player's strike window between pulls.
  const tap = reelTap(cast, state.tapTimes, pulledAt);
  if (!tap) return;
  useFishing.setState({ tapTimes: tap.tapTimes });
  if (tap.complete) return request("reel", cast.id, { ...pull, tapTimes: tap.tapTimes });
}

let showSequence = 0;
let showTimer: ReturnType<typeof setTimeout> | undefined;

/** Refresh one short-lived speech bubble. No chat message, inventory change or new catch. */
export function showTrophy() {
  const { trophy } = useFishing.getState();
  if (!trophy) return;
  showSequence = (showSequence % 2147483647) + 1;
  const showing = { ...trophy, show: showSequence };
  useFishing.setState({ trophy: showing });
  clearTimeout(showTimer);
  showTimer = setTimeout(() => {
    if (useFishing.getState().trophy !== showing) return;
    const { fishId, bestCm, proof } = showing;
    useFishing.setState({ trophy: { fishId, bestCm, proof } });
  }, SHOW_MS);
}

/** The server already credited this catch. Showing it uses the signed size of this fish. */
export function finishCatch(show: boolean) {
  const s = useFishing.getState(),
    landed = s.data?.catch;
  if (!s.open || !landed || s.revealStarted === null || !s.data) return;
  if (show) {
    const proof =
      landed.proof ??
      s.data.collection.find((row) => row.fishId === landed.fishId && row.bestCm === landed.sizeCm)
        ?.proof;
    if (!proof) return;
    useFishing.setState({
      trophy: { fishId: landed.fishId, bestCm: landed.sizeCm, proof },
      trophyId: s.data.cast?.id ?? null,
    });
    closeFishing();
    showTrophy();
  } else useFishing.setState({ revealStarted: null, data: { ...s.data, cast: null, catch: null } });
}
