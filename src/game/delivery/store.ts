import { create } from "zustand";
import { createId } from "@/lib/id";
import { warungCommand, useWarung } from "@/game/warung/store";
import { useGame } from "@/state/game-store";
import type { DeliveryOrder, DeliverySnapshot } from "./model";

export type DeliveryPile = {
  orderId: number;
  npcName: string;
  boxes: number;
  x: number;
  z: number;
};

export interface DeliveryState {
  busy: boolean;
  error: string | null;
  /** Currently tracked self-delivery order ID (for HUD waypoint & handover). */
  activeSelfOrderId: number | null;
  setActiveSelfOrderId: (id: number | null) => void;
  /** Parcels waiting outside the warung, per mounted scene. */
  piles: Partial<Record<"city" | "gang", DeliveryPile[]>>;
  clearError: () => void;
}

export const useDelivery = create<DeliveryState>((set) => ({
  busy: false,
  error: null,
  activeSelfOrderId: null,
  piles: {},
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

export function trackedSelfOrder(): DeliveryOrder | undefined {
  const orders = activeSelfOrders(getDeliverySnapshot());
  return orders.find((o) => o.id === useDelivery.getState().activeSelfOrderId) ?? orders[0];
}

/** Where the tracked order needs the player next: the parcel first, then the customer. */
export function deliveryStop(
  order: DeliveryOrder,
): { position: [number, number, number]; area: "city" | "gang" } | null {
  if (order.status === "IN_TRANSIT") return { position: order.pos, area: "city" };
  const { piles } = useDelivery.getState();
  for (const area of ["city", "gang"] as const) {
    const pile = piles[area]?.find((p) => p.orderId === order.id);
    if (pile) return { position: [pile.x, 0, pile.z], area };
  }
  return null;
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
    | "delivery_recall"
    | "delivery_complete"
    | "delivery_courier_hire"
    | "delivery_courier_fire"
    | "delivery_courier_pay"
    | "delivery_repair"
    | "delivery_buy_vehicle",
  payload: Record<string, unknown> = {},
): Promise<boolean> {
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
    // warungCommand reports a refusal as null, never as an exception.
    if (!(await warungCommand(action, data))) {
      const { error } = useWarung.getState();
      if (action !== "delivery_read")
        useDelivery.setState({ error: error || "Warung masih memproses. Coba lagi." });
      return false;
    }
    const snap = getDeliverySnapshot();
    const selfOrders = activeSelfOrders(snap);
    const currentTracked = useDelivery.getState().activeSelfOrderId;
    if (selfOrders.length > 0 && !selfOrders.some((o) => o.id === currentTracked)) {
      useDelivery.setState({ activeSelfOrderId: selfOrders[0]!.id });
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
