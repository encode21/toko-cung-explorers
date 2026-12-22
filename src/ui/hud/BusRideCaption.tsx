import { useBusService, busBoarding } from "@/game/world/bus-service";
import { busStopAt, openBusMenu, useBusTravel } from "@/game/world/halte-actions";
import { brtLineOf } from "@/game/world/transjakarta";
import { useGame } from "@/state/game-store";
import { BusTravelPanel } from "./BusTravelPanel";
import { busPose, skipBusRide, useBusRide } from "@/game/world/bus-ride";
import { busSight } from "@/game/world/bus-tour";
import { useEffect, useState } from "react";

type Sight = ReturnType<typeof busSight>;

/** Names what the bus is passing, each place once per ride, so the trip doubles as a city tour. */
function useBusSight(driving: boolean) {
  const [sight, setSight] = useState<Sight>(null);
  useEffect(() => {
    if (!driving) return setSight(null);
    const seen = new Set<string>();
    let shownAt = 0;
    const timer = window.setInterval(() => {
      const next = busSight(busPose.x, busPose.z, seen);
      if (next) {
        seen.add(next.id);
        shownAt = Date.now();
        setSight(next);
      } else if (Date.now() - shownAt > 7000) setSight(null);
    }, 500);
    return () => window.clearInterval(timer);
  }, [driving]);
  return sight;
}

/** Bottom caption while the bus is driving. The street stays visible, unlike the travel card. */
export function BusRideCaption() {
  const scheduled = useBusRide((s) => s.scheduled);
  const riding = useBusRide((s) => s.riding);
  const ready = useBusRide((s) => s.ready);
  const title = useBusRide((s) => s.title);
  const stop = useBusRide((s) => s.stop);
  const waiting = useBusRide((s) => s.waiting);
  const departureIn = useBusRide((s) => s.departureIn);
  const boarded = useBusRide((s) => s.boarded);
  const fade = useBusRide((s) => s.fade);
  const service = useBusService();
  const menu = useBusTravel((s) => s.from);
  const player = useGame((s) => s.playerPos);
  const sight = useBusSight(riding && ready && !stop);
  const nearby = service.stop ? busStopAt(service.stop) : null;
  const boarding = service.stop ? busBoarding(service.stop) : null;
  const showArrival =
    !riding &&
    !menu &&
    nearby &&
    boarding?.atStop &&
    Math.hypot(player[0] - nearby.board[0], player[2] - nearby.board[2]) < 18 &&
    player[1] < 3;
  return (
    <>
      <BusTravelPanel />
      {showArrival && (
        <div className="bus-ride-caption" role="status" data-ui-panel>
          <div>
            <strong>Bus di {nearby.name}</strong>
            <small>
              {boarding.canBoard
                ? `Naik sekarang · berangkat ${Math.max(1, Math.ceil((boarding.departureAt - boarding.now) / 1000))} detik lagi`
                : boarding.boardingToken
                  ? "Pintu sedang ditutup · segera berangkat"
                  : "Pintu naik sedang disiapkan…"}
            </small>
          </div>
          <button type="button" onClick={() => openBusMenu(nearby.id)}>
            Pilih tujuan
          </button>
        </div>
      )}
      {riding && (
        <div className="bus-ride-caption" role="status" data-ui-panel>
          <div>
            <strong>{sight ? `Lewat ${sight.label}` : stop ? stop.name : title}</strong>
            <small>
              {sight
                ? sight.detail
                : !ready
                  ? "Menunggu jalur halte kosong…"
                  : stop
                    ? waiting
                      ? `${waiting} penumpang naik · berangkat ${departureIn} detik lagi`
                      : `Berangkat ${departureIn} detik lagi`
                    : scheduled != null
                      ? `Koridor ${brtLineOf(scheduled)} · Jalur khusus`
                      : `${boarded} penumpang naik sepanjang rute`}
            </small>
          </div>
          <small>Geser layar untuk melihat sekeliling</small>
          <button type="button" onClick={skipBusRide}>
            Lewati
          </button>
        </div>
      )}
      {fade > 0.01 && <div className="bus-ride-fade" style={{ opacity: fade }} aria-hidden />}
    </>
  );
}
