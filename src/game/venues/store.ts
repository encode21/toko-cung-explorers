import { arenaGate, returnPoint, type Gate } from "../arena/gates";
import { arenaMessage } from "../arena/store";
import {
  beginTravelRequest,
  cancelTravelRequest,
  finishTravelRequest,
} from "@/ui/hud/travel-loader";
import type { GbkArena } from "../world/gbk-layout";
import { create } from "zustand";
import { connectionId, renewChannel, useChannels } from "@/net/channel-store";
import { RelayChannel } from "@/net/relay";
import { getActiveChannel } from "@/net/useWorldChannel";
import { worldRequest } from "@/services/world/client";
import type { ChannelLease } from "@/services/world/contracts";
import { useGame } from "@/state/game-store";
import { useHud } from "@/state/hud-store";
import { useWarung } from "@/game/warung/store";
import { syncMobilityPosition, useMobility } from "@/game/mobility/store";
import { vehicleFor } from "@/game/vehicles/model";
import { miniParticipant } from "@/game/minigames/store";
import { useMissions } from "@/game/missions/store";
import { useFishing } from "@/game/fishing/store";
import { createId } from "@/lib/id";
import { startBuildingWalk } from "../interactions/building-walk";
import { atGate, siteByKey, venueWalkTarget, type Site, type VenueGate } from "./layout";
import { useSports, sendSport } from "./sports";

type Visit = NonNullable<ChannelLease["visit"]>;
type State = {
  gate: Site | null;
  visit: Visit | null;
  busy: boolean;
  error: string;
  request: string;
  board: number | null;
};
const empty = { gate: null, visit: null, busy: false, error: "", request: "", board: null };
export const useVisit = create<State>(() => empty);
export function gateReady(site: VenueGate) {
  const game = useGame.getState(),
    mobility = useMobility.getState();
  return (
    atGate(site, game.playerPos) &&
    !game.sitting &&
    !game.pendingTeleport &&
    !game.inside &&
    !useVisit.getState().visit &&
    !vehicleFor(mobility.vehicles ?? [], connectionId) &&
    !mobility.flying &&
    !mobility.carries.some((c) => c.carrier === connectionId || c.passenger === connectionId) &&
    !useMissions.getState().session.active?.truck &&
    !miniParticipant() &&
    !useFishing.getState().open &&
    useChannels.getState().lease?.channel.startsWith("CHANNEL-")
  );
}
export function canWalkToVenue(site: VenueGate) {
  const { gate, busy } = useVisit.getState();
  return !gate && !busy && !!gateReady(site);
}

export function walkToVenue(site: VenueGate) {
  const ready = () => canWalkToVenue(site);
  startBuildingWalk(
    venueWalkTarget(site),
    () => {
      if (!("sport" in site)) return visitArena(site, true);
      if (site.sport === "explore") return exploreArena(site);
      // Ticketed visits still require an explicit purchase after reaching the door.
      return openGate(site);
    },
    ready,
  );
}

export function exploreArena(site: GbkArena) {
  if (!gateReady(site) || useVisit.getState().busy) return;
  useGame.setState({ pendingTeleport: site.spawn, waypoint: null, nearby: null });
}
export function openGate(site: Site) {
  if (!gateReady(site) || useVisit.getState().busy) return;
  useVisit.setState({ gate: site, error: "", request: createId() });
}
export function resetVisit() {
  useVisit.setState(empty);
  useSports.setState({ matches: [], venue: "", at: 0, resultAt: undefined });
}
export function arrive(visit: Visit) {
  const gate = arenaGate(visit.venue);
  if (gate) {
    arenaMessage(null);
    useGame.setState({ pendingTeleport: returnPoint(gate), waypoint: null, nearby: null });
    return;
  }
  const site = siteByKey(visit.venue);
  if (!site) return;
  useVisit.setState({ ...empty, visit });
  useHud.getState().setSheet(null);
  useGame.setState({ pendingTeleport: site.spawn, waypoint: null, nearby: null });
}
export function recoverVisit() {
  const site = siteByKey(useVisit.getState().visit?.venue);
  resetVisit();
  useGame.getState().requestTeleport(site?.returnPoint ?? [0, 0.83, 12]);
}
export async function visitCommand(action: "enter" | "exit") {
  const s = useVisit.getState(),
    lease = useChannels.getState().lease,
    enter = action === "enter";
  const site = enter ? s.gate : siteByKey(s.visit?.venue);
  if (!site || !lease || s.busy) return;
  if (enter && !gateReady(site)) {
    useVisit.setState({ error: "Turun dan dekati gerbang lebih dahulu." });
    return;
  }
  useVisit.setState({ busy: true, error: "" });
  try {
    if (enter) {
      const synced = await syncMobilityPosition();
      if (
        useVisit.getState().request !== s.request ||
        useChannels.getState().lease?.channel !== lease.channel
      )
        return;
      if (!synced || !gateReady(site)) {
        useVisit.setState({
          error: synced
            ? "Dekati gerbang untuk membayar tiket."
            : "Posisi belum tersambung. Coba lagi. Saldo belum dipotong.",
        });
        return;
      }
      if (site.courts && !(getActiveChannel() instanceof RelayChannel)) {
        useVisit.setState({ error: "Sambungan pertandingan terputus. Saldo belum dipotong." });
        return;
      }
    }
    const data = await worldRequest<{ visit: Visit; cash: number | null; savings: number }>(
      "venues",
      {
        action,
        venue: site.key,
        channel: lease.channel,
        connectionId,
        price: site.price,
        requestId: enter ? s.request : s.visit?.visitId,
      },
    );
    if (
      lease.channel !== useChannels.getState().lease?.channel ||
      lease.connectionId !== connectionId
    )
      return;
    if (enter) {
      useWarung.setState((w) => ({
        data: w.data
          ? {
              ...w.data,
              savings: data.savings,
              warung:
                w.data.warung && data.cash !== null
                  ? { ...w.data.warung, cash: data.cash }
                  : w.data.warung,
            }
          : w.data,
      }));
      arrive(data.visit);
    } else {
      if (site.courts) sendSport("leave");
      recoverVisit();
    }
    // Refresh the signed claim immediately, even when an older renewal was in flight.
    await renewChannel();
    if (
      (useChannels.getState().lease?.visit?.visitId ?? null) !== (enter ? data.visit.visitId : null)
    )
      await renewChannel();
  } catch (e) {
    const error = e instanceof Error ? e.message : "Tiket belum tersambung.";
    useVisit.setState({ error });
    if (!enter) useGame.getState().setToast(error);
  } finally {
    useVisit.setState({ busy: false });
  }
}

export async function visitArena(gate: Gate, enter: boolean) {
  const lease = useChannels.getState().lease;
  if (!lease || useVisit.getState().busy || (enter && (!gateReady(gate) || lease.visit))) return;
  if (enter && !(getActiveChannel() instanceof RelayChannel)) {
    useGame.getState().setToast("Arena memerlukan koneksi World realtime.");
    return;
  }
  useVisit.setState({ busy: true, error: "" });
  const travel = enter ? beginTravelRequest(gate.label, "", gate.key) : null;
  try {
    if (enter && (!(await syncMobilityPosition()) || !gateReady(gate)))
      throw new Error("Dekati pintu arena dengan berjalan kaki.");
    if (lease.channel !== useChannels.getState().lease?.channel) return;
    if (enter) arenaMessage(null);
    await worldRequest("venues", {
      action: enter ? "enter" : "exit",
      venue: gate.key,
      price: 0,
      channel: lease.channel,
      connectionId,
      requestId: enter ? createId() : lease.visit?.visitId,
    });
    useHud.getState().setSheet(null);
    useGame.setState({ waypoint: null, nearby: null });
    await renewChannel();
    if ((useChannels.getState().lease?.visit?.venue === gate.key) !== enter) await renewChannel();
    if ((useChannels.getState().lease?.visit?.venue === gate.key) !== enter)
      throw new Error("Sesi belum tersambung. Coba lagi.");
    if (travel !== null) finishTravelRequest(travel);
    else arenaMessage(null);
  } catch (e) {
    const error = e instanceof Error ? e.message : "Arena belum tersambung.";
    useVisit.setState({ error });
    useGame.getState().setToast(error);
  } finally {
    if (travel !== null) cancelTravelRequest(travel);
    useVisit.setState({ busy: false });
  }
}
