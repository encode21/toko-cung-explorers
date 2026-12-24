import { useEffect, useRef } from "react";
import { useGame } from "@/state/game-store";
import { useHud } from "@/state/hud-store";
import { useTravelScene } from "@/ui/hud/travel-loader";
import { mobilityNow } from "@/game/mobility/store";
import { boatCommand, fleetCommand, useFleet } from "./store";

/** The scene and its controls must always take over and release together. */
export function useSailingView() {
  const open = useHud((s) => s.sheet === "melaut");
  const sailing = useFleet((s) => s.boat?.boat.trip?.status === "sailing");
  const outdoors = useGame((s) => !s.inside && s.overlay === "none" && !s.pendingTeleport);
  const city = useTravelScene((s) => s.mounted?.art === "kota");
  return open && sailing && city && outdoors;
}

/** Maintain a sailing trip even with the phone closed. The server settles after
 * 60 seconds without crew contact, or at returnsAt, whichever comes first. */
export function BoatRuntime() {
  const open = useHud((s) => s.sheet === "melaut");
  const trip = useFleet((s) => s.boat?.boat.trip);
  const sailing = trip?.status === "sailing";
  // Keep listening with the phone closed: any crew member can cast off.
  const boardingCrew = trip?.status === "boarding" && trip.capacity > 1;
  const returnsAt = trip?.returnsAt;
  const hauls = useFleet((s) => s.boat?.boat.haulsPerTrip);
  const awaitingCrew = sailing && trip.crew.length > 1 && trip.casts === hauls;

  // Whoever closed the phone after boarding sails along instead of staying on the pier.
  const boarded = useRef<number | null>(null);
  useEffect(() => {
    if (trip?.status === "sailing" && boarded.current === trip.id) {
      if (useHud.getState().sheet === null) useHud.getState().setSheet("melaut");
      else if (useHud.getState().sheet !== "melaut")
        useGame.getState().setToast("Kapalmu berangkat! Buka Nelayan di HP untuk ikut menjaring.");
    }
    boarded.current = trip?.status === "boarding" ? trip.id : null;
  }, [trip?.id, trip?.status]);

  useEffect(() => {
    if (open) void boatCommand("read");
  }, [open]);

  // A full or sailing unit may be free again after leaving the crew or docking.
  useEffect(() => {
    if (open && trip?.status !== "sailing") void fleetCommand("read");
  }, [open, trip?.status]);

  useEffect(() => {
    if (!sailing && !boardingCrew) return;
    const read = () => void boatCommand("read");
    const visible = () => {
      if (!document.hidden) read();
    };
    const end = Date.parse(returnsAt ?? "") + 250;
    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      const untilDock = end - mobilityNow();
      // Keep one timer. A late heartbeat must not crowd out the settlement read.
      const delay =
        !sailing || awaitingCrew
          ? 5000
          : !Number.isFinite(end)
            ? 20_000
            : untilDock <= 0
              ? 5000
              : untilDock < 25_000
                ? untilDock
                : 20_000;
      timer = setTimeout(() => {
        read();
        schedule();
      }, delay);
    };
    schedule();
    document.addEventListener("visibilitychange", visible);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [sailing, boardingCrew, awaitingCrew, returnsAt]);
  return null;
}
