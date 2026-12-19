import { create } from "zustand";
import type { ContextAction } from "@/game/interactions/context-action";
import { enterGang, leaveGang, gangCommand, busToGangBlocked, useGang } from "@/game/gang/store";
import { syncMobilityPosition } from "@/game/mobility/store";
import { createId } from "@/lib/id";
import { worldRequest } from "@/services/world/client";
import { useGame } from "@/state/game-store";
import { useWarung } from "@/game/warung/store";
import { busBoarding, holdBusBoarding, releaseBusBoarding, resumeBusService } from "./bus-service";
import { busNow, useBusService } from "./bus-service";
import {
  BRT_STOPS,
  BRT_LEGS,
  brtArrival,
  brtPose,
  brtWindow,
  brtStop,
  isBrt,
  sameLine,
  type BrtId,
} from "./transjakarta";
import { startBusRide, useBusRide, type BusLeg } from "./bus-ride";
import { claimBusControl, releaseBusControl } from "./bus-sync";
import {
  BUS_STOPS,
  busDestinations,
  cityBusLegs,
  cityBusReturn,
  kampungBusStop,
  type BusStopId,
  type BusDestination,
} from "./bus-routes";

type StopId = BusStopId | BrtId;
export function departure(stop: StopId) {
  if (!isBrt(stop)) return busBoarding(stop);
  const now = busNow(),
    synced = useBusService.getState().synced;
  const w = brtWindow(stop, now),
    atStop = now >= w.arrivalAt;
  return {
    ...w,
    atStop,
    synced,
    now,
    occupied: false,
    boardingToken: undefined,
    canBoard: synced && atStop && now >= w.arrivalAt + 600 && now < w.departureAt - 700,
  };
}
export const rideOptions = (from: StopId) =>
  isBrt(from)
    ? BRT_STOPS.filter((s) => s.id !== from && sameLine(from, s.id)).map((s) => ({
        id: s.id,
        label: s.name,
        description: "TransJakarta · Koridor " + s.line,
      }))
    : busDestinations(from);
export const useBusTravel = create<{ from: StopId | null; busy: boolean; error: string }>(() => ({
  from: null,
  busy: false,
  error: "",
}));
export function busStopAt(id: BusStopId): import("./bus-routes").BusStop | null;
export function busStopAt(
  id: StopId,
): import("./bus-routes").BusStop | ReturnType<typeof brtStop> | null;
export function busStopAt(id: StopId) {
  if (isBrt(id)) return brtStop(id);
  const data = useGang.getState().data;
  return id === "kampung" ? (data ? kampungBusStop(data.layout.origin) : null) : BUS_STOPS[id];
}
export function openBusMenu(from: StopId) {
  if (useBusRide.getState().riding || useBusTravel.getState().busy) return;
  // The kampung picker needs gangCount; read it once if the player has not been to a kampung yet.
  if (!isBrt(from) && !useGang.getState().data) void gangCommand("read");
  useBusTravel.setState({ from, error: "" });
}
export function closeBusMenu() {
  if (!useBusTravel.getState().busy) useBusTravel.setState({ from: null, error: "" });
}
function gangArrivalLeg(): BusLeg {
  const data = useGang.getState().data!;
  const stop = kampungBusStop(data.layout.origin);
  const end = Math.ceil(data.houses.length / 2) * data.layout.house_spacing + 10;
  return {
    path: [{ x: stop.pose.x, z: data.layout.origin[2] + end + 145 }, stop.pose],
    stop,
    compact: true,
  };
}
function intoGang(gang?: number): BusLeg {
  return {
    path: [BUS_STOPS.gerbang.pose, { x: -28.4, z: 200 }],
    transfer: async () => {
      if (!(await enterGang(undefined, gang === undefined ? {} : { gang }))) return false;
      const stop = kampungBusStop(useGang.getState().data!.layout.origin);
      useGame.setState({ pendingTeleport: stop.board });
      return true;
    },
  };
}
/** One fare for bus and LRT: the server debits Kas usaha or savings once per request id. */
export async function payRide(ticket: object) {
  const {
    kas: { cash, savings },
  } = await worldRequest<{ kas: { cash: number | null; savings: number } }>("bus", {
    action: "ride",
    ...ticket,
  });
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
}
// Retain the id if a payment response is lost during this departure.
let fare: { from: StopId; departureAt: number; requestId: string } | undefined;
async function payFare(
  from: StopId,
  to: BusDestination | BrtId,
  departureAt: number,
  boardingToken?: string,
  gang?: number,
) {
  const session = await syncMobilityPosition();
  if (!session) throw new Error("Posisi belum tersambung. Coba lagi di halte.");
  const origin = busStopAt(from);
  const [x, y, z] = useGame.getState().playerPos;
  if (
    !origin ||
    Math.hypot(x - origin.board[0], z - origin.board[2]) > 4.5 ||
    Math.abs(y - 0.83) >= 2 ||
    busToGangBlocked()
  )
    throw new Error("Dekati halte dulu untuk naik bus.");
  if (busNow() >= departureAt || useBusTravel.getState().from !== from)
    throw new Error("Bus sudah berangkat. Tunggu bus berikutnya.");
  if (fare?.from !== from || fare.departureAt !== departureAt)
    fare = { from, departureAt, requestId: createId() };
  await payRide({
    ...session,
    ...fare,
    to,
    ...(boardingToken ? { boardingToken } : {}),
    ...(to === "gang" && gang ? { gang } : {}),
  });
  fare = undefined;
}

/** `gang`: which kampung to ride to (to === "gang"); omitted = the rider's own kampung. */
export async function rideBus(to: BusDestination | BrtId, gang?: number) {
  const { from, busy } = useBusTravel.getState();
  if (!from || busy || useBusRide.getState().riding || !rideOptions(from).some((d) => d.id === to))
    return;
  const origin = busStopAt(from),
    player = useGame.getState().playerPos;
  if (!origin || Math.hypot(player[0] - origin.board[0], player[2] - origin.board[2]) > 4.5) {
    useBusTravel.setState({ error: "Dekati halte dulu untuk naik bus." });
    return;
  }
  const blocked = busToGangBlocked();
  if (blocked) {
    useBusTravel.setState({ error: blocked });
    return;
  }
  if (isBrt(from) || isBrt(to)) {
    if (!isBrt(from) || !isBrt(to) || !departure(from).canBoard) return;
    const w = brtWindow(from, busNow());
    const arrival = brtArrival(from, to, w.arrivalAt),
      destination = brtStop(to);
    useBusTravel.setState({ busy: true, error: "" });
    try {
      await payFare(from, to, w.departureAt);
      useBusTravel.setState({ from: null });
      await startBusRide({
        title: "TransJakarta · " + destination.name,
        legs: [
          {
            path: BRT_LEGS[BRT_STOPS.indexOf(brtStop(from))]!.path,
            timetable: {
              shift: w.shift,
              sample: () => (busNow() >= arrival ? null : brtPose(w.shift, busNow())),
            },
          },
        ],
        arrive: async () => {
          useGame.setState({ waypoint: null, pendingTeleport: destination.board });
          return true;
        },
      });
    } catch (e) {
      useBusTravel.setState({ error: e instanceof Error ? e.message : "Gagal naik bus." });
    } finally {
      useBusTravel.setState({ busy: false });
    }
    return;
  }
  const cityOrigin = busStopAt(from)!;
  const boarding = busBoarding(from);
  if (!holdBusBoarding(from)) {
    useBusTravel.setState({
      error: "Bus belum berhenti di halte ini atau sudah berangkat. Tunggu putaran berikutnya.",
    });
    return;
  }
  useBusTravel.setState({ busy: true, error: "" });
  try {
    if (!(await claimBusControl()))
      throw new Error(
        "Bus sedang dipakai pemain lain atau sudah berangkat. Tunggu bus berikutnya.",
      );
    if (to === "gang" && !useGang.getState().data) {
      const data = await gangCommand("read");
      if (!data?.enabled) throw new Error("Gang Kampung belum tersedia. Coba lagi sebentar.");
    }
    await payFare(from, to, boarding.departureAt, boarding.boardingToken, gang);
    const legs: BusLeg[] = [];
    const cityFrom: "kota" | "gerbang" | "pasar" = from === "kampung" ? "gerbang" : from;
    const destinationGang =
      to === "gang" ? (gang ?? useGang.getState().data!.home.gang) : useGang.getState().inside;
    if (from === "kampung") {
      legs.push({
        path: [
          origin.pose,
          { x: origin.pose.x, z: useGang.getState().data!.layout.origin[2] - 160 },
        ],
        compact: true,
        transfer: async () => {
          leaveGang();
          return true;
        },
      });
    }
    const cityTo = to === "gang" ? "gerbang" : to;
    if (cityTo !== cityFrom || from === "kampung") {
      const cityLegs = cityBusLegs(cityFrom, cityTo === cityFrom ? "keliling" : cityTo);
      // The gate stop is southbound. From the bridge, reach it after Pasar and Toko Cung.
      if (from === "kampung") cityLegs[0]!.path = cityBusReturn(200);
      legs.push(...cityLegs);
    }
    if (to === "gang" || (to === "keliling" && from === "kampung")) {
      legs.push(intoGang(destinationGang ?? undefined), gangArrivalLeg());
    }
    useBusTravel.setState({ from: null });
    const destination =
      to === "keliling"
        ? cityOrigin
        : to === "gang"
          ? kampungBusStop(useGang.getState().data!.layout.origin)
          : BUS_STOPS[to];
    const ok = await startBusRide({
      title:
        to === "keliling"
          ? "Keliling kota"
          : to === "gang" && gang
            ? `Bus ke Kampung ${gang}`
            : `Bus ke ${destination.name.replace("Halte ", "")}`,
      from: cityOrigin,
      legs,
      arrive: async () => {
        if (destination.id === "kampung" && useGang.getState().inside !== destinationGang) {
          if (
            !(await enterGang(undefined, destinationGang === null ? {} : { gang: destinationGang }))
          )
            return false;
        } else if (destination.id !== "kampung" && useGang.getState().inside !== null) {
          leaveGang();
        }
        useGame.setState({ waypoint: null, pendingTeleport: destination.board });
        resumeBusService(destination);
        return true;
      },
    });
    if (!ok) useGame.getState().setToast("Perjalanan bus belum selesai. Coba lagi dari halte.");
  } catch (e) {
    useBusTravel.setState({ error: e instanceof Error ? e.message : "Bus belum bisa berangkat." });
  } finally {
    releaseBusControl();
    releaseBusBoarding();
    useBusTravel.setState({ busy: false });
  }
}
export function halteContextActions(): ContextAction[] {
  if (useGang.getState().inside !== null) return [];
  const p = useGame.getState().playerPos;
  return [...Object.values(BUS_STOPS), ...BRT_STOPS].flatMap((stop) => {
    const distance = Math.hypot(p[0] - stop.board[0], p[2] - stop.board[2]);
    return distance > 3.8 || p[1] > 2
      ? []
      : [
          {
            id: `halte:${stop.id}`,
            label: departure(stop.id).canBoard ? "Naik bus · pilih tujuan" : "Lihat jadwal bus",
            title: stop.name,
            distance,
            priority: 2,
            busy: useBusTravel.getState().busy || useBusRide.getState().riding,
            execute: () => openBusMenu(stop.id),
          },
        ];
  });
}
