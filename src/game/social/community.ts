import { create } from "zustand";
import { useHud } from "@/state/hud-store";
import { useChannels, connectionId } from "@/net/channel-store";
import { worldRequest } from "@/services/world/client";

export type CommunityTab = "calendar" | "people" | "club" | "board";
export type Invitation = {
  id: string;
  player: string;
  name: string;
  kind: "tour" | "friend" | "club" | "duel" | "home" | "shop";
  sent: boolean;
  active: boolean;
  greeted: boolean;
  room: string;
  club: string | null;
};
export type Inbox = {
  touring?: {
    leader: boolean;
    room: string;
    branch: "high" | "coast";
    meeting: string;
    members: { id: string; name: string }[];
  } | null;
  invitations: Invitation[];
  peers: Record<string, string>;
  visits: string[];
  convoy?: { id: string; room: string } | null;
  duel?: { id: string; name: string; result: string | null } | null;
};
export type Convoy = {
  id: string;
  room: string;
  started: boolean;
  until: number;
  route: [string, number, number][];
  gate: number | null;
  ready: boolean;
  readyCount: number;
  reason: "sync" | "car" | "approach" | "stop";
  count: number;
  finished: number;
};

export const emptyInbox: Inbox = { invitations: [], peers: {}, visits: [] };
export const useCommunity = create(() => ({
  tab: "calendar" as CommunityTab,
  inbox: emptyInbox,
  visit: null as { id: string; shop: number | null } | null,
  ride: null as Convoy | null,
  dismissedRide: null as string | null,
}));

export function openCommunity(tab: CommunityTab) {
  useCommunity.setState({ tab });
  useHud.getState().setSheet("community");
}

export async function community<T>(action: string, extra: Record<string, unknown> = {}) {
  const lease = useChannels.getState().lease;
  if (!lease?.channel.startsWith("CHANNEL-")) throw new Error("Masuk ke channel dunia dulu.");
  const result = await worldRequest<T>("community", {
    action,
    ...extra,
    room: lease.channel,
    connectionId,
  });
  const current = useChannels.getState().lease;
  if (current?.channel !== lease.channel || current.playerId !== lease.playerId)
    throw new Error("Sesi sudah berganti.");
  return result;
}

let version = 0;
export async function refreshInbox() {
  const ticket = ++version;
  const inbox = await community<Inbox>("inbox");
  if (inbox.convoy?.id === useCommunity.getState().dismissedRide) inbox.convoy = null;
  if (ticket === version) useCommunity.setState({ inbox });
}

export async function enterConvoy(id?: string) {
  await community(id ? "joinRide" : "startRide", id ? { id } : {});
  const { club } = await community<{ club: { ride: Convoy | null } | null }>("club");
  const ride = club?.ride;
  if (!ride || ride.gate == null) throw new Error("Konvoi sudah berakhir.");
  useCommunity.setState((s) => ({
    ride,
    dismissedRide: null,
    inbox: { ...s.inbox, convoy: null },
  }));
}

export function visibleAtHome(id: string) {
  const { inbox, visit } = useCommunity.getState();
  if (visit) return inbox.peers[visit.id] === id;
  return inbox.invitations.some((i) => i.sent && inbox.peers[i.id] === id);
}
