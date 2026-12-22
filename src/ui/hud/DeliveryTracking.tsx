import { useEffect } from "react";
import { Navigation, PackageCheck, X } from "lucide-react";
import { useWarung } from "@/game/warung/store";
import {
  activeSelfOrders,
  deliveryCommand,
  deliveryStop,
  useDelivery,
} from "@/game/delivery/store";
import { HANDOVER_RADIUS } from "@/game/delivery/fleet-actions";
import { useGang } from "@/game/gang/store";
import { useGame } from "@/state/game-store";
import "./delivery-panel.css";

/** Floating HUD tracker when the player is personally delivering an order. */
export function DeliveryTracking() {
  const delivery = useWarung((s) => s.data?.delivery);
  const inWarung = useWarung((s) => !!s.inside);
  const playerPos = useGame((s) => s.playerPos);
  const setWaypoint = useGame((s) => s.setWaypoint);
  const activeSelfOrderId = useDelivery((s) => s.activeSelfOrderId);
  const busy = useDelivery((s) => s.busy);
  const error = useDelivery((s) => s.error);
  useDelivery((s) => s.piles);
  const inGang = useGang((s) => s.inside !== null);

  // Kurir NPC selesai di server saat warung diproses; minta begitu ETA habis supaya uang langsung masuk.
  const nextCourierEta = (delivery?.orders ?? [])
    .filter((o) => !o.assignedSelf && o.status === "IN_TRANSIT" && o.etaAt)
    .map((o) => Date.parse(o.etaAt!))
    .filter(Number.isFinite)
    .sort((a, b) => a - b)[0];
  useEffect(() => {
    if (nextCourierEta === undefined) return;
    const timer = window.setTimeout(
      () => void deliveryCommand("delivery_read"),
      Math.max(0, nextCourierEta - Date.now()) + 800,
    );
    return () => window.clearTimeout(timer);
  }, [nextCourierEta]);

  if (inWarung || !delivery) return null;
  const selfOrders = activeSelfOrders(delivery);
  if (selfOrders.length === 0) return null;

  const order = selfOrders.find((o) => o.id === activeSelfOrderId) ?? selfOrders[0]!;
  const carrying = order.status === "IN_TRANSIT";
  // Kampung and city are separate scenes: a distance only means something inside the same one.
  const stop = deliveryStop(order);
  const dist =
    stop && (stop.area === "gang") === inGang
      ? Math.hypot(playerPos[0] - stop.position[0], playerPos[2] - stop.position[2])
      : null;
  const arrived = carrying && dist !== null && dist <= HANDOVER_RADIUS;
  const place = carrying ? order.addressLabel : "Paket di depan warungmu";

  return (
    <aside className="delivery-hud-pill" aria-label="Pengantaran aktif">
      <h5>
        📦 {carrying ? "Antar ke" : "Ambil paket"} {order.npcName}
      </h5>
      <div className="delivery-muted">
        {place}
        {dist !== null ? (
          <>
            {" "}
            · <strong>{Math.round(dist)} m</strong>
          </>
        ) : (
          carrying && inGang && " · keluar kampung lewat halte"
        )}
      </div>
      {order.gimmick && (
        <div className="delivery-badge delivery-badge--warn">{order.gimmick.label}</div>
      )}
      <div className="delivery-actions">
        <button
          type="button"
          className="delivery-btn delivery-btn--secondary"
          onClick={() => setWaypoint("delivery-target")}
        >
          <Navigation size={13} aria-hidden /> Arah
        </button>
        {carrying && (
          <button
            type="button"
            className="delivery-btn delivery-btn--accent"
            disabled={busy || !arrived}
            onClick={() => void deliveryCommand("delivery_complete", { orderId: order.id })}
          >
            <PackageCheck size={13} aria-hidden />{" "}
            {arrived ? "Serahkan" : `Serahkan di jarak ${HANDOVER_RADIUS} m`}
          </button>
        )}
        <button
          type="button"
          className="delivery-btn delivery-btn--warn"
          disabled={busy}
          title="Paket kembali siap kirim di warung"
          onClick={() => void deliveryCommand("delivery_recall", { orderId: order.id })}
        >
          <X size={13} aria-hidden /> Batal
        </button>
      </div>
      {error && (
        <div className="delivery-badge delivery-badge--warn" role="alert">
          {error}
        </div>
      )}
    </aside>
  );
}
