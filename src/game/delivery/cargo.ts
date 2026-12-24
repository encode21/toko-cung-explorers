import { useGang } from "@/game/gang/store";
import { useMobility } from "@/game/mobility/store";
import type { RideVehicle } from "@/game/vehicles/model";
import { nearestParkedVehicle, ownVehicle, vehicleContextAction } from "@/game/vehicles/runtime";
import { useGame } from "@/state/game-store";
import type { DeliveryVehicle } from "./model";
import {
  activeSelfOrders,
  deliveryCommand,
  getDeliverySnapshot,
  selfLoad,
  useDelivery,
} from "./store";

/** How close the vehicle must stand to be loaded; long enough for a truck on the road out front. */
export const LOAD_RANGE = 12;

export type Cargo = {
  ride: RideVehicle;
  /** The same vehicle in the Pesan antar fleet, which owns the capacity. */
  fleet: DeliveryVehicle;
  name: string;
  riding: boolean;
  near: boolean;
  /** Why parcels cannot go in, in the player's words. */
  blocked: string | undefined;
};

/** The player's own Cung Niaga vehicle on this street, parked or being driven. */
export function cargoVehicle(): Cargo | null {
  const delivery = getDeliverySnapshot();
  const inside = useGang.getState().inside;
  const ride = (useMobility.getState().vehicles ?? []).find(
    (v) => v.mine && v.niaga && (v.pose.gang ?? null) === inside,
  );
  if (!delivery || !ride) return null;
  const orders = activeSelfOrders(delivery);
  const inUse = (v: DeliveryVehicle) => orders.some((o) => o.vehicleId === v.id);
  const same = delivery.vehicles.filter((v) => v.ownership === "owned" && v.variant === ride.niaga);
  const fleet = same.find(inUse) ?? same.find((v) => v.status === "IDLE") ?? same[0];
  if (!fleet) return null;
  const riding = ownVehicle()?.id === ride.id;
  const [x, , z] = useGame.getState().playerPos;
  const { boxes } = selfLoad(delivery);
  const name = fleet.type === "truk" ? "truk" : ride.model === "pickup" ? "pickup" : "Viral";
  let blocked: string | undefined;
  if (!inUse(fleet) && fleet.status === "BROKEN") blocked = `Perbaiki ${name} dulu di Pesan antar`;
  else if (!inUse(fleet) && fleet.status === "BUSY") blocked = `Kurir sedang memakai ${name}`;
  else if (
    fleet.type === "truk" &&
    delivery.rules.require_truck_courier &&
    !delivery.couriers.length
  )
    blocked = "Truk butuh minimal 1 kurir. Rekrut di Pesan antar";
  else if (Math.max(boxes, ...orders.map((o) => o.boxes)) > fleet.capacity)
    blocked = `Paketnya melebihi muatan ${name} (${fleet.capacity} dus)`;
  return {
    ride,
    fleet,
    name,
    riding,
    near: riding || Math.hypot(ride.pose.x - x, ride.pose.z - z) <= LOAD_RANGE,
    blocked,
  };
}

/** The vehicle that takes the parcels if the player loads now. */
export function loadTarget(cargo = cargoVehicle()) {
  return cargo?.near && !cargo.blocked ? cargo.fleet : undefined;
}

/** Parcels on board are inside the player's vehicle on this street, not in their arms. */
export function stowedCargo() {
  const cargo = cargoVehicle();
  const { loaded } = selfLoad(getDeliverySnapshot());
  return cargo && loaded.length && loaded.every((o) => o.vehicleId === cargo.fleet.id)
    ? cargo
    : null;
}

async function switchToCargo() {
  const target = loadTarget();
  const orders = activeSelfOrders(getDeliverySnapshot());
  if (!target || orders.every((o) => o.vehicleId === target.id)) return true;
  return deliveryCommand("delivery_switch_vehicle", { vehicleId: target.id });
}

/** Board the nearest vehicle; a parcel in hand goes into it when it is the player's cargo vehicle. */
export function boardWithParcels() {
  const { loaded } = selfLoad(getDeliverySnapshot());
  if (loaded.length && nearestParkedVehicle()?.id === cargoVehicle()?.ride.id) void switchToCargo();
  return vehicleContextAction();
}

/** Load one parcel, or every waiting parcel that still fits. */
export async function loadParcels(only?: number) {
  if (!(await switchToCargo())) return;
  for (const { id } of selfLoad(getDeliverySnapshot()).orders) {
    if (only !== undefined && id !== only) continue;
    const load = selfLoad(getDeliverySnapshot());
    const order = load.orders.find((o) => o.id === id);
    if (order?.status !== "DISPATCHED" || !load.fits(order)) continue;
    if (!(await deliveryCommand("delivery_pickup", { orderId: id }))) return;
  }
  const tracked = selfLoad(getDeliverySnapshot()).loaded[0];
  if (tracked && useDelivery.getState().activeSelfOrderId === null)
    useDelivery.getState().setActiveSelfOrderId(tracked.id);
  const cargo = stowedCargo();
  const game = useGame.getState();
  game.setWaypoint("delivery-target");
  game.setToast(
    cargo
      ? `📦 Paket sudah di ${cargo.name}.${cargo.riding ? " Ikuti panah ke pelanggan." : " Naik lalu ikuti panah."}`
      : "📦 Paket siap diantar. Ketuk Pakai kendaraan supaya tidak perlu jalan kaki.",
  );
}
