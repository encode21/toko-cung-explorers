import { create } from "zustand";
import { createId } from "@/lib/id";
import { syncMobilityPosition } from "@/game/mobility/store";
import { warungCommand, useWarung } from "@/game/warung/store";
import { useGame } from "@/state/game-store";
import { tripVehicleId, type DeliveryOrder, type DeliverySnapshot } from "./model";
import { courierKind, courierTrip, type DeliveryDock } from "./courier";

export type DeliveryPile = {
  orderId: number;
  npcName: string;
  boxes: number;
  x: number;
  z: number;
};

export type ParcelTransfer = {
  order: DeliveryOrder;
  player: [number, number, number];
  vehicle?: [number, number, number];
};

export interface DeliveryState {
  busy: boolean;
  error: string | null;
  /** Currently tracked self-delivery order ID (for HUD waypoint & handover). */
  activeSelfOrderId: number | null;
  setActiveSelfOrderId: (id: number | null) => void;
  /** Ride that last carried this load, including ordinary vehicles without a fleet slot. */
  rideId: string | null;
  inHand: number | null;
  handoff: ParcelTransfer | null;
  /** Parcels waiting outside the warung, per mounted scene. */
  piles: Partial<Record<"city" | "gang", DeliveryPile[]>>;
  /** Loading spot in front of the own warung, per mounted scene. */
  docks: Partial<Record<"city" | "gang", DeliveryDock>>;
  /** Start loading only for confirmed local dispatches, never on a read or reconnect. */
  departures: Record<number, number>;
  courierView: (ReturnType<typeof courierTrip>["view"] & { until: number }) | null;
  clearError: () => void;
}

export const useDelivery = create<DeliveryState>((set) => ({
  busy: false,
  error: null,
  activeSelfOrderId: null,
  rideId: null,
  inHand: null,
  handoff: null,
  piles: {},
  docks: {},
  departures: {},
  courierView: null,
  setActiveSelfOrderId: (id) => set({ activeSelfOrderId: id }),
  clearError: () => set({ error: null }),
}));

export function getDeliverySnapshot(): DeliverySnapshot | null {
  return (
    (useWarung.getState().data as { delivery?: DeliverySnapshot | null } | null)?.delivery ?? null
  );
}

export function activeSelfOrders(delivery: DeliverySnapshot | null | undefined): DeliveryOrder[] {
  if (!delivery) return [];
  return delivery.orders.filter(
    (o) => o.assignedSelf && (o.status === "DISPATCHED" || o.status === "IN_TRANSIT"),
  );
}

/**
 * Boxes on board against the fleet vehicle picked for this trip, or against `target` when the
 * parcels would move to that vehicle on loading. The server enforces the same limit.
 */
export function selfLoad(
  delivery: DeliverySnapshot | null | undefined,
  target?: { id: number | "personal" },
) {
  const orders = activeSelfOrders(delivery);
  const loaded = orders.filter((o) => o.status === "IN_TRANSIT");
  const carrier = (o: DeliveryOrder) => target?.id ?? tripVehicleId(o);
  const used = (vehicleId: ReturnType<typeof carrier>) =>
    loaded.reduce((sum, o) => sum + (carrier(o) === vehicleId ? o.boxes : 0), 0);
  const capacity = (vehicleId: ReturnType<typeof carrier>) =>
    vehicleId === "personal"
      ? (delivery?.personalCarCapacity ?? 0)
      : (delivery?.vehicles.find((v) => v.id === vehicleId)?.capacity ?? Infinity);
  const vehicleIds = [...new Set(orders.map(carrier))];
  return {
    orders,
    loaded,
    boxes: loaded.reduce((sum, o) => sum + o.boxes, 0),
    max: vehicleIds.reduce<number>((sum, id) => sum + capacity(id), 0),
    fits: (o: DeliveryOrder) => used(carrier(o)) + o.boxes <= capacity(carrier(o)),
  };
}

export function trackedSelfOrder(): DeliveryOrder | undefined {
  // Deliver what is on board first, then go back for the rest.
  const all = activeSelfOrders(getDeliverySnapshot());
  const loaded = all.filter((o) => o.status === "IN_TRANSIT");
  const orders = loaded.length ? loaded : all;
  return orders.find((o) => o.id === useDelivery.getState().activeSelfOrderId) ?? orders[0];
}

export async function deliveryCommand(
  action:
    | "delivery_read"
    | "delivery_request_chat"
    | "delivery_accept"
    | "delivery_reject"
    | "delivery_prepare"
    | "delivery_dispatch"
    | "delivery_pickup"
    | "delivery_take"
    | "delivery_unload"
    | "delivery_switch_vehicle"
    | "delivery_recall"
    | "delivery_cancel"
    | "delivery_complete"
    | "delivery_courier_hire"
    | "delivery_courier_fire"
    | "delivery_courier_pay"
    | "delivery_repair"
    | "delivery_buy_vehicle",
  payload: Record<string, unknown> = {},
): Promise<boolean> {
  if (useDelivery.getState().busy) return false;
  useDelivery.setState({ busy: true, error: null });
  try {
    const needsRequestId = [
      "delivery_accept",
      "delivery_dispatch",
      "delivery_complete",
      "delivery_courier_hire",
      "delivery_courier_pay",
      "delivery_repair",
      "delivery_buy_vehicle",
    ].includes(action);
    const data = needsRequestId ? { requestId: createId(), ...payload } : payload;
    // The server checks where the player stands, so send that first.
    if (action === "delivery_complete") await syncMobilityPosition();
    // warungCommand reports a refusal as null, never as an exception.
    if (!(await warungCommand(action, data))) {
      const { error } = useWarung.getState();
      if (action !== "delivery_read")
        useDelivery.setState({ error: error || "Warung masih memproses. Coba lagi." });
      return false;
    }
    const snap = getDeliverySnapshot();
    if (action === "delivery_dispatch" && payload["courierId"] && snap) {
      const { departures: previous, docks } = useDelivery.getState();
      const departures: Record<number, number> = {};
      const now = Date.now();
      for (const order of snap.orders) {
        if (order.status !== "IN_TRANSIT" || order.assignedSelf) continue;
        // Match the parcels, not the courier: the admin asks, but someone else drives.
        const at = (payload["orderIds"] as number[]).includes(order.id) ? now : previous[order.id];
        if (at) departures[order.id] = at;
      }
      const [x, , z] = useGame.getState().playerPos;
      const dock = Object.values(docks).find((d) => d && Math.hypot(x - d.x, z - d.z) < 12);
      const order = snap.orders.find((o) => departures[o.id] === now);
      const vehicle = snap.vehicles.find((v) => v.id === order?.vehicleId);
      let courierView = null;
      if (dock && order && vehicle) {
        const trip = courierTrip(dock, courierKind(vehicle), { x: order.pos[0], z: order.pos[2] });
        courierView = { ...trip.view, until: now + (trip.depart + 1.15) * 1000 };
      }
      useDelivery.setState({ departures, courierView });
    }
    const selfOrders = activeSelfOrders(snap);
    const currentTracked = useDelivery.getState().activeSelfOrderId;
    const { loaded } = selfLoad(snap);
    const held = useDelivery.getState().inHand;
    if (!loaded.length) useDelivery.setState({ rideId: null, inHand: null });
    else if (held && !loaded.some((o) => o.id === held)) useDelivery.setState({ inHand: null });
    const pool = loaded.length ? loaded : selfOrders;
    if (selfOrders.length > 0 && !pool.some((o) => o.id === currentTracked)) {
      // Several parcels on board: carry on with the nearest customer.
      const [x, , z] = useGame.getState().playerPos;
      const away = (o: DeliveryOrder) => Math.hypot(o.pos[0] - x, o.pos[2] - z);
      const next = pool.reduce((a, b) => (away(b) < away(a) ? b : a));
      useDelivery.setState({ activeSelfOrderId: next.id });
    } else if (selfOrders.length === 0 && currentTracked !== null) {
      useDelivery.setState({ activeSelfOrderId: null });
    }
    const game = useGame.getState();
    if (!selfOrders.length && game.waypoint === "delivery-target") game.setWaypoint(null);
    return true;
  } catch (err) {
    useDelivery.setState({
      error: err instanceof Error ? err.message : "Gagal memproses pengantaran.",
    });
    return false;
  } finally {
    useDelivery.setState({ busy: false });
  }
}
