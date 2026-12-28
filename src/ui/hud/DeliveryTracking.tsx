import { useEffect, useState } from "react";
import { GameButton, GameModal } from "@/ui/game-ui/GamePanel";
import {
  Car,
  ChevronLeft,
  ChevronRight,
  Ellipsis,
  Navigation,
  PackageCheck,
  Undo2,
} from "lucide-react";
import { ParcelArt } from "./ParcelArt";
import { rupiah } from "@/game/warung/model";
import { ProductArt } from "@/game/warung/ProductArt";
import { deliveryPileActions } from "@/game/delivery/fleet-actions";
import { useWarung } from "@/game/warung/store";
import {
  boardWithParcels,
  cargoVehicle,
  isPersonalCar,
  loadingLabel,
  LOAD_RANGE,
  loadParcels,
  loadTarget,
} from "@/game/delivery/cargo";
import { deliveryCommand, selfLoad, trackedSelfOrder, useDelivery } from "@/game/delivery/store";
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

/** Fallback when walking without route guidance, and the parcel control in driving navigation. */
export function ParcelShortcut({ driving = false }: { driving?: boolean }) {
  const orders = useWarung((s) => s.data?.delivery?.orders);
  useDelivery((s) => s.activeSelfOrderId);
  if (!orders?.length) return null;
  const order = trackedSelfOrder();
  if (!order) return null;
  return (
    <button
      type="button"
      className={driving ? "drive-parcel" : "mmo-side-button"}
      data-hud-control
      data-parcel
      aria-label={`Paket ${order.npcName} · ${order.boxes} dus`}
      aria-haspopup="dialog"
      onClick={() => useHud.getState().setSheet("self-delivery")}
    >
      <ParcelArt />
      {driving ? <b>{order.boxes}</b> : <span className="mmo-side-label">Paket</span>}
    </button>
  );
}

export function DeliveryTracking() {
  const delivery = useWarung((s) => s.data?.delivery);
  const open = useHud((s) => s.sheet === "self-delivery");
  const carrying = delivery?.orders.some((o) => o.assignedSelf && o.status === "IN_TRANSIT");
  useDelivery((s) => s.activeSelfOrderId);
  const personal = carrying && trackedSelfOrder()?.vehicleType === "personal";
  const rideId = useMobility((s) => {
    const ride = carrying && vehicleFor(s.vehicles ?? [], connectionId);
    return ride && (!personal || isPersonalCar(ride)) ? ride.id : undefined;
  });
  useEffect(() => {
    if (rideId) useDelivery.setState({ rideId, inHand: null });
    else if (!carrying) useDelivery.setState({ rideId: null, inHand: null });
  }, [carrying, rideId]);
  const hasParcel = open && !!trackedSelfOrder();
  useEffect(() => {
    if (open && !hasParcel) useHud.getState().setSheet(null);
  }, [open, hasParcel]);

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

  return hasParcel ? <ParcelPanel /> : null;
}

function ParcelPanel() {
  const delivery = useWarung((s) => s.data?.delivery);
  const playerPos = useGame((s) => s.playerPos);
  const setWaypoint = useGame((s) => s.setWaypoint);
  useDelivery((s) => s.activeSelfOrderId);
  const busy = useDelivery((s) => s.busy);
  const error = useDelivery((s) => s.error);
  useDelivery((s) => s.piles);
  const docks = useDelivery((s) => s.docks);
  const inGang = useGang((s) => s.inside !== null);
  const inHome = useHome((s) => s.inside);
  const vehicles = useMobility((s) => s.vehicles);
  const riding = !!vehicleFor(vehicles ?? [], connectionId);

  const [previewId, setPreviewId] = useState<number | null>(null);
  const [more, setMore] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const close = () => {
    if (useHud.getState().sheet === "self-delivery") useHud.getState().setSheet(null);
  };
  const tracked = trackedSelfOrder();
  if (!delivery || !tracked) return null;
  const cargo = cargoVehicle();
  const target = loadTarget(cargo);
  const load = selfLoad(delivery, target);
  const dock = docks[inGang ? "gang" : "city"];
  const atDock =
    !inHome &&
    !!dock &&
    Math.hypot(playerPos[0] - dock[0], playerPos[2] - dock[1]) <= (cargo?.near ? LOAD_RANGE : 7);
  const stops = atDock || !load.loaded.length ? load.orders : load.loaded;
  const order = stops.find((o) => o.id === previewId) ?? tracked;
  const index = stops.indexOf(order);
  const cycle = (delta: number) => {
    setPreviewId(stops[(index + delta + stops.length) % stops.length]!.id);
    setMore(false);
    setConfirm(false);
  };
  const active = order.id === tracked.id;
  const waiting = order.status === "DISPATCHED";
  const guide = active ? deliveryGuide() : null;
  const distance =
    guide &&
    Math.round(Math.hypot(playerPos[0] - guide.position[0], playerPos[2] - guide.position[2]));
  const action =
    active &&
    !inHome &&
    !waiting &&
    deliveryPileActions().find(
      (a) => a.id === `delivery-take:${order.id}` || a.id === `delivery-handover:${order.id}`,
    );
  const needCar = atDock && waiting && order.vehicleType === "personal" && !target;
  const canLoad = !needCar && atDock && waiting && load.fits(order);
  const canBatch =
    !needCar &&
    atDock &&
    load.orders.filter((o) => o.status === "DISPATCHED" && load.fits(o)).length > 1;
  const parked = !inHome && !riding && nearestParkedVehicle();
  const showRide = !needCar && !riding && !inHome && (!waiting || atDock);
  const primary = action
    ? action.label
    : canLoad || needCar
      ? target && target.id !== "personal"
        ? `Muat ke ${cargo!.name}`
        : loadingLabel(target, needCar)
      : !active
        ? "Tuju alamat"
        : "Ikuti rute";
  const go = async () => {
    if (needCar) {
      useHud.getState().setSheet("garasi");
      return;
    }
    if (action) {
      await action.execute();
      if (useDelivery.getState().error) return;
    } else if (canLoad) {
      if (!(await loadParcels(order.id))) return;
    } else {
      useDelivery.getState().setActiveSelfOrderId(order.id);
      setWaypoint("delivery-target");
    }
    close();
  };
  const tip = needCar
    ? "Parkir mobil pribadi di depan warung untuk memuat dus."
    : atDock && waiting && !load.fits(order)
      ? "Muatan penuh. Antar dulu paket yang sudah dimuat."
      : atDock && cargo?.blocked
        ? cargo.blocked
        : atDock && cargo && !cargo.near
          ? `Dekatkan ${cargo.name} ke warung untuk memuat`
          : riding && order.vehicleType === "personal" && !waiting
            ? "Setelah parkir, turun dan ambil dus di bagasi."
            : guide?.via
              ? guide.hint
              : order.gimmick?.label;
  return (
    <GameModal
      title={waiting ? "Pengambilan" : "Pengantaran"}
      className="game-light parcel-ticket"
      bodyClassName="parcel-body"
      onClose={close}
      headerAccessory={
        stops.length > 1 && (
          <div className="parcel-pages">
            <button type="button" aria-label="Paket sebelumnya" onClick={() => cycle(-1)}>
              <ChevronLeft />
            </button>
            <b>
              {index + 1} / {stops.length}
            </b>
            <button type="button" aria-label="Paket berikutnya" onClick={() => cycle(1)}>
              <ChevronRight />
            </button>
          </div>
        )
      }
    >
      <div className="parcel-waybill">
        <div className="parcel-stamp">
          <ParcelArt />
          <b>{order.boxes} dus</b>
        </div>
        <div className="parcel-address">
          <strong>{order.npcName}</strong>
          <span>{order.addressLabel}</span>
          <div className="parcel-products">
            {order.items.map((item) => (
              <span key={item.itemId} title={item.name} aria-label={item.name + " " + item.qty}>
                <ProductArt id={item.itemId} size={28} />
                <b>×{item.qty}</b>
              </span>
            ))}
          </div>
        </div>
        <div className="parcel-fare">
          <span>Ongkir</span>
          <b>{rupiah(order.ongkir)}</b>
          <small>
            Muatan {load.boxes}/{load.max}
          </small>
        </div>
      </div>
      {tip && <div className="parcel-hint">{tip}</div>}
      {error && (
        <div className="delivery-badge delivery-badge--warn" role="alert">
          {error}
        </div>
      )}
      {more && (
        <div className="parcel-tools">
          {atDock && !waiting && (
            <GameButton
              className="game-button-soft"
              disabled={busy}
              onClick={async () => {
                if (await deliveryCommand("delivery_unload", { orderId: order.id })) close();
              }}
            >
              Turunkan di warung
            </GameButton>
          )}
          <GameButton
            className="game-button-soft"
            disabled={busy}
            onClick={async () => {
              if (!confirm) return setConfirm(true);
              if (await deliveryCommand("delivery_recall", { orderId: order.id })) close();
            }}
          >
            <Undo2 size={16} />
            {confirm ? "Kembalikan ke warung?" : "Batalkan antar"}
          </GameButton>
        </div>
      )}
      <div className="parcel-tools">
        <GameButton
          className="game-button-soft"
          aria-label="Opsi paket"
          aria-expanded={more}
          onClick={() => {
            setMore(!more);
            setConfirm(false);
          }}
        >
          <Ellipsis size={20} />
        </GameButton>
        {canBatch && (
          <GameButton
            className="game-button-soft"
            disabled={busy}
            onClick={async () => {
              if (await loadParcels()) close();
            }}
          >
            Muat sekaligus
          </GameButton>
        )}
        {showRide && !canBatch && !action && (
          <GameButton
            className="game-button-soft"
            disabled={busy}
            onClick={() => {
              if (parked) {
                close();
                boardWithParcels();
              } else useHud.getState().setSheet("garasi");
            }}
          >
            <Car size={19} />
            {parked ? "Naik" : "Kendaraan"}
          </GameButton>
        )}
        <GameButton
          className="parcel-primary"
          disabled={
            busy ||
            !!(action && action.busy) ||
            (waiting && !canLoad && !needCar && load.loaded.length > 0)
          }
          onClick={() => void go()}
        >
          {needCar ? (
            <Car size={19} />
          ) : action || canLoad ? (
            <PackageCheck size={20} />
          ) : (
            <Navigation size={19} />
          )}
          {primary}
          {!needCar && !canLoad && !action && distance !== null && ` · ${distance} m`}
        </GameButton>
      </div>
    </GameModal>
  );
}
