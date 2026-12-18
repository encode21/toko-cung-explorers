import { create } from "zustand";
import type { ContextAction } from "@/game/interactions/context-action";
import { syncMobilityPosition } from "@/game/mobility/store";
import { useWarung } from "@/game/warung/store";
import { connectionId, useChannels } from "@/net/channel-store";
import { worldRequest } from "@/services/world/client";
import { useGame } from "@/state/game-store";
import { AIRPORT_FARE, AIRPORT_STAIRS, nearStairs } from "./model";

export type Landing = { scene: "bromo"; checkpoint: true; position: [number, number, number] };
export type Charter = {
  id: string;
  owner: string;
  mine: boolean;
  flown: boolean;
  seats: { id: string; name: string; status: "invited" | "accepted" | "landed" }[];
};
type Reply = {
  charter: Charter | null;
  fare: number;
  cash: number | null;
  savings: number;
  landing?: Landing;
};

export const useCharter = create(() => ({
  charter: null as Charter | null,
  fare: AIRPORT_FARE,
  cash: null as number | null,
  savings: 0,
  panel: false,
  busy: false,
  error: "",
  /** Where the jet lands. Setting it starts the film. */
  film: null as Landing | null,
}));

let reading = false;
export async function charterCommand(action: string, extra: Record<string, unknown> = {}) {
  const read = action === "read";
  if (useCharter.getState().busy || (read && reading)) return;
  reading = read;
  if (!read) useCharter.setState({ busy: true, error: "" });
  try {
    // Polling reads skip the position sync; the server checks the stairs on every write.
    const room = read
      ? useChannels.getState().lease?.channel
      : (await syncMobilityPosition())?.channel;
    if (!room) throw new Error("Posisi belum tersambung.");
    const { landing, ...next } = await worldRequest<Reply>("charters", {
      action,
      room,
      connectionId,
      ...extra,
    });
    if (next.cash !== null || next.savings)
      useWarung.setState(({ data }) => ({
        data: data && {
          ...data,
          savings: next.savings,
          warung:
            data.warung && next.cash !== null ? { ...data.warung, cash: next.cash } : data.warung,
        },
      }));
    useCharter.setState({
      ...next,
      ...(landing && !useCharter.getState().film ? { film: landing } : {}),
    });
    if (action === "cancel" || action === "decline") useCharter.setState({ panel: false });
  } catch (e) {
    if (!read) useCharter.setState({ error: e instanceof Error ? e.message : "Belum berhasil." });
  } finally {
    reading = false;
    if (!read) useCharter.setState({ busy: false });
  }
}

export function charterContextActions(): ContextAction[] {
  const [x, y, z] = useGame.getState().playerPos;
  if (!nearStairs(x, y, z) || useCharter.getState().film) return [];
  return [
    {
      id: "airport:charter",
      label: "Sewa Jet Pribadi",
      title: "Soekarno-Hatta",
      distance: Math.hypot(x - AIRPORT_STAIRS[0], z - AIRPORT_STAIRS[2]),
      priority: 2,
      busy: false,
      execute: () => useCharter.setState({ panel: true, error: "" }),
    },
  ];
}
