import { useEffect, useState } from "react";
import { useWarung } from "@/game/warung/store";
import { useGame } from "@/state/game-store";
import type { WarungShipment } from "@/game/warung/model";

const trucksOf = (list: WarungShipment[] | undefined) =>
  new Set((list ?? []).filter((s) => s.mode === "antar" && s.etaAt).map((s) => s.id));

// One watcher for the whole app: say when a truck leaves and when the stock is on the racks.
useWarung.subscribe((state, previous) => {
  if (!previous.data || state.data?.warung?.id !== previous.data.warung?.id) return;
  const before = trucksOf(previous.data.shipments),
    now = trucksOf(state.data?.shipments);
  const game = useGame.getState();
  // Only a truck whose ETA has passed counts as arrived, not one cancelled or switched to ambil.
  const arrived = (previous.data.shipments ?? []).some(
    (s) => before.has(s.id) && !now.has(s.id) && Date.parse(s.etaAt!) <= Date.now(),
  );
  if (arrived) game.setToast("🚚 Truk sudah sampai. Barang kulakan sudah di etalase warungmu.");
  else {
    const sent = state.data?.shipments?.find((s) => now.has(s.id) && !before.has(s.id));
    if (!sent) return;
    // The very first order lands in 15 s: its truck is already unloading at the warung.
    game.setToast(
      Date.parse(sent.etaAt!) - Date.now() <= 20_000
        ? "🚚 Truk sudah di depan warungmu. Yuk lihat barangnya diturunkan!"
        : "🚚 Truk berangkat. Sambil nunggu, buka ikon truk untuk ide jalan-jalan.",
    );
  }
});

/** Shared display state; DeliveryPrompt remains responsible for arrival polling. */
export function useDeliveryStatus() {
  const shipments = useWarung((s) => s.data?.shipments);
  const trucks = (shipments ?? []).filter(
    (shipment) =>
      shipment.mode === "antar" && shipment.etaAt && Number.isFinite(Date.parse(shipment.etaAt)),
  );
  const active = trucks.length > 0;
  const [, tick] = useState(0);
  useEffect(() => {
    if (!active) return;
    const timer = window.setInterval(() => tick((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [active]);

  const boxes = trucks.reduce((sum, shipment) => sum + shipment.boxes, 0);
  const eta = active ? Math.min(...trucks.map((shipment) => Date.parse(shipment.etaAt!))) : 0;
  const left = Math.max(0, Math.ceil((eta - Date.now()) / 1000));
  const countdown = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
  const description =
    left > 0
      ? `Truk Toko Cung mengantar ${boxes} dus. ${trucks.length > 1 ? "Pengiriman berikutnya" : "Perkiraan tiba"} dalam ${countdown}.`
      : `Truk Toko Cung sedang menurunkan barang. Total kiriman ${boxes} dus.`;

  return { active, boxes, trucks, left, countdown, description };
}
