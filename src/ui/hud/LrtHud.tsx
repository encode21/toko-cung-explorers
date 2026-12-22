import { PurchaseAmount } from "@/ui/game-ui/PurchaseAmount";
import { useEffect, useState } from "react";
import { TrainFront } from "lucide-react";
import { busNow, useBusService } from "@/game/world/bus-service";
import { LRT_DWELL_MS, LRT_FARE, LRT_LEG_MS, lrtPose, lrtStop } from "@/game/world/lrt";
import {
  closeLrtMenu,
  leaveLrt,
  lrtDeparture,
  lrtDestinations,
  rideLrt,
  useLrtRide,
} from "@/game/world/lrt-ride";
import { LRT_SEATS } from "@/game/world/lrt-riders";
import { brtStop } from "@/game/world/transjakarta";
import { GameButton, GameModal } from "@/ui/game-ui/GamePanel";

const fare = `Rp${LRT_FARE.toLocaleString("id-ID")}`;
const minutes = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000));
  return s < 60 ? `${s} detik` : `${Math.floor(s / 60)} menit${s % 60 ? ` ${s % 60} detik` : ""}`;
};
const transit = (stop: ReturnType<typeof lrtStop>) =>
  stop.halte
    ? (stop.linked ? "Tersambung ke " : "Dekat ") + brtStop(stop.halte).name
    : "Stasiun LRT";

function LrtPanel({ from, direction }: { from: Parameters<typeof lrtStop>[0]; direction: 0 | 1 }) {
  const { busy, error } = useLrtRide();
  const w = lrtDeparture(from, direction);
  const seconds = Math.max(
    1,
    Math.ceil(((w.now < w.arrivalAt ? w.arrivalAt : w.departureAt) - w.now) / 1000),
  );
  const status = !w.synced
    ? "Menghubungkan jadwal LRT…"
    : w.canBoard
      ? `Kereta di peron · berangkat ${seconds} detik lagi`
      : w.now < w.arrivalAt
        ? `Kereta berikutnya dalam ${seconds} detik.`
        : "Pintu kereta sedang bergerak…";
  const stops = lrtDestinations(from, direction);
  return (
    <GameModal
      title="Mau turun di mana?"
      subtitle={`${lrtStop(from).name} · Peron ${direction + 1} arah ${stops[0]!.stop.label} · ${fare}`}
      onClose={closeLrtMenu}
      className="bus-travel-panel"
    >
      <p role="status" className="bus-travel-hint">
        {status}
      </p>
      {error && (
        <p className="bus-travel-error" role="alert">
          {error}
        </p>
      )}
      <div className="bus-travel-options">
        {stops.map(({ stop, hops }) => (
          <GameButton
            key={stop.id}
            disabled={busy || !w.canBoard}
            onClick={() => void rideLrt(stop.id)}
          >
            <TrainFront size={24} aria-hidden />
            <span>
              <strong>{stop.label}</strong>
              <small>
                {minutes(hops * LRT_LEG_MS - LRT_DWELL_MS)} · {transit(stop)}
                {hops > 6 ? ` · lebih cepat lewat Peron ${2 - direction}` : ""}
              </small>
            </span>
            <b>
              <PurchaseAmount amount={LRT_FARE} />
            </b>
          </GameButton>
        ))}
      </div>
      {busy && <p role="status">Membayar tiket LRT…</p>}
    </GameModal>
  );
}

/** Destination list on the platform, and the caption with camera choices during the ride. */
export function LrtHud() {
  const { menu, trip, view, seat, fade } = useLrtRide();
  useBusService();
  const [, refresh] = useState(0);
  const live = !!menu || !!trip;
  useEffect(() => {
    if (!live) return;
    const timer = window.setInterval(() => refresh((n) => n + 1), 250);
    return () => window.clearInterval(timer);
  }, [live]);
  const pose = trip && lrtPose(trip.direction, trip.shift, busNow());
  return (
    <>
      {menu && <LrtPanel {...menu} />}
      {trip && pose && (
        <div className="bus-ride-caption lrt-ride-caption" role="status" data-ui-panel>
          <div>
            <strong>{pose.stopped ? pose.from.name : `Berikutnya: ${pose.to.label}`}</strong>
            <small>
              Turun di {lrtStop(trip.to).label} · {minutes(trip.arriveAt - busNow())} lagi
            </small>
          </div>
          <button
            type="button"
            onClick={() => useLrtRide.setState({ view: view === "cabin" ? "cinema" : "cabin" })}
          >
            {view === "cabin" ? "Sinematik" : "Kabin"}
          </button>
          {view === "cabin" && (
            <button
              type="button"
              aria-label="Ganti tempat"
              onClick={() => useLrtRide.setState({ seat: (seat + 1) % LRT_SEATS.length })}
            >
              {LRT_SEATS[(seat + 1) % LRT_SEATS.length]!.label}
            </button>
          )}
          <button type="button" onClick={leaveLrt}>
            Lewati
          </button>
        </div>
      )}
      {fade > 0.01 && <div className="bus-ride-fade" style={{ opacity: fade }} aria-hidden />}
    </>
  );
}
