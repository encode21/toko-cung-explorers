import type { ContextAction } from "@/game/interactions/context-action";
import { ownVehicle } from "@/game/vehicles/runtime";
import { useGame } from "@/state/game-store";
import { deliveryCommand, trackedSelfOrder, useDelivery, type DeliveryPile } from "./store";

/** Client range for handing a parcel over; the server allows 10 m for a slightly older position. */
export const HANDOVER_RADIUS = 8;

/** Paket antar sendiri di halaman warung: angkat dulu (seperti dus grosir bawa sendiri), lalu antar. */
export function deliveryPileActions(): ContextAction[] {
  if (ownVehicle()) return [];
  const [px, , pz] = useGame.getState().playerPos;
  const order = trackedSelfOrder();
  if (order?.status === "IN_TRANSIT") {
    const distance = Math.hypot(px - order.pos[0], pz - order.pos[2]);
    if (distance <= HANDOVER_RADIUS)
      return [
        {
          id: `delivery-handover:${order.id}`,
          label: "Serahkan paket",
          title: order.npcName,
          distance,
          priority: 0,
          busy: useDelivery.getState().busy,
          execute: () => deliveryCommand("delivery_complete", { orderId: order.id }),
        },
      ];
  }
  let best: { pile: DeliveryPile; distance: number } | null = null;
  for (const pile of Object.values(useDelivery.getState().piles).flat()) {
    const distance = Math.hypot(px - pile.x, pz - pile.z);
    if (distance <= 2.6 && (!best || distance < best.distance)) best = { pile, distance };
  }
  if (!best) return [];
  const { pile, distance } = best;
  return [
    {
      id: `delivery-pile:${pile.orderId}`,
      label: `Angkat paket ${pile.npcName} (${pile.boxes} dus)`,
      title: "Pesan antar",
      distance,
      priority: 2,
      busy: useDelivery.getState().busy,
      execute: async () => {
        if (!(await deliveryCommand("delivery_pickup", { orderId: pile.orderId }))) return;
        useDelivery.getState().setActiveSelfOrderId(pile.orderId);
        const game = useGame.getState();
        game.setWaypoint("delivery-target");
        game.setToast(
          `📦 Paket terangkat! Antar ke ${pile.npcName}: jalan kaki, motor, atau mobil.`,
        );
      },
    },
  ];
}
