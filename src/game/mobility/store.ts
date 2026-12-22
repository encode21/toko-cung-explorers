import { addStamp, PLACE_STAMPS } from "@/game/adventure/place-stamps";
import { rupiah } from "@/game/warung/model";
import { useCommunity } from "../social/community";
import { watching } from "../mandalika/racing";
import { pendingImpact, syncDamage } from "../vehicles/damage";
import { siteAt } from "@/game/venues/layout";
import { trafficEvidence, receiveTicket } from "../traffic/police";
import { localGangId, followVehicleGang } from "@/game/gang/store";
import { syncBoardingClocks } from "../vehicles/boarding";
import { vehicleFor } from "@/game/vehicles/model";
import { remoteVehiclePose, vehicleJumps } from "@/game/vehicles/runtime";
import { useWorkshop } from "../vehicles/workshop";
import { RIDE_MODELS } from "../vehicles/definitions";
import { isShowroomModel } from "@/game/showroom/models";
import { useMountain } from "@/game/mountain/store";
import { inBromo, MALANG_ENTRY, walkingCheckpoint } from "../bromo/model";
import { useBromoTrip } from "../bromo/trip";
import { miniParticipant } from "@/game/minigames/store";
import { isTrafficHost } from "@/game/traffic/traffic-sync";
import { resetVehicles, vehicleHeartbeat } from "@/game/vehicles/runtime";
import type { VehicleAction } from "@/game/vehicles/model";
import { useMissions } from "@/game/missions/store";
import { useClub } from "@/game/club/store";
import { useWarung } from "@/game/warung/store";
import { create } from "zustand";
import { worldRequest } from "@/services/world/client";
import { connectionId, useChannels } from "@/net/channel-store";
import { useNet } from "@/net/net-store";
import { useGame } from "@/state/game-store";
import { useFishing } from "@/game/fishing/store";
import { useDungeon } from "@/game/dungeon/store";
import { useWorldEditor } from "@/game/editor/store";
import { activePair, publicBikeCount, type MobilitySnapshot } from "./model";
import { IDLE_POLL_MS, mobilityPollActive, mobilityStale } from "./poll";

const baseRideModels = RIDE_MODELS.filter((model) => !isShowroomModel(model));
/** Added after the showroom models; an older server rejects every request that lists them. */
const NEWER_MODELS: readonly string[] = [
  "bromo-jeep",
  "viar",
  "truck",
  "baja-ev",
  "cung-raptor",
  "cung-m4-csl",
  "cung-supra",
  "cung-nsx",
  "cung-eclipse-gsx",
  "cung-rx7",
  "cung-taycan",
  "cung-mini",
];

/** Only send models the server knows, so a frontend release ahead of the backend keeps vehicles working. */
function supportedRideModels() {
  const { showroomVehicles, serverVehicleModels } = useMobility.getState();
  const models = showroomVehicles ? RIDE_MODELS : baseRideModels;
  return models.filter((model) =>
    serverVehicleModels ? serverVehicleModels.includes(model) : !NEWER_MODELS.includes(model),
  );
}
const empty: MobilitySnapshot = {
  camping: null,
  race: null,
  helicopter: null,
  canFly: false,
  flying: false,
  carries: [],
  vehicles: [],
  showroomVehicles: false,
};
export const useMobility = create<
  MobilitySnapshot & {
    vehicleLeaving: boolean;
    busy: boolean;
    vertical: number;
    confirmedAt: number;
    error: string;
  }
>(() => ({
  ...empty,
  vehicleLeaving: false,
  busy: false,
  vertical: 0,
  confirmedAt: 0,
  error: "",
}));
let generation = 0;
let running = false;
let inFlight: Promise<void> | null = null;
export function resetMobility() {
  generation++;
  resetVehicles();
  inFlight = null;
  useMobility.setState({
    ...empty,
    vehicleLeaving: false,
    busy: false,
    vertical: 0,
    confirmedAt: 0,
    error: "",
  });
}
export function mobilityAvailable(allowFishing = false) {
  const game = useGame.getState();
  return (
    useChannels.getState().playing &&
    !useMountain.getState().flight &&
    !siteAt(game.playerPos[0], game.playerPos[2]) &&
    !game.sitting &&
    !miniParticipant() &&
    !(useClub.getState().inside && !useClub.getState().outdoor) &&
    !useWarung.getState().inside &&
    !useMissions.getState().session.active?.truck?.driver &&
    !game.pendingTeleport &&
    (allowFishing || !useFishing.getState().open) &&
    !useDungeon.getState().transition &&
    useWorldEditor.getState().mode !== "EDITOR"
  );
}
type MobilityAction =
  | "read"
  | "camp"
  | "race"
  | "request"
  | "accept"
  | "decline"
  | "release"
  | "flight"
  | VehicleAction;

/** Polls never disable controls. User actions wait behind a poll instead of disappearing. */
export async function mobilityCommand(action: MobilityAction, extra: Record<string, unknown> = {}) {
  const ticket = generation;
  if (action === "read") {
    if (inFlight) return inFlight;
    if (useMobility.getState().busy) return;
    return sendCommand(action, extra);
  }
  if (useMobility.getState().busy) return;
  useMobility.setState({ busy: true });
  try {
    await inFlight;
    if (ticket === generation) await sendCommand(action, extra);
  } finally {
    if (ticket === generation) useMobility.setState({ busy: false });
  }
}
/** A regular poll can still carry the position from before reaching a stop, gate or pier. */
export async function syncMobilityPosition(activity?: "fishing") {
  const ticket = generation;
  const channel = useChannels.getState().lease?.channel;
  await inFlight;
  const before = useMobility.getState();
  if (
    !channel ||
    ticket !== generation ||
    before.busy ||
    !mobilityAvailable(activity === "fishing")
  )
    return null;
  await sendCommand("read", {});
  const after = useMobility.getState();
  if (
    ticket !== generation ||
    after.error ||
    after.confirmedAt === before.confirmedAt ||
    useChannels.getState().lease?.channel !== channel
  )
    return null;
  return { channel, connectionId };
}

function sendCommand(action: MobilityAction, extra: Record<string, unknown>) {
  const ticket = generation;
  const task = performCommand(action, extra, ticket);
  inFlight = task;
  void task.finally(() => {
    if (inFlight === task) inFlight = null;
  });
  return task;
}
async function performCommand(
  action: MobilityAction,
  extra: Record<string, unknown>,
  ticket: number,
) {
  const lease = useChannels.getState().lease;
  if (!lease || !lease.channel.startsWith("CHANNEL-") || !useNet.getState().connected) return;
  try {
    const vehiclePose = vehicleHeartbeat();
    const { playerPos, playerGrounded, sittingBenchId } = useGame.getState();
    const available = mobilityAvailable();
    const mobility = useMobility.getState();
    // Reuse the authenticated poll. The server accepts only its own visit's live position.
    const bromoGrounded =
      action === "read" &&
      available &&
      extra["available"] !== false &&
      playerGrounded &&
      inBromo(playerPos[0], playerPos[2]) &&
      !vehiclePose &&
      !mobility.flying &&
      !mobility.vehicleLeaving &&
      !vehicleFor(mobility.vehicles ?? [], connectionId) &&
      !activePair(mobility.carries, connectionId) &&
      !useBromoTrip.getState().horse &&
      !!walkingCheckpoint(playerPos);
    const convoy = useCommunity.getState().ride?.id;
    const result = await worldRequest<MobilitySnapshot>("mobility", {
      action,
      room: lease.channel,
      connectionId,
      position: playerPos,
      ...(inBromo(playerPos[0], playerPos[2]) ? { campWatch: true } : {}),
      ...(sittingBenchId?.startsWith("camp-") ? { campSeat: sittingBenchId } : {}),
      ...(bromoGrounded ? { bromoGrounded: true } : {}),
      gang: localGangId(),
      available,
      vehiclePose,
      workshopVehicleId: useWorkshop.getState().service?.id,
      passport: action === "read" && available && !vehiclePose,
      ...(convoy ? { convoy } : {}),
      raceWatch: watching(mobility.race),
      vehicleDent: pendingImpact(useMobility.getState().vehicles ?? []),
      traffic: vehiclePose && !vehiclePose.gang ? trafficEvidence(mobilityNow()) : undefined,
      vehicleModels: supportedRideModels(),
      ...extra,
    });
    if (ticket !== generation || useChannels.getState().lease?.channel !== lease.channel) return;
    const previous = useMobility.getState();
    if (convoy && convoy === useCommunity.getState().ride?.id)
      useCommunity.setState({ ride: result.convoy ?? null });
    if (result.stamp) {
      addStamp(result.stamp);
      const place = PLACE_STAMPS[result.stamp]?.name;
      useGame
        .getState()
        .setToast(
          `Stempel baru${place ? `: ${place}` : ""} di Paspor Petualangan!${result.stampKas ? ` +${rupiah(result.stampKas)} Kas` : ""}`,
        );
    }
    // The best replay is only sent once, when the server arms a new lap.
    if (
      result.race?.status === "running" &&
      result.race.id === previous.race?.id &&
      previous.race?.ghost
    ) {
      result.race.ghost = previous.race.ghost;
      if (previous.race.ghostModel) result.race.ghostModel = previous.race.ghostModel;
    }
    if (!result.race && !watching(previous.race)) result.race = previous.race ?? null;
    const confirmedAt = performance.now();
    if (previous.serverTime && result.serverTime && previous.vehicles && result.vehicles) {
      const previousNow = previous.serverTime + confirmedAt - previous.confirmedAt;
      syncBoardingClocks(previous.vehicles, result.vehicles, result.serverTime - previousNow);
    }
    useMobility.setState({
      ...result,
      vehiclePoolSize: result.vehiclePoolSize ?? 2,
      ...(extra["available"] === false ? { vehicleLeaving: false } : {}),
      confirmedAt,
      error: "",
    });
    syncDamage(result.vehicles ?? []);
    if (result.traffic) receiveTicket(result.traffic.ticket);
    const ride = vehicleFor(result.vehicles ?? [], connectionId);
    if (
      vehiclePose === MALANG_ENTRY &&
      ride &&
      vehicleJumps.get(ride.id) === MALANG_ENTRY &&
      inBromo(ride.pose.x, ride.pose.z)
    ) {
      vehicleJumps.set(ride.id, ride.pose);
    }
    if (ride) void followVehicleGang(ride, remoteVehiclePose(ride));
    if (action === "request") useGame.getState().setToast("Undangan gendong terkirim.");
  } catch (error) {
    if (ticket !== generation) return;
    const message =
      action === "read"
        ? "Kontrol belum tersambung. Mencoba menghubungkan kembali…"
        : error instanceof Error
          ? error.message
          : "Interaksi belum berhasil.";
    useMobility.setState({ error: message });
    if (action !== "read") useGame.getState().setToast(message);
  }
}
export function releaseCarry() {
  const pair = activePair(useMobility.getState().carries, connectionId);
  if (pair) void mobilityCommand("release", { id: pair.id });
}
export function startMobility() {
  if (running) return () => {};
  running = true;
  resetMobility();
  let lastPoll = 0;
  const tick = () => {
    const state = useMobility.getState();
    const now = performance.now();
    const pos = useGame.getState().playerPos;
    const active =
      state.camping?.list.some((c) => Math.hypot(pos[0] - c.x, pos[2] - c.z) < 15) ||
      mobilityPollActive(state, connectionId, pos);
    if (
      mobilityStale(
        state.confirmedAt ? now - state.confirmedAt : 0,
        useNet.getState().connected,
        active,
        !!vehicleFor(state.vehicles ?? [], connectionId),
      )
    ) {
      // Stop movement on stale authority, but keep the known capability/button visible.
      // Account/room teardown still fully clears it via resetMobility().
      generation++;
      inFlight = null;
      useMobility.setState({
        flying: false,
        carries: [],
        vehicles: [],
        vertical: 0,
        confirmedAt: 0,
        busy: false,
        error: "Koneksi terputus. Kontrol akan aktif setelah tersambung kembali.",
      });
    }
    // Idle players (no vehicle, carry or flight nearby) poll less often; reconnecting stays every second.
    if (!active && useMobility.getState().confirmedAt && now - lastPoll < IDLE_POLL_MS) return;
    if (state.race?.status === "running" && now - lastPoll < 450) return;
    lastPoll = now;
    if (state.vehicleLeaving) void mobilityCommand("read", { available: false });
    else if (
      state.confirmedAt &&
      state.vehicles &&
      publicBikeCount(state.vehicles) < (state.vehiclePoolSize ?? 2) &&
      isTrafficHost()
    )
      void mobilityCommand("vehicle-spawn");
    else void mobilityCommand("read");
  };
  tick();
  const timer = window.setInterval(tick, 1000);
  const racing = window.setInterval(() => {
    if (useMobility.getState().race?.status === "running") tick();
  }, 500);
  return () => {
    window.clearInterval(timer);
    window.clearInterval(racing);
    running = false;
    resetMobility();
  };
}

export function mobilityNow() {
  const s = useMobility.getState();
  return s.serverTime ? s.serverTime + performance.now() - s.confirmedAt : Date.now();
}
