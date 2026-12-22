import type { ContextAction } from "@/game/interactions/context-action";
import { ownVehicle } from "@/game/vehicles/runtime";
import { useGame } from "@/state/game-store";
import { cargoVehicle, loadParcels, loadTarget } from "./cargo";
import { deliveryGuide } from "./guide";
import {
  deliveryCommand,
  getDeliverySnapshot,
  selfLoad,
  trackedSelfOrder,
  useDelivery,
} from "./store";

/** Client range for handing a parcel over; the server allows 10 m for a slightly older position. */
export const HANDOVER_RADIUS = 8;

/** Paket antar sendiri di halaman warung: angkat dulu (seperti dus grosir bawa sendiri), lalu antar. */
export function deliveryPileActions(): ContextAction[] {
  if (ownVehicle()) return [];
  const [px, , pz] = useGame.getState().playerPos;
  const order = trackedSelfOrder();
  if (order?.status === "IN_TRANSIT" && !deliveryGuide()?.via) {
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
  const cargo = cargoVehicle();
  const target = loadTarget(cargo);
  const load = selfLoad(getDeliverySnapshot(), target);
  const waiting = load.orders.filter((o) => o.status === "DISPATCHED" && load.fits(o));
  const piles = Object.values(useDelivery.getState().piles).flat();
  const distance = Math.min(...piles.map((pile) => Math.hypot(px - pile.x, pz - pile.z)));
  if (distance > 2.6 || !waiting.length) return [];
  return [
    {
      id: "delivery-piles",
      label: target ? `Muat ke ${cargo!.name}` : "Muat paket",
      title: `Muatan ${load.boxes}/${load.max} dus`,
      distance,
      priority: 2,
      busy: useDelivery.getState().busy,
      execute: () => loadParcels(),
    },
  ];
}
