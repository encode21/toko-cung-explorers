import { pilotAt, RENTAL_FEE, type HelicopterLease, type Pilot } from "./flights";
import { worldRequest } from "@/services/world/client";
import { useWarung } from "@/game/warung/store";
import { createId } from "@/lib/id";
import { SHOWROOM_WAYPOINT } from "@/game/showroom/layout";
import { MOUNTAIN_OUTFITS, nearMountainOutfits, type MountainOutfitId } from "./outfits";
import { recordSummitVisit, resetSummitTracking, useSummitLeaderboard } from "./leaderboard";
import { create } from "zustand";
import { useGame } from "@/state/game-store";
import { useHud } from "@/state/hud-store";
import { gameUiBlocked } from "@/state/game-ui-store";
import { connectionId, useChannels } from "@/net/channel-store";
import { useControls } from "@/game/player/control-state";
import { useTouchDrive } from "@/game/player/touch-drive";
import { useDungeon } from "@/game/dungeon/store";
import { useClub } from "@/game/club/store";
import { mobilityNow, syncMobilityPosition, useMobility } from "@/game/mobility/store";
import { useFishing } from "@/game/fishing/store";
import { useMissions } from "@/game/missions/store";
import { useRecovery } from "@/game/player/recovery";
import { useWorldEditor } from "@/game/editor/store";
import { vehicleFor } from "@/game/vehicles/model";
import { reducedMotion } from "@/game/vehicles/visual";
import { miniParticipant } from "@/game/minigames/store";
import { advanceMountainProgress, emptyMountainProgress, type MountainProgress } from "./progress";
import {
  CITY_HELIPAD,
  MOUNTAIN_HELIPAD,
  YACHT_DOCKS,
  MOUNTAIN_CHECKPOINTS,
  isMountainPosition,
  mountainRespawn,
  type WorldLocation,
  type YachtPort,
} from "./model";
import {
  SPEEDBOAT_BERTHS,
  SPEEDBOAT_DOCKS,
  type SpeedboatBerth,
  type SpeedboatPort,
} from "../seribu/speedboat-docks";
import { playMountainCue } from "./audio";

export const CROSSING_MS = 7600;
type Crossing =
  | { mode: "helicopter"; from: WorldLocation; to: WorldLocation }
  | { mode: "yacht"; from: YachtPort; to: YachtPort }
  | { mode: "speedboat"; from: SpeedboatPort; to: SpeedboatPort; berth: SpeedboatBerth };
export type MountainFlight = Crossing & {
  landing?: BromoLanding;
  arriving?: boolean;
  pilot?: Pilot;
  startedAt: number;
  room: string | null;
};
interface MountainState extends MountainProgress {
  pulseAt: number;
  summitOpen: boolean;
  returnToBasecamp: () => void;
  flight: MountainFlight | null;
  yachtPicker: boolean;
  boarding: { from: WorldLocation; requestId: string; busy: boolean; error: string } | null;
  outfit: MountainOutfitId | null;
  chooseOutfit: (outfit: MountainOutfitId | null) => void;
  summitBoardEquipped: boolean;
  flashlightOwned: boolean;
  flashlightEquipped: boolean;
  flashlightOn: boolean;
  reach: (checkpoint: number, bodyPosition?: readonly [number, number, number]) => void;
  equipFlashlight: () => void;
  toggleFlashlight: () => void;
  stowFlashlight: () => void;
  respawn: () => void;
  resetRun: () => void;
}
export function helicopterPad(location: WorldLocation) {
  return location === "city" ? CITY_HELIPAD : MOUNTAIN_HELIPAD;
}
export function nearHelicopter(location: WorldLocation) {
  return nearBoarding(helicopterPad(location).boarding);
}
export function nearYacht(location: YachtPort) {
  return nearBoarding(
    YACHT_DOCKS[location].boarding,
    location === "seribu" ? YACHT_DOCKS.seribu.radius : undefined,
  );
}
function speedboatBerth(location: SpeedboatPort) {
  return SPEEDBOAT_BERTHS[location].find(({ boarding, radius }) => nearBoarding(boarding, radius));
}
export function nearSpeedboat(location: SpeedboatPort) {
  return !!speedboatBerth(location);
}
function nearBoarding(b: readonly [number, number, number], radius = 3.5) {
  const p = useGame.getState().playerPos;
  return Math.hypot(p[0] - b[0], p[2] - b[2]) <= radius && Math.abs(p[1] - 0.83 - b[1]) <= 1.5;
}
// atArrival: the player was locked in flight, so a background mobility request (e.g. auto vehicle-spawn) is not an activity.
function activityBlock(atArrival = false) {
  if (useDungeon.getState().data?.instance || useDungeon.getState().transition)
    return "Selesaikan atau keluar dari misi Principal dahulu.";
  if (useClub.getState().inside) return "Keluar dari venue dahulu.";
  const mobility = useMobility.getState();
  if (
    mobility.flying ||
    (!atArrival && mobility.busy) ||
    mobility.carries.some((p) => p.carrier === connectionId || p.passenger === connectionId)
  )
    return "Turun dari mode terbang atau gendong dahulu.";
  if (vehicleFor(mobility.vehicles ?? [], connectionId)) return "Turun dari kendaraan dahulu.";
  if (miniParticipant()) return "Keluar dari ronde permainan dahulu.";
  if (useFishing.getState().open) return "Selesaikan memancing dahulu.";
  if (useMissions.getState().session.active?.truck) return "Selesaikan pengiriman truk dahulu.";
  if (useRecovery.getState().busy) return "Tunggu sampai kembali ke spawn.";
  return null;
}
function available() {
  const g = useGame.getState();
  return (
    useChannels.getState().playing &&
    useControls.getState().playerReady &&
    useWorldEditor.getState().mode === "PLAYER" &&
    !g.pendingTeleport &&
    !g.sitting &&
    g.overlay === "none" &&
    !useHud.getState().sheet &&
    !useHud.getState().principalPanel &&
    !gameUiBlocked()
  );
}
export function helicopterBlockReason() {
  return activityBlock();
}
function canUseFlashlight() {
  const p = useGame.getState().playerPos;
  return (
    available() &&
    !useMountain.getState().flight &&
    !activityBlock() &&
    isMountainPosition(p[0], p[2])
  );
}
export const useMountain = create<MountainState>((set, get) => ({
  ...emptyMountainProgress(),
  pulseAt: 0,
  summitOpen: false,
  returnToBasecamp: () => {
    const game = useGame.getState();
    if (
      !get().completed ||
      get().flight ||
      game.pendingTeleport ||
      activityBlock() ||
      !useChannels.getState().playing ||
      !isMountainPosition(game.playerPos[0], game.playerPos[2])
    )
      return;
    resetSummitTracking();
    set({ ...emptyMountainProgress(), pulseAt: 0, summitOpen: false });
    useTouchDrive.getState().reset();
    useControls.setState({ jumpQueued: false });
    game.requestTeleport([...MOUNTAIN_HELIPAD.spawn]);
    game.setToast("Kembali ke basecamp. Siap mendaki lagi!");
  },
  boarding: null,
  yachtPicker: false,
  flight: null,
  outfit: null,
  chooseOutfit: (outfit) => {
    const p = useGame.getState().playerPos;
    if (
      get().flight ||
      !useChannels.getState().playing ||
      !isMountainPosition(p[0], p[2]) ||
      !nearMountainOutfits(p) ||
      (outfit !== null && !MOUNTAIN_OUTFITS.some((item) => item.id === outfit))
    )
      return;
    set({ outfit });
    useGame
      .getState()
      .setToast(
        outfit
          ? `Outfit ${MOUNTAIN_OUTFITS.find((item) => item.id === outfit)!.name} dipakai selama di gunung.`
          : "Kembali memakai outfit sendiri.",
      );
  },
  summitBoardEquipped: false,
  flashlightOwned: false,
  flashlightEquipped: false,
  flashlightOn: false,
  reach: (reached, bodyPosition = useGame.getState().playerPos) => {
    const previous = get();
    if (previous.flight) return;
    const next = advanceMountainProgress(previous, reached);
    if (next === previous) return;
    set({
      checkpoint: next.checkpoint,
      completed: next.completed,
      pulseAt: Date.now(),
      summitOpen: next.completed,
    });
    recordSummitVisit(reached, bodyPosition);
    playMountainCue(next.completed ? "summit" : "checkpoint");
    useGame
      .getState()
      .setToast(
        next.completed
          ? "Selamat, kamu sampai di puncak!"
          : `CP ${reached} aktif · ${MOUNTAIN_CHECKPOINTS.find((p) => p.id === reached)?.name ?? "Pos pendakian"}`,
      );
  },
  equipFlashlight: () => {
    if (!get().flashlightOwned || !canUseFlashlight()) return;
    set({ flashlightEquipped: true, summitBoardEquipped: false });
  },
  toggleFlashlight: () => {
    if (!get().flashlightOwned || !get().flashlightEquipped || !canUseFlashlight()) return;
    set({ flashlightOn: !get().flashlightOn });
    playMountainCue("flashlight");
  },
  stowFlashlight: () => set({ flashlightEquipped: false, flashlightOn: false }),
  respawn: () => {
    const p = useGame.getState().playerPos;
    if (!isMountainPosition(p[0], p[2]) || get().flight || activityBlock() || !available()) return;
    useTouchDrive.getState().reset();
    useControls.setState({ jumpQueued: false });
    useGame.getState().requestTeleport(mountainRespawn(get().checkpoint));
    useGame
      .getState()
      .setToast(get().checkpoint ? `Kembali ke CP ${get().checkpoint}.` : "Kembali ke basecamp.");
  },
  resetRun: () => {
    if (!available() || get().flight || activityBlock() || !nearHelicopter("mountain")) return;
    resetSummitTracking();
    set({ ...emptyMountainProgress(), pulseAt: 0 });
    useGame.getState().setToast("Pendakian baru dimulai dari basecamp.");
  },
}));

/** A hotbar selection readies and lights the item; selecting it again puts it away. */
export function toggleFlashlightItem() {
  if (!canUseFlashlight()) return;
  const mountain = useMountain.getState();
  if (mountain.flashlightEquipped) mountain.stowFlashlight();
  else {
    mountain.equipFlashlight();
    if (!useMountain.getState().flashlightOn) useMountain.getState().toggleFlashlight();
  }
}

/** A collectible is usable only after an authenticated server total confirms a summit. */
export function toggleSummitBoardItem() {
  if (!canUseFlashlight()) return;
  if (!useSummitLeaderboard.getState().loaded || useSummitLeaderboard.getState().ownSummits < 1) {
    useGame.getState().setToast("Papan summit tersedia setelah pendakian tercatat.");
    return;
  }
  useMountain.setState((state) => ({
    summitBoardEquipped: !state.summitBoardEquipped,
    flashlightEquipped: false,
    flashlightOn: false,
  }));
}

/** Called by the shared F/touch action resolver; distance and activity are rechecked here. */
export function boardHelicopter(from: WorldLocation) {
  if (
    !available() ||
    useMountain.getState().flight ||
    useMountain.getState().boarding ||
    !nearHelicopter(from)
  )
    return;
  const blocked = activityBlock();
  if (blocked) return useGame.getState().setToast(blocked);
  useMountain.setState({ boarding: { from, requestId: createId(), busy: false, error: "" } });
}

type Receipt = {
  helicopter: HelicopterLease;
  serverTime: number;
  kas: { cash: number | null; savings: number };
};
type BromoLanding = { scene: "bromo"; checkpoint: true; position: [number, number, number] };
export const BROMO_FARE = 200000;
/** Load the Bromo scene and place the player at the server-authorized landing. */
async function enterBromo(landing: BromoLanding, trip?: MountainFlight) {
  const lease = useChannels.getState().lease;
  if (!lease || (trip && lease.channel !== trip.room)) return;
  const { loadBromo } = await import("@/game/bromo/model");
  await loadBromo();
  const { applyResume } = await import("@/game/player/resume");
  if (
    useChannels.getState().lease?.channel !== lease.channel ||
    (trip && (!useChannels.getState().playing || useMountain.getState().flight !== trip))
  )
    return;
  await applyResume({ ...lease, visit: null, resume: landing });
  useHud.getState().setSheet(null);
}

/** "Lanjut ke Bromo": resume the saved Bromo trip from Jakarta. */
export async function resumeBromo() {
  const session = await syncMobilityPosition();
  const blocked = activityBlock();
  if (!session || blocked) throw new Error(blocked ?? "Tunggu posisi tersambung, lalu coba lagi.");
  const { landing } = await worldRequest<{ landing: BromoLanding }>("bromo", {
    action: "resume",
    room: session.channel,
    connectionId: session.connectionId,
  });
  if (session.channel !== useChannels.getState().lease?.channel) return;
  await enterBromo(landing);
  useGame.getState().setToast("Lanjut ke Bromo.");
}

export async function bookFlight(action: "shuttle" | "rent" | "bromo") {
  const order = useMountain.getState().boarding;
  if (!order || order.busy || useMountain.getState().flight) return;
  const { from, requestId } = order;
  const ticket = { ...order, busy: true, error: "" };
  useMountain.setState({ boarding: ticket });
  try {
    const session = await syncMobilityPosition();
    if (useMountain.getState().boarding !== ticket) return;
    if (!session || activityBlock() || !nearHelicopter(from))
      throw new Error("Dekati pintu helikopter dan pastikan koneksi aktif.");
    const receipt = await worldRequest<Receipt & { landing: BromoLanding }>("flights", {
      ...session,
      action,
      from,
      requestId,
      ...(action === "rent"
        ? { fare: RENTAL_FEE }
        : action === "bromo"
          ? { fare: BROMO_FARE }
          : {}),
    });
    if (
      useMountain.getState().boarding !== ticket ||
      session.channel !== useChannels.getState().lease?.channel
    )
      return;
    if (action === "shuttle") {
      depart({ from, mode: "helicopter", to: from === "city" ? "mountain" : "city" });
      return;
    }
    const { cash, savings } = receipt.kas;
    const lease = receipt.helicopter;
    useWarung.setState(({ data }) =>
      data
        ? {
            data: {
              ...data,
              savings,
              warung: data.warung && cash !== null ? { ...data.warung, cash } : data.warung,
            },
          }
        : {},
    );
    if (action === "bromo") {
      depart({ from, mode: "helicopter", to: "mountain" }, receipt.landing);
      return;
    }
    useMobility.setState({ helicopter: lease, vertical: 0 });
    const pilot = pilotAt(from, requestId, lease.expiresAt - receipt.serverTime);
    resetSummitTracking();
    resetControls();
    useGame.getState().setNearby(null);
    useMountain.setState({
      boarding: null,
      flight: {
        from,
        to: from,
        mode: "helicopter",
        pilot,
        startedAt: Date.now(),
        room: session.channel,
      },
    });
  } catch (e) {
    if (useMountain.getState().boarding === ticket)
      useMountain.setState({
        boarding: { ...order, error: e instanceof Error ? e.message : "Sewa belum terkonfirmasi." },
      });
  }
}

function resetControls() {
  useTouchDrive.getState().reset();
  useControls.setState({ jumpQueued: false });
  useMountain.getState().stowFlashlight();
  useMountain.setState({ summitBoardEquipped: false });
}

export function boardSpeedboat(from: SpeedboatPort) {
  const berth = speedboatBerth(from);
  if (!available() || useMountain.getState().flight || !berth) return;
  const reason = activityBlock();
  if (reason) return useGame.getState().setToast(reason);
  depart({ from, berth, mode: "speedboat", to: from === "city" ? "seribu" : "city" });
}

export function boardYacht(from: YachtPort) {
  if (!available() || useMountain.getState().flight || !nearYacht(from)) return;
  const reason = activityBlock();
  if (reason) return useGame.getState().setToast(reason);
  if (from === "city") useMountain.setState({ yachtPicker: true });
  else depart({ from, mode: "yacht", to: "city" });
}

export function chooseYacht(to: Exclude<YachtPort, "city">) {
  if (!useMountain.getState().yachtPicker) return;
  useMountain.setState({ yachtPicker: false });
  const reason = activityBlock();
  if (reason) return useGame.getState().setToast(reason);
  if (!nearYacht("city") || useGame.getState().pendingTeleport || useMountain.getState().flight)
    return;
  depart({ from: "city", mode: "yacht", to });
}

function depart(route: Crossing, landing?: BromoLanding) {
  resetControls();
  const trip: MountainFlight = {
    ...route,
    ...(landing && { landing }),
    startedAt: Date.now(),
    room: useChannels.getState().lease?.channel ?? null,
  };
  useMountain.setState({ boarding: null, flight: trip });
  if (reducedMotion()) finishCrossing(trip);
}

export function finishCrossing(flight: MountainFlight) {
  if (useMountain.getState().flight !== flight || flight.pilot || flight.arriving) return;
  const game = useGame.getState();
  // A paid charter already has a saved landing. Skipping must not repeat the booking.
  if (flight.landing) {
    const arriving = { ...flight, arriving: true };
    useMountain.setState({ flight: arriving });
    void enterBromo(flight.landing, arriving)
      .catch(() => {
        if (useMountain.getState().flight === arriving)
          game.setToast("Medan belum siap. Pilih Lanjut ke Bromo untuk meneruskan perjalanan.");
      })
      .finally(() => {
        if (useMountain.getState().flight === arriving) useMountain.setState({ flight: null });
      });
    return;
  }
  const atDeparture =
    flight.mode === "speedboat"
      ? speedboatBerth(flight.from) === flight.berth
      : flight.mode === "yacht"
        ? nearYacht(flight.from)
        : nearHelicopter(flight.from);
  if (
    !useChannels.getState().playing ||
    (useChannels.getState().lease?.channel ?? null) !== flight.room ||
    !atDeparture ||
    activityBlock(true) ||
    game.pendingTeleport
  ) {
    useMountain.setState({ flight: null });
    game.setToast("Perjalanan dibatalkan. Coba lagi di titik keberangkatan.");
    return;
  }
  resetSummitTracking();
  useMountain.setState({
    flight: null,
    ...(flight.to === "mountain"
      ? { ...emptyMountainProgress(), pulseAt: 0, summitOpen: false, flashlightOwned: true }
      : { outfit: null, summitBoardEquipped: false }),
  });
  if (flight.to !== "city" || game.waypoint !== SHOWROOM_WAYPOINT) game.setWaypoint(null);
  const destination =
    flight.mode === "speedboat"
      ? SPEEDBOAT_DOCKS[flight.to]
      : flight.mode === "yacht"
        ? YACHT_DOCKS[flight.to]
        : helicopterPad(flight.to);
  game.requestTeleport([...destination.spawn]);
  game.setToast(
    flight.to === "seribu"
      ? "Selamat datang di Kepulauan Seribu! Naik speedboat di dermaga ini untuk pulang."
      : flight.to === "mandalika"
        ? "Selamat datang di Mandalika! Panggil kendaraan lewat Garasi setelah turun dari dermaga."
        : flight.to === "mountain"
          ? flight.mode === "yacht"
            ? "Tiba di pantai Gunung Cung. Mulai pendakian di basecamp."
            : "Tiba di helipad Gunung Cung."
          : flight.mode !== "helicopter"
            ? "Tiba di Dermaga Cung."
            : "Tiba di Helipad Kota.",
  );
}

export function landHelicopter(flight: MountainFlight) {
  const p = flight.pilot;
  if (!p || useMountain.getState().flight !== flight) return;
  useMountain.setState({ flight: null });
  resetControls();
  const game = useGame.getState();
  const [x, y, z] = p.safe;
  game.setPlayerPos([x, y, z], false, p.yaw);
  game.requestTeleport([x, y, z]);
  game.setToast("Pilot Ardi • Sewa selesai. Saya bawa helikopter kembali ke helipad.");
  const position: [number, number, number] = [p.x, p.y, p.z];
  useMobility.setState({
    vertical: 0,
    helicopter: { from: p.from, returnFrom: position, expiresAt: mobilityNow() + 12000 },
  });
  const release = (attempt: number) =>
    void worldRequest<{ helicopter: HelicopterLease | null }>("flights", {
      action: "land",
      from: p.from,
      position,
      channel: flight.room,
      connectionId,
      requestId: p.requestId,
    })
      .then(({ helicopter }) => {
        if (useChannels.getState().lease?.channel === flight.room)
          useMobility.setState({ helicopter });
      })
      .catch(() => {
        if (useChannels.getState().lease?.channel !== flight.room) return;
        if (attempt < 3) window.setTimeout(() => release(attempt + 1), 2000 * (attempt + 1));
        else game.setToast("Koneksi ke helipad terputus. Sewa akan berakhir otomatis.");
      });
  release(0);
}
export function resetMountainSession() {
  resetSummitTracking(true);
  useMountain.setState({
    ...emptyMountainProgress(),
    pulseAt: 0,
    summitOpen: false,
    boarding: null,
    yachtPicker: false,
    flight: null,
    outfit: null,
    summitBoardEquipped: false,
    flashlightOwned: false,
    flashlightEquipped: false,
    flashlightOn: false,
  });
}
