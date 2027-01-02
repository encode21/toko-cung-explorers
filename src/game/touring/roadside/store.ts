import { create } from "zustand";
import { syncMobilityPosition } from "@/game/mobility/store";
import { syncWallet } from "@/game/bromo/actions";
import { playWarungSfx } from "@/game/audio/sfx";
import { connectionId, useChannels } from "@/net/channel-store";
import { worldRequest } from "@/services/world/client";
import { useGame } from "@/state/game-store";
import type { TimingTarget } from "@/game/timing-ring";
import { useMobility } from "@/game/mobility/store";
import { VEHICLE_DEFINITIONS, type VehicleKind } from "@/game/vehicles/definitions";
import { vehicleDoorPath, type ApproachPoint } from "@/game/vehicles/boarding-path";
import { vehicleTransitioning, type RidePose } from "@/game/vehicles/model";
import {
  leaveVehicle,
  ownVehicle,
  renderedVehicles,
  vehicleWalkClear,
} from "@/game/vehicles/runtime";
import { PATCH_PRICE, type RoadStall, type Workshop } from "./places";
import { CAUGHT_MS, startHandover } from "./handover";
import { endTyreWork, startTyreWork, tyreName, tyrePlace } from "./tyre-work";
import { boxesFilled, tripBoxes, tripDay, tripStopAt } from "../trip-stops";
import type { RoadEvent } from "./events";

export type Parcel = { from: string; to: string; pay: number; until: number };
export type Trip = { day: string; stops: string[] };
type State = {
  parcel: Parcel | null;
  /** Missing from a server that does not know the card yet. */
  trip?: Trip;
  cash: number | null;
  savings: number;
  paid?: number;
  /** The incident window that was paid for. */
  window?: number;
  convoy?: boolean;
  full?: boolean;
};
type Patch = { job: "own" | "help"; round: number; start: number; target: TimingTarget };
/** The vehicle as it stood when the driver paid. */
type Service = { shop: string; id: string; model: VehicleKind; pose: RidePose; tyres: number[] };
export const PATCH_ROUNDS = 3;

export const useRoadside = create(() => ({
  /** Own vehicle with a punctured tyre. Lasts until it is patched or the game reloads. */
  flat: null as string | null,
  /** Its punctured wheels, as indices into the model's wheels. */
  tyres: [] as number[],
  patch: null as Patch | null,
  /** The wheel that the player walks to or works on. */
  wheel: null as string | null,
  /** A paid repair that the people at the stand carry out. */
  service: null as Service | null,
  chat: null as { shop: string; text: string; until: number } | null,
  parcel: null as Parcel | null,
  trip: null as Trip | null,
  /** The stop that was just paid, until the player leaves it or closes the notice. */
  arrival: null as { title: string; note: string } | null,
  busy: false,
  /** Riders this player already got moving: "site:window". */
  helped: [] as string[],
  helping: null as RoadEvent | null,
}));
export const eventKey = (e: RoadEvent) => `${e.site.id}:${e.window}`;

async function send(data: Record<string, unknown>, locate = true) {
  const room = useChannels.getState().lease?.channel;
  if (!room) throw new Error("Koneksi belum tersambung.");
  if (locate && (await syncMobilityPosition())?.channel !== room)
    throw new Error("Posisi belum tersambung. Coba lagi sebentar.");
  const r = await worldRequest<State>("roadside", { ...data, room, connectionId });
  useRoadside.setState({ parcel: r.parcel, ...(r.trip && { trip: r.trip }) });
  return r;
}

/** One request at a time, with the server's own words on failure. */
async function run(
  data: Record<string, unknown>,
  done: (r: State) => string | void,
  fail?: () => void,
) {
  if (useRoadside.getState().busy) return;
  useRoadside.setState({ busy: true });
  const toast = useGame.getState().setToast;
  try {
    const r = await send(data);
    syncWallet(r);
    const message = done(r);
    if (message) toast(message);
  } catch (e) {
    fail?.();
    toast(e instanceof Error ? e.message : "Belum berhasil. Coba lagi.");
  } finally {
    useRoadside.setState({ busy: false });
  }
}
const money = (n: number) => `Rp${n.toLocaleString("id-ID")}`;

export const readRoadside = () => void send({ action: "read" }, false).catch(() => undefined);

let tripRetry = 0;
/** Arriving at a stop fills its box on today's card. Nothing to press. */
export async function visitTripStop() {
  const stop = tripStopAt(useGame.getState().playerPos);
  const { trip, arrival } = useRoadside.getState();
  if (!stop && arrival) useRoadside.setState({ arrival: null });
  if (!stop || Date.now() < tripRetry) return;
  const stops = trip?.day === tripDay() ? trip.stops : [];
  if (trip && (stops.includes(stop.id) || (stop.id === "bromo" && !stops.length))) return;
  tripRetry = Date.now() + 15000;
  // The first read may have failed. An older server never sends a card.
  if (!trip) return readRoadside();
  try {
    const r = await send({ action: "stop", stop: stop.id });
    syncWallet(r);
    if (!r.paid) return;
    playWarungSfx("cash");
    useRoadside.setState({
      arrival: {
        title: r.full ? "Touring tuntas!" : `Sampai di ${stop.label}`,
        note:
          `${money(r.paid)} masuk${r.convoy ? ", termasuk bonus konvoi" : ""} · ` +
          `Kartu ${boxesFilled(r.trip?.stops ?? [])}/${tripBoxes.length}`,
      },
    });
  } catch {
    // Still on the move or not connected yet. The next look tries again.
  }
}
export const payPatch = (shop: Workshop) =>
  run({ action: "patch", workshop: shop.id, amount: PATCH_PRICE }, () => {
    const { flat, tyres } = useRoadside.getState();
    const v = useMobility.getState().vehicles?.find((v) => v.id === flat);
    // The tyres count as repaired right away, so nothing is lost by driving off early.
    useRoadside.setState({
      flat: null,
      tyres: [],
      patch: null,
      service: v
        ? {
            shop: shop.id,
            id: v.id,
            model: v.model,
            pose: { ...(renderedVehicles.get(v.id) ?? v.pose) },
            tyres,
          }
        : null,
    });
    playWarungSfx("cash");
    return "Dibayar. Tunggu sebentar, Bang Jali yang kerjakan.";
  });
/** The box changes hands first. The message follows when it is caught. */
function passParcel(stall: RoadStall, give: boolean, message: string) {
  const { playerPos, sitting, setToast } = useGame.getState();
  const caught = () => {
    if (give) playWarungSfx("cash");
    setToast(message);
  };
  // Seated people and riders stay as they are: they get it straight away.
  if (sitting || ownVehicle()) return caught();
  const [x, y, z] = playerPos;
  startHandover({ stall: stall.id, give, player: [x, y - 0.83, z], keeper: stall.keeper });
  setTimeout(caught, CAUGHT_MS);
}
export const takeParcel = (stall: RoadStall) =>
  run({ action: "take", stall: stall.id }, ({ parcel }) => {
    if (parcel)
      passParcel(
        stall,
        false,
        `Titipan diterima. Antar sebelum 30 menit, upahnya ${money(parcel.pay)}.`,
      );
  });
export const dropParcel = () => run({ action: "drop" }, () => "Titipan dikembalikan ke warga.");
export const deliverParcel = (stall: RoadStall) =>
  run({ action: "deliver", stall: stall.id }, ({ paid }) =>
    passParcel(stall, true, `Titipan sampai! Upah ${money(paid ?? 0)} masuk.`),
  );

function ring(job: Patch["job"], round: number): Patch {
  const start = Date.now();
  const greenAt = start + 900 + Math.random() * 1000;
  return { job, round, start, target: { greenAt, tolerance: 130, expiresAt: start + 2400 } };
}
const arrive = () =>
  useRoadside.setState(({ helping }) => ({ patch: ring(helping ? "help" : "own", 0) }));
export function stopPatch() {
  endTyreWork();
  useRoadside.setState({ patch: null, helping: null, wheel: null });
}
function stop(blocked: boolean) {
  stopPatch();
  if (blocked)
    useGame.getState().setToast("Ban ini terhalang. Geser kendaraan ke tempat yang lapang.");
}
/** Walk to the rider's punctured wheel and kneel. */
export function helpPatch(
  event: RoadEvent,
  place: (from: ApproachPoint) => { hub: ApproachPoint; spot: ApproachPoint },
) {
  useRoadside.setState({ helping: event, patch: null, wheel: "Ban belakang" });
  startTyreWork({ place, path: (_, spot) => [spot], ready: () => true, arrive, stop });
}
/** Get out, walk to the first punctured wheel and kneel. The others follow one by one. */
export async function startPatch() {
  const { flat, tyres } = useRoadside.getState();
  const parked = () => useMobility.getState().vehicles?.find((v) => v.id === flat);
  const v = parked(),
    tyre = tyres[0];
  if (!v || tyre === undefined) return;
  const pose = () => renderedVehicles.get(v.id) ?? parked()?.pose;
  useRoadside.setState({ helping: null, patch: null, wheel: tyreName(v.model, tyre) });
  startTyreWork({
    place: (from) => {
      const p = pose();
      return p && tyrePlace(v.model, p, tyre, from);
    },
    path: (from, spot) => {
      const p = pose(),
        clear = vehicleWalkClear.get(v.id);
      return p && clear
        ? vehicleDoorPath(from, spot, p, VEHICLE_DEFINITIONS[v.model].collision.half, clear)
        : null;
    },
    ready: () => !ownVehicle(),
    arrive,
    stop,
  });
  if (!ownVehicle()) return;
  await leaveVehicle();
  const still = ownVehicle();
  // The door was blocked or the server refused. leaveVehicle already said so.
  if (still && !vehicleTransitioning(still)) stopPatch();
}

/** A press in green moves to the next step. Anything else repeats the step. */
export function pressPatch(now = Date.now()) {
  const { patch, helping } = useRoadside.getState();
  if (!patch) return;
  const hit = Math.abs(now - patch.target.greenAt) <= patch.target.tolerance;
  if (!hit || patch.round + 1 < PATCH_ROUNDS) {
    useRoadside.setState({ patch: ring(patch.job, patch.round + (hit ? 1 : 0)) });
    return;
  }
  stopPatch();
  if (!helping) {
    const tyres = useRoadside.getState().tyres.slice(1);
    const toast = useGame.getState().setToast;
    useRoadside.setState(tyres.length ? { tyres } : { tyres, flat: null });
    if (tyres.length) {
      toast(`Satu ban beres. Tinggal ${tyres.length} lagi.`);
      void startPatch();
    } else toast("Tambalan darurat terpasang. Lanjut jalan!");
    return;
  }
  void run({ action: "help", site: helping.site.id }, ({ paid, window = helping.window }) => {
    useRoadside.setState(({ helped }) => ({
      helped: [...helped, eventKey({ ...helping, window })],
    }));
    playWarungSfx("cash");
    return `Makasih, Mas! Motornya jalan lagi. Kamu diberi ${money(paid ?? 0)}.`;
  });
}
/** A ring that nobody pressed starts over. */
export function repeatPatch() {
  const { patch } = useRoadside.getState();
  if (patch && Date.now() > patch.target.expiresAt)
    useRoadside.setState({ patch: ring(patch.job, patch.round) });
}
