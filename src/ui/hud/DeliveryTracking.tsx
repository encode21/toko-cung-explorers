import { useEffect } from "react";
import { Car, Navigation, PackageCheck, X } from "lucide-react";
import { useWarung } from "@/game/warung/store";
import {
  boardWithParcels,
  cargoVehicle,
  LOAD_RANGE,
  loadParcels,
  loadTarget,
  stowedCargo,
} from "@/game/delivery/cargo";
import { deliveryCommand, selfLoad, useDelivery } from "@/game/delivery/store";
import { HANDOVER_RADIUS } from "@/game/delivery/fleet-actions";
import { deliveryGuide } from "@/game/delivery/guide";
import { useGang } from "@/game/gang/store";
import { useHome } from "@/game/home/store";
import { useMobility } from "@/game/mobility/store";
import { vehicleFor } from "@/game/vehicles/model";
import { nearestParkedVehicle } from "@/game/vehicles/runtime";
import { connectionId } from "@/net/channel-store";
import { useHud } from "@/state/hud-store";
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
  const docks = useDelivery((s) => s.docks);
  const inGang = useGang((s) => s.inside !== null);
  const inHome = useHome((s) => s.inside);
  const vehicles = useMobility((s) => s.vehicles);
  const riding = !!vehicleFor(vehicles ?? [], connectionId);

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
  const cargo = cargoVehicle();
  const target = loadTarget(cargo);
  const load = selfLoad(delivery, target);
  const selfOrders = load.loaded.length ? load.loaded : load.orders;
  const waiting = load.orders.length - load.loaded.length;
  if (selfOrders.length === 0) return null;

  const order = selfOrders.find((o) => o.id === activeSelfOrderId) ?? selfOrders[0]!;
  const carrying = order.status === "IN_TRANSIT";
  const guide = deliveryGuide();
  const dist = guide
    ? Math.hypot(playerPos[0] - guide.position[0], playerPos[2] - guide.position[2])
    : null;
  const arrived = carrying && !guide?.via && dist !== null && dist <= HANDOVER_RADIUS;

  // Loading and unloading happen in front of the own warung, on foot or from the driver seat.
  const dock = docks[inGang ? "gang" : "city"];
  const atDock =
    !inHome &&
    !!dock &&
    Math.hypot(playerPos[0] - dock[0], playerPos[2] - dock[1]) <= (cargo?.near ? LOAD_RANGE : 7);
  const loadable =
    atDock &&
    (load.orders.some((o) => o.status === "DISPATCHED" && load.fits(o))
      ? !carrying || !!target
      : !!target && load.orders.some((o) => o.vehicleId !== target.id));
  // Someone who bought a Cung Niaga vehicle should learn here that it takes the parcels.
  const owned = delivery.vehicles.some((v) => v.ownership === "owned" && v.variant);
  const cargoTip = !atDock
    ? null
    : cargo
      ? (cargo.blocked ?? (cargo.near ? null : `Dekatkan ${cargo.name} ke warung untuk memuat`))
      : owned
        ? "Panggil kendaraan niagamu, paket bisa langsung dimuat"
        : null;
  // The step the player is on; riding is a tip, so walking straight to a nearby house also works.
  const step = !carrying ? 0 : riding || arrived ? 2 : 1;
  // On the road only the destination and load matter; the buttons return at the warung or the customer.
  const compact = riding && !atDock && !arrived;
  const parked = carrying && !riding ? nearestParkedVehicle() : undefined;

  return (
    <aside
      className="delivery-hud-pill"
      data-compact={compact || undefined}
      aria-label="Pengantaran aktif"
    >
      <h5>
        📦 {carrying ? "Antar ke" : "Ambil paket"} {order.npcName}
      </h5>
      <ol className="delivery-steps">
        {["Muat paket", "Naik kendaraan", "Serahkan"].map((label, i) => (
          <li key={label} aria-current={i === step ? "step" : undefined} data-done={i < step}>
            {label}
          </li>
        ))}
      </ol>
      <div className="delivery-muted">
        {inHome ? (
          "Keluar rumah dulu"
        ) : (
          <>
            {guide?.hint ?? "Paket di depan warungmu"}
            {dist !== null && (
              <>
                {" "}
                · <strong>{Math.round(dist)} m</strong>
              </>
            )}
          </>
        )}
      </div>
      <div className="delivery-load">
        <span>
          Muatan{target && ` ${cargo!.name}`} <strong>{load.boxes}</strong>
          {Number.isFinite(load.max) && `/${load.max}`} dus
        </span>
        {carrying && waiting > 0 && <span>{waiting} paket lagi di warung</span>}
      </div>
      {cargoTip && <div className="delivery-badge">{cargoTip}</div>}
      {atDock && (
        <ul className="delivery-load-list">
          {load.orders.map((o) => {
            const onBoard = o.status === "IN_TRANSIT";
            const fits = load.fits(o);
            return (
              <li key={o.id}>
                <span>
                  {o.npcName} · {o.boxes} dus
                </span>
                <button
                  type="button"
                  className={`delivery-btn ${onBoard ? "delivery-btn--secondary" : "delivery-btn--primary"}`}
                  disabled={busy || (!onBoard && !fits)}
                  onClick={() =>
                    void (onBoard
                      ? deliveryCommand("delivery_unload", { orderId: o.id })
                      : loadParcels(o.id))
                  }
                >
                  {onBoard ? "Turunkan" : fits ? "Muat" : "Penuh"}
                </button>
              </li>
            );
          })}
        </ul>
      )}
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
        {loadable && (
          <button
            type="button"
            className="delivery-btn delivery-btn--accent"
            disabled={busy}
            onClick={() => void loadParcels()}
          >
            <PackageCheck size={13} aria-hidden />{" "}
            {target ? `Muat ke ${cargo!.name}` : "Muat semua yang muat"}
          </button>
        )}
        {arrived ? (
          <button
            type="button"
            className="delivery-btn delivery-btn--accent"
            disabled={busy}
            onClick={() => void deliveryCommand("delivery_complete", { orderId: order.id })}
          >
            <PackageCheck size={13} aria-hidden /> Serahkan
          </button>
        ) : (
          (carrying ? !loadable : atDock && owned && !cargo) &&
          !riding &&
          !inHome && (
            <button
              type="button"
              className="delivery-btn delivery-btn--accent"
              onClick={() => {
                if (parked) boardWithParcels();
                else useHud.getState().setSheet("garasi");
              }}
            >
              <Car size={13} aria-hidden />{" "}
              {parked
                ? stowedCargo()
                  ? "Naik"
                  : "Muat paket & naik"
                : carrying
                  ? "Pakai kendaraan"
                  : "Panggil kendaraan"}
            </button>
          )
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
