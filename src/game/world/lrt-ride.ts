import { create } from "zustand";
import type { ContextAction } from "@/game/interactions/context-action";
import { useGang } from "@/game/gang/store";
import { syncMobilityPosition } from "@/game/mobility/store";
import { createId } from "@/lib/id";
import { remoteStates } from "@/net/useWorldChannel";
import { useProfile } from "@/identity/profile-store";
import { useGame } from "@/state/game-store";
import { busNow, useBusService } from "./bus-service";
import { payRide } from "./halte-actions";
import {
  LRT,
  LRT_STOPS,
  isLrt,
  lrtArrival,
  lrtHops,
  lrtLocal,
  lrtPlatformPoint,
  lrtSide,
  lrtStop,
  lrtWindow,
  type LrtDirection,
  type LrtId,
} from "./lrt";
import { LRT_STATIONS, lrtLifts } from "./lrt-layout";
import { freeLrtSlot, lrtRiderId, lrtRiderPose } from "./lrt-riders";

export type LrtTrip = {
  from: LrtId;
  to: LrtId;
  direction: LrtDirection;
  shift: number;
  slot: number;
  arriveAt: number;
};
export type LrtView = "cabin" | "cinema";
export const useLrtRide = create<{
  /** Platform whose destination list is open. */
  menu: { from: LrtId; direction: LrtDirection } | null;
  busy: boolean;
  error: string;
  trip: LrtTrip | null;
  view: LrtView;
  seat: number;
  fade: number;
}>(() => ({
  menu: null,
  busy: false,
  error: "",
  trip: null,
  view: "cabin",
  seat: 0,
  fade: 0,
}));

type P3 = readonly [number, number, number];
/** The platform edge the player stands at, or null when they are not up on a platform. */
export function lrtPlatformAt([x, y, z]: P3) {
  if (Math.abs(y - 0.83 - LRT.platform) > 1) return null;
  for (const stop of LRT_STOPS) {
    const p = lrtLocal(stop, x, z);
    if (Math.abs(p.x) > LRT.islandHalf || Math.abs(p.z) > LRT.platformHalf) continue;
    const direction: LrtDirection = Math.sign(p.x || 1) === lrtSide(stop, 0) ? 0 : 1;
    return { stop, direction };
  }
  return null;
}
export function lrtDeparture(from: LrtId, direction: LrtDirection) {
  const now = busNow(),
    w = lrtWindow(from, direction, now);
  return {
    ...w,
    now,
    synced: useBusService.getState().synced,
    canBoard:
      useBusService.getState().synced && now >= w.arrivalAt + 900 && now < w.departureAt - 1200,
  };
}
/** Every other station in the order this train reaches it. */
export const lrtDestinations = (from: LrtId, direction: LrtDirection) =>
  LRT_STOPS.filter((s) => s.id !== from)
    .map((stop) => ({ stop, hops: lrtHops(from, stop.id, direction) }))
    .sort((a, b) => a.hops - b.hops);

const closed = { menu: null, error: "" };
export function closeLrtMenu() {
  if (!useLrtRide.getState().busy) useLrtRide.setState(closed);
}
// Retain the id if a payment response is lost during this departure.
let fare: { from: LrtId; departureAt: number; requestId: string } | undefined;
export async function rideLrt(to: LrtId) {
  const { menu, busy, trip } = useLrtRide.getState();
  if (!menu || busy || trip || !isLrt(to) || to === menu.from) return;
  const { from, direction } = menu;
  const w = lrtDeparture(from, direction);
  if (!w.canBoard) return;
  useLrtRide.setState({ busy: true, error: "" });
  try {
    const session = await syncMobilityPosition();
    if (!session) throw new Error("Posisi belum tersambung. Coba lagi di peron.");
    if (lrtPlatformAt(useGame.getState().playerPos)?.stop.id !== from)
      throw new Error("Kembali ke peron dulu untuk naik LRT.");
    if (busNow() >= w.departureAt) throw new Error("Kereta sudah berangkat. Tunggu berikutnya.");
    if (fare?.from !== from || fare.departureAt !== w.departureAt)
      fare = { from, departureAt: w.departureAt, requestId: createId() };
    await payRide({ ...session, ...fare, to });
    fare = undefined;
    useLrtRide.setState({
      ...closed,
      trip: {
        from,
        to,
        direction,
        shift: w.shift,
        slot: freeLrtSlot(
          [...remoteStates.values()].map((p) => p.seatId),
          direction,
          w.shift,
        ),
        arriveAt: lrtArrival(from, to, direction, w.arrivalAt) + 900,
      },
    });
  } catch (e) {
    useLrtRide.setState({ error: e instanceof Error ? e.message : "Gagal naik LRT." });
  } finally {
    useLrtRide.setState({ busy: false });
  }
}
/** What other players should see while this player rides; null when not on the LRT. */
export function localLrtRider() {
  const { trip, seat } = useLrtRide.getState();
  if (!trip) return null;
  const seatId = lrtRiderId(trip.direction, trip.shift, seat, trip.slot);
  const rig = useProfile.getState().profile?.equippedCharacter ? "base" : "explorer";
  const { x, y, z, ry, sit } = lrtRiderPose(seatId, busNow(), rig)!;
  return { x, y, z, ry, seatId, anim: sit ? "Sit" : undefined };
}
/** Step off at the destination; also used by "Lewati". */
export function leaveLrt() {
  const { trip } = useLrtRide.getState();
  if (!trip) return;
  const stop = lrtStop(trip.to);
  useGame.setState({ waypoint: null, pendingTeleport: lrtPlatformPoint(stop, trip.direction) });
  useGame.getState().setToast(stop.name + (stop.linked ? " · transit ke Halte TransJakarta" : ""));
  useLrtRide.setState({ trip: null, fade: 1 });
}

const LIFTS = LRT_STATIONS.flatMap((plan) =>
  lrtLifts(plan).map((lift) => ({ ...lift, name: plan.stop.name })),
);
/** Street doors of the lifts stand on the pavement, off the walkable grid used for snapping. */
export const isLrtLanding = (x: number, z: number) =>
  LIFTS.some(({ to }) => Math.hypot(x - to[0], z - to[2]) < 0.1);
export function lrtContextActions(): ContextAction[] {
  const { playerPos: p, requestTeleport } = useGame.getState();
  const { trip, busy, error } = useLrtRide.getState();
  if (trip || useGang.getState().inside !== null) return [];
  const actions: ContextAction[] = LIFTS.flatMap(({ label, name, at, to }, i) => {
    const distance = Math.hypot(p[0] - at[0], p[2] - at[2]);
    return distance > 1.7 || Math.abs(p[1] - at[1]) > 1.2
      ? []
      : [
          {
            id: `lrt:lift:${i}`,
            label,
            title: name,
            distance,
            priority: 1,
            busy: false,
            execute: () => requestTeleport(to),
          },
        ];
  });
  const platform = lrtPlatformAt(p);
  if (platform) {
    const { stop, direction } = platform;
    const local = lrtLocal(stop, p[0], p[2]);
    actions.push({
      id: `lrt:board:${stop.id}:${direction}`,
      label: lrtDeparture(stop.id, direction).canBoard
        ? "Naik LRT · pilih tujuan"
        : "Lihat jadwal LRT",
      title: `${stop.name} · Peron ${direction + 1}`,
      distance: LRT.islandHalf - Math.abs(local.x),
      priority: 2,
      busy,
      error,
      execute: () => useLrtRide.setState({ menu: { from: stop.id, direction }, error: "" }),
    });
  }
  return actions;
}
