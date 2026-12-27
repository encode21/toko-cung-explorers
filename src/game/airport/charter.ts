import { create } from "zustand";
import type { ContextAction } from "@/game/interactions/context-action";
import { syncMobilityPosition } from "@/game/mobility/store";
import { useWarung } from "@/game/warung/store";
import { connectionId, useChannels } from "@/net/channel-store";
import { worldRequest } from "@/services/world/client";
import { useGame } from "@/state/game-store";
import { AIRPORT_FARE, CHECK_IN, GATE, nearCounter, nearGate, type CharterStop } from "./model";

export const FILM_SECONDS = 58;
// The HUD skip action advances the same clock used by the aircraft.
export const jetFilm = { t: 0 };

export type Landing = { scene: "bromo"; checkpoint: true; position: [number, number, number] };
export type Charter = {
  id: string;
  owner: string;
  mine: boolean;
  flown: boolean;
  paid: boolean;
  destination?: CharterStop;
  seats: { id: string; name: string; status: "invited" | "accepted" | "boarded" | "landed" }[];
};
type Reply = {
  charter: Charter | null;
  destinations?: CharterStop[];
  fare: number;
  cash: number | null;
  savings: number;
  landing?: Landing;
};

export const useCharter = create(() => ({
  charter: null as Charter | null,
  destinations: [] as CharterStop[],
  fare: AIRPORT_FARE,
  cash: null as number | null,
  savings: 0,
  panel: false,
  cabin: false,
  busy: false,
  error: "",
  /** Where the jet lands. Setting it starts the film. */
  film: null as Landing | null,
}));

let reading = false;
let revision = 0;
export async function charterCommand(action: string, extra: Record<string, unknown> = {}) {
  const read = action === "read";
  if (useCharter.getState().busy || (read && reading)) return;
  if (read) reading = true;
  const request = read ? revision : ++revision;
  if (!read) useCharter.setState({ busy: true, error: "" });
  try {
    // Polling reads skip the position sync; the server checks the counter or bridge on every write.
    const room = read
      ? useChannels.getState().lease?.channel
      : (await syncMobilityPosition())?.channel;
    if (!room) throw new Error("Posisi belum tersambung.");
    const {
      landing,
      destinations = [],
      ...next
    } = await worldRequest<Reply>("charters", {
      action,
      room,
      connectionId,
      ...extra,
    });
    if (request !== revision) return;
    const current = useCharter.getState();
    const ticket = next.charter?.paid && !next.charter.flown;
    const newTicket = ticket && (!current.charter?.paid || current.charter.id !== next.charter?.id);
    if (newTicket) useGame.getState().setToast("Tiket siap. Ikuti panah ke garbarata A1.");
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
      cabin: !!ticket && action !== "unboard" && (action === "board" || current.cabin),
      ...(landing || newTicket ? { panel: false } : {}),
      destinations,
      ...(landing && !useCharter.getState().film ? { film: landing } : {}),
    });
    if (action === "cancel" || action === "decline") useCharter.setState({ panel: false });
  } catch (e) {
    if (!read) {
      const error = e instanceof Error ? e.message : "Belum berhasil.";
      useCharter.setState({ error });
      if (action === "board") useGame.getState().setToast(error);
    }
  } finally {
    if (read) reading = false;
    if (!read) useCharter.setState({ busy: false });
  }
}

export function charterContextActions(): ContextAction[] {
  const [x, y, z] = useGame.getState().playerPos;
  const { charter, film, cabin, busy } = useCharter.getState();
  const board = nearGate(x, y, z);
  if (film || cabin || (!board && !nearCounter(x, y, z))) return [];
  const paid = charter?.paid && !charter.flown;
  const point = board ? GATE : CHECK_IN;
  return [
    {
      id: board ? "airport:board" : "airport:charter",
      label: board ? "Masuk pesawat" : paid ? "Lihat tiket" : "Check-in",
      title: board ? "Garbarata A1 · Cung Air" : "Soekarno-Hatta · CGK",
      distance: Math.hypot(x - point[0], z - point[2]),
      priority: 2,
      busy,
      execute: () => {
        if (board) void charterCommand("board");
        else useCharter.setState({ panel: true, error: "" });
      },
    },
  ];
}
