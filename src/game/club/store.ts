import { create } from "zustand";
import { worldRequest } from "@/services/world/client";
import { connectionId, useChannels } from "@/net/channel-store";
import { useNet } from "@/net/net-store";
import { getActiveChannel } from "@/net/useWorldChannel";
import { useGame } from "@/state/game-store";
import { useWorldEditor } from "@/game/editor/store";
import { clubDoorLayout } from "./door-layout";
import { newerSnapshot, type ClubSnapshot } from "./model";
import { createId } from "@/lib/id";
import { useWarung } from "@/game/warung/store";
import { isClubSeat } from "./venue-layout";
import { DEFAULT_MIKA_FOOTWEAR, type MikaFootwear } from "./companion-appearance";
import {
  activeBooking,
  companionAtSeat,
  CLUB_ROSTER,
  type PerformerId,
  type ClubService,
} from "./performers";
interface ClubStore {
  mikaFootwear: MikaFootwear;
  performersReady: boolean;
  inside: boolean;
  outdoor: boolean;
  data: ClubSnapshot | null;
  offset: number;
  error: string;
  busy: boolean;
  suppressed: boolean;
}
export const useClub = create<ClubStore>(() => ({
  mikaFootwear: DEFAULT_MIKA_FOOTWEAR,
  performersReady: false,
  inside: false,
  outdoor: false,
  data: null,
  offset: 0,
  error: "",
  busy: false,
  suppressed: false,
}));
let generation = 0;
let chain = Promise.resolve();
const doorReturns = new WeakSet<[number, number, number]>();
export function clubNow() {
  return Date.now() + useClub.getState().offset;
}
export function clubTarget(type: string, exit = false) {
  return useWorldEditor
    .getState()
    .targets.find(
      (t) =>
        t.active &&
        t.type === type &&
        (type !== "CLUB_ENTRANCE" || t.tags.includes("club-exit") === exit),
    );
}
export function clubTeleport(exit: boolean) {
  const t = clubTarget(exit ? "CLUB_ENTRANCE" : "CLUB_SPAWN");
  const p = t?.position;
  const marker = t && exit ? clubDoorLayout(t).marker : null;
  const destination: [number, number, number] = marker
    ? [marker[0], marker[1] + 0.83, marker[2]]
    : exit
      ? [22, 0.83, 28.6]
      : p
        ? [p.x, p.y + 0.83, p.z]
        : [0, -13.17, 6];
  // Arriving on the ring keeps the city entrance disarmed until a fresh approach.
  if (exit) doorReturns.add(destination);
  useGame.setState({ pendingTeleport: destination });
}

export function isClubDoorReturn(point: [number, number, number]) {
  return doorReturns.has(point);
}
export function resetClub() {
  generation++;
  // Dungeon handoffs own their spawn; only restore the outdoor floor for world channels.
  if (
    useClub.getState().inside &&
    !useClub.getState().outdoor &&
    useChannels.getState().lease?.channel.startsWith("CHANNEL-")
  )
    clubTeleport(true);
  useClub.setState({
    inside: false,
    outdoor: false,
    data: null,
    error: "",
    busy: false,
    suppressed: false,
  });
}
/** Serialize commands so moderation never races this tab's own read / queue revision. */
export function clubCommand(action: string, extra: Record<string, unknown> = {}): Promise<void> {
  const { outdoor, ...payload } = extra;
  const ticket = generation;
  const room = useChannels.getState().lease?.channel;
  const run = async () => {
    if (!room?.startsWith("CHANNEL-") || ticket !== generation) return;
    if (!useNet.getState().connected && action !== "exit") {
      useClub.setState({ error: "Multiplayer terputus. Menyambungkan kembali…" });
      return;
    }
    if (action === "hire") {
      // Commands are serialized. An exit or a seat change may have won the queue.
      const state = useClub.getState();
      const game = useGame.getState();
      if (
        !state.inside ||
        state.outdoor ||
        !state.performersReady ||
        !CLUB_ROSTER.some(
          (p) => p.id === payload["performer"] && p.service === payload["service"],
        ) ||
        game.pendingTeleport ||
        (payload["service"] === "cheers" &&
          (!game.sitting || game.sittingBenchId !== payload["seatId"]))
      )
        return;
    }
    const start = Date.now();
    if (action !== "read") useClub.setState({ busy: true, error: "" });
    try {
      const { cash, ...s } = await worldRequest<ClubSnapshot & { cash?: number }>("club", {
        action,
        room,
        connectionId,
        queueVersion: useClub.getState().data?.queueVersion ?? 0,
        ...(action === "enter" ? { outdoor: outdoor === true } : {}),
        ...payload,
      });
      if (ticket !== generation || room !== useChannels.getState().lease?.channel) return;
      if (action === "hire" && typeof cash === "number") {
        useWarung.setState((w) =>
          w.data?.warung ? { data: { ...w.data, warung: { ...w.data.warung, cash } } } : {},
        );
      }
      if (newerSnapshot(s, useClub.getState().data, room))
        useClub.setState({ data: s, offset: s.serverNow - (start + Date.now()) / 2, error: "" });
      if (action === "enter") {
        useClub.setState({ inside: true, outdoor: outdoor === true });
        if (!outdoor) clubTeleport(false);
      }
      if (action === "exit" || (useClub.getState().inside && !s.members[connectionId])) {
        const wasOutdoor = useClub.getState().outdoor;
        useClub.setState({ inside: false, outdoor: false, data: null, suppressed: false });
        if (!wasOutdoor) clubTeleport(true);
      }
      if (action === "dance" || action === "sync") useClub.setState({ suppressed: false });
      // Retry a lost stop on reconciliation; never let a failed request resume the dance.
      if (action === "read" && useClub.getState().suppressed && s.members[connectionId]?.dance)
        void clubCommand("stop-dance", {
          expectedStartAt: s.members[connectionId]!.dance!.startedAt,
        });
      if (action !== "read")
        void getActiveChannel()?.send({
          type: "broadcast",
          event: "club_changed",
          payload: { roomId: room, revision: s.revision },
        });
    } catch (e) {
      if (ticket === generation)
        useClub.setState({ error: e instanceof Error ? e.message : "Club unavailable." });
    } finally {
      if (ticket === generation && action !== "read") useClub.setState({ busy: false });
    }
  };
  chain = chain.then(run, run);
  return chain;
}
export function stopDanceOnMove() {
  const s = useClub.getState();
  if (s.data?.members[connectionId]?.dance && !s.suppressed) {
    useClub.setState({ suppressed: true });
    void clubCommand("stop-dance", {
      expectedStartAt: s.data.members[connectionId]!.dance!.startedAt,
    });
  }
}
export function danceFor(id: string) {
  const s = useClub.getState();
  if (id === connectionId && s.suppressed) return null;
  const member = s.data?.members[id];
  return member && member.expiresAt > clubNow() ? member.dance : null;
}

// Lock before queueing, including two taps in the same frame. The backend owns
// the room lock, tariff, ledger entry and expiry; no optimistic cash deduction.
let hiring = false;
export async function hirePerformer(performer: PerformerId, service: ClubService, price: number) {
  const s = useClub.getState();
  const game = useGame.getState();
  const seatId = game.sittingBenchId;
  const now = clubNow();
  const member = s.data?.members[connectionId];
  if (
    hiring ||
    s.busy ||
    !s.inside ||
    s.outdoor ||
    !s.performersReady ||
    !member ||
    member.expiresAt <= now ||
    (member.booking && member.booking.endsAt > now) ||
    !Number.isSafeInteger(price) ||
    price <= 0 ||
    price !== s.data?.performerRates?.[service] ||
    activeBooking(s.data, performer, now) ||
    (service === "cheers" &&
      (!game.sitting || !isClubSeat(seatId) || companionAtSeat(s.data, seatId, now)))
  )
    return false;
  hiring = true;
  try {
    await clubCommand("hire", {
      performer,
      service,
      price,
      requestId: createId(),
      ...(service === "cheers" ? { seatId } : {}),
    });
    const booking = useClub.getState().data?.members[connectionId]?.booking;
    return (
      booking?.performer === performer && booking.service === service && booking.endsAt > clubNow()
    );
  } finally {
    hiring = false;
  }
}
