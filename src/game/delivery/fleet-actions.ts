import type { ContextAction } from "@/game/interactions/context-action";
import { useGang } from "@/game/gang/store";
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
import { HANDOVER_RADIUS } from "./dropoff";

/** Both F and the ticket use the same live check, including the parked vehicle. */
export function deliveryPileActions(): ContextAction[] {
  if (ownVehicle()) return [];
  const [px, , pz] = useGame.getState().playerPos;
  const order = trackedSelfOrder();
  const stop = order?.status === "IN_TRANSIT" ? deliveryGuide() : null;
  const { busy, error, piles, handoff } = useDelivery.getState();
  if (handoff) return [];
  if (order && (stop?.take || stop?.handover)) {
    const distance = Math.hypot(px - stop.position[0], pz - stop.position[2]);
    if (distance <= HANDOVER_RADIUS) {
      return [
        {
          id: `${stop.take ? "delivery-take" : "delivery-handover"}:${order.id}`,
          label: stop.take ? "Ambil dus" : "Serahkan paket",
          title: `${order.npcName} · ${order.boxes} dus`,
          distance,
          priority: 0,
          busy,
          error: error ?? undefined,
          execute: async () => {
            const game = useGame.getState();
            if (stop.take) {
              if (order.stowed && !(await deliveryCommand("delivery_take", { orderId: order.id })))
                return;
              useDelivery.setState({
                inHand: order.id,
                handoff: { order, player: [...game.playerPos], vehicle: stop.position },
              });
              window.setTimeout(() => useDelivery.setState({ handoff: null }), 500);
              game.setWaypoint("delivery-target");
              game.setToast(`Bawa ${order.boxes} dus ke ${order.npcName}`);
            } else if (await deliveryCommand("delivery_complete", { orderId: order.id })) {
              useDelivery.setState({ handoff: { order, player: [...game.playerPos] } });
              window.setTimeout(() => useDelivery.setState({ handoff: null }), 1250);
            }
          },
        },
      ];
    }
  }
  const target = loadTarget(cargoVehicle());
  const load = selfLoad(getDeliverySnapshot(), target);
  const area = useGang.getState().inside === null ? "city" : "gang";
  const closest = (piles[area] ?? [])
    .filter((p) =>
      load.orders.some((o) => o.id === p.orderId && o.status === "DISPATCHED" && load.fits(o)),
    )
    .map((p) => ({ ...p, distance: Math.hypot(px - p.x, pz - p.z) }))
    .sort((a, b) => a.distance - b.distance)[0];
  if (!closest || closest.distance > 2.6) return [];
  return [
    {
      id: `delivery-piles:${closest.orderId}`,
      label: target ? "Muat paket" : "Angkat paket",
      title: `${closest.npcName} · ${closest.boxes} dus`,
      distance: closest.distance,
      priority: 0,
      busy,
      error: error ?? undefined,
      execute: () => loadParcels(closest.orderId),
    },
  ];
}
