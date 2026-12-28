import { useGang } from "@/game/gang/store";
import { useMobility } from "@/game/mobility/store";
import { hasCabin, type RideVehicle } from "@/game/vehicles/model";
import { nearestParkedVehicle, ownVehicle, vehicleContextAction } from "@/game/vehicles/runtime";
import { useGame } from "@/state/game-store";
import { personalCar, tripVehicleId, type DeliveryVehicle } from "./model";
import {
  deliveryCommand,
  getDeliverySnapshot,
  selfLoad,
  trackedSelfOrder,
  useDelivery,
} from "./store";

/** How close the vehicle must stand to be loaded; long enough for a truck on the road out front. */
export const LOAD_RANGE = 12;

export type Cargo = {
  ride: RideVehicle;
  fleet: DeliveryVehicle | NonNullable<ReturnType<typeof personalCar>>;
  name: string;
  riding: boolean;
  near: boolean;
  /** Why parcels cannot go in, in the player's words. */
  blocked: string | undefined;
};

export function isPersonalCar(v: RideVehicle) {
  return (
    !!v.mine && !v.niaga && v.model !== "bromo-jeep" && v.model !== "truck" && hasCabin(v.model)
  );
}

/** The player's own car or Cung Niaga vehicle on this street. */
export function cargoVehicle(): Cargo | null {
  const delivery = getDeliverySnapshot();
  if (!delivery) return null;
  const inside = useGang.getState().inside;
  const current = ownVehicle();
  const ride = (useMobility.getState().vehicles ?? []).find(
    (v) =>
      ((v.mine && v.niaga) || isPersonalCar(v)) &&
      (v.pose.gang ?? null) === inside &&
      (!current || current.id === v.id),
  );
  if (!ride) return null;
  const riding = current?.id === ride.id;
  const [x, , z] = useGame.getState().playerPos;
  const near = riding || Math.hypot(ride.pose.x - x, ride.pose.z - z) <= LOAD_RANGE;
  const { orders, boxes } = selfLoad(delivery);
  const need = Math.max(boxes, ...orders.map((o) => o.boxes));
  if (!ride.niaga) {
    const fleet = personalCar(delivery);
    if (!fleet) return null;
    const blocked =
      need > fleet.capacity ? `Bagasi mobil hanya muat ${fleet.capacity} dus` : undefined;
    return { ride, fleet, riding, near, name: "mobil", blocked };
  }
  const inUse = (v: DeliveryVehicle) => orders.some((o) => o.vehicleId === v.id);
  const same = delivery.vehicles.filter((v) => v.ownership === "owned" && v.variant === ride.niaga);
  const fleet = same.find(inUse) ?? same.find((v) => v.status === "IDLE") ?? same[0];
  if (!fleet) return null;
  const name = fleet.type === "truk" ? "truk" : ride.model === "pickup" ? "pickup" : "Viar";
  let blocked: string | undefined;
  if (!inUse(fleet) && fleet.status === "BROKEN") blocked = `Perbaiki ${name} dulu di Pesan antar`;
  else if (!inUse(fleet) && fleet.status === "BUSY") blocked = `Kurir sedang memakai ${name}`;
  else if (
    fleet.type === "truk" &&
    delivery.rules.require_truck_courier &&
    !delivery.couriers.length
  )
    blocked = "Truk butuh minimal 1 kurir. Rekrut di Pesan antar";
  else if (need > fleet.capacity)
    blocked = `Paketnya melebihi muatan ${name} (${fleet.capacity} dus)`;
  return { ride, fleet, name, riding, near, blocked };
}

/** The vehicle that takes the parcels if the player loads now. */
export function loadTarget(cargo = cargoVehicle()) {
  if (!cargo?.near || cargo.blocked) return undefined;
  if (cargo.ride.niaga && trackedSelfOrder()?.vehicleType === "personal") return undefined;
  return cargo.fleet;
}

export function loadingLabel(target: ReturnType<typeof loadTarget>, needCar: boolean) {
  if (needCar) return "Panggil mobil";
  if (target?.id === "personal") return "Muat ke bagasi";
  return target ? "Muat paket" : "Angkat paket";
}

/** Only the selected parcel leaves the parked vehicle. The remaining stops stay on board. */
export function stowedCargo() {
  if (!getDeliverySnapshot()?.orders.length) return null;
  const order = trackedSelfOrder();
  const { rideId, inHand } = useDelivery.getState();
  if (!order || order.status !== "IN_TRANSIT" || inHand === order.id) return null;
  const ride = (useMobility.getState().vehicles ?? []).find(
    (v) => v.id === rideId && (v.pose.gang ?? null) === useGang.getState().inside,
  );
  if (ride && isPersonalCar(ride))
    return { ride, name: "mobil", riding: ownVehicle()?.id === ride.id };
  const cargo = cargoVehicle();
  if (ride)
    return {
      ride,
      name: cargo?.ride.id === ride.id ? cargo.name : "kendaraan",
      riding: ownVehicle()?.id === ride.id,
    };
  return cargo && order.stowed !== false && tripVehicleId(order) === cargo.fleet.id ? cargo : null;
}

async function switchToCargo(target: ReturnType<typeof loadTarget>) {
  const { orders } = selfLoad(getDeliverySnapshot());
  if (!target || orders.every((o) => tripVehicleId(o) === target.id)) return true;
  return deliveryCommand("delivery_switch_vehicle", { vehicleId: target.id });
}

/** Board the nearest vehicle; a parcel in hand goes into it when it is the player's cargo vehicle. */
export function boardWithParcels() {
  if (ownVehicle() || !selfLoad(getDeliverySnapshot()).loaded.length) return vehicleContextAction();
  const cargo = cargoVehicle();
  if (!cargo || nearestParkedVehicle()?.id !== cargo.ride.id) return vehicleContextAction();
  if (cargo.blocked) {
    useGame.getState().setToast(cargo.blocked);
    return true;
  }
  void switchToCargo(cargo.fleet).then((ok) => {
    if (ok && nearestParkedVehicle()?.id === cargo.ride.id) vehicleContextAction();
  });
  return true;
}

/** Load one parcel, or every waiting parcel that still fits. */
export async function loadParcels(only?: number) {
  const cargo = cargoVehicle();
  const target = loadTarget(cargo);
  const { orders } = selfLoad(getDeliverySnapshot());
  if (
    !target &&
    orders.some((o) => (only === undefined || o.id === only) && o.vehicleType === "personal")
  ) {
    useGame.getState().setToast("Dekatkan mobil pribadi ke warung untuk memuat dus.");
    return false;
  }
  if (!(await switchToCargo(target))) return false;
  const ride = target ? cargo?.ride : ownVehicle();
  for (const { id } of orders) {
    if (only !== undefined && id !== only) continue;
    const load = selfLoad(getDeliverySnapshot());
    const order = load.orders.find((o) => o.id === id);
    if (order?.status !== "DISPATCHED" || !load.fits(order)) continue;
    if (!(await deliveryCommand("delivery_pickup", { orderId: id, stow: !!ride }))) return false;
    if (ride) useDelivery.setState({ rideId: ride.id, inHand: null });
  }
  const tracked = selfLoad(getDeliverySnapshot()).loaded[0];
  if (tracked && useDelivery.getState().activeSelfOrderId === null)
    useDelivery.getState().setActiveSelfOrderId(tracked.id);
  const stowed = stowedCargo();
  const game = useGame.getState();
  game.setWaypoint("delivery-target");
  game.setToast(
    stowed?.name === "mobil"
      ? "Paket masuk bagasi. Ambil lagi setelah parkir di tujuan."
      : stowed
        ? `Paket dimuat ke ${stowed.name}`
        : "Paket siap diantar",
  );
  return true;
}
