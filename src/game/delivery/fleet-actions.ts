import type { ContextAction } from "@/game/interactions/context-action";
import { useGang } from "@/game/gang/store";
import { openWarungPanel } from "@/game/warung/store";
import { ownVehicle } from "@/game/vehicles/runtime";
import { useGame } from "@/state/game-store";
import { useHud } from "@/state/hud-store";
import { loadingLabel, loadParcels, loadTarget } from "./cargo";
import { deliveryGuide } from "./guide";
import {
  deliveryCommand,
  getDeliverySnapshot,
  selfLoad,
  trackedSelfOrder,
  useDelivery,
} from "./store";
import { HANDOVER_RADIUS } from "./dropoff";
import { adminDelivery } from "./model";
import { packingSpot } from "./courier";

export function deliveryAdminActions(): ContextAction[] {
  const delivery = getDeliverySnapshot();
  const area = useGang.getState().inside === null ? "city" : "gang";
  const { docks, busy } = useDelivery.getState();
  const dock = docks[area];
  if (!dock || !delivery?.unlocked) return [];
  const { admin, offer } = adminDelivery(delivery);
  if (!admin || !offer) return [];
  const { x, z } = packingSpot(dock);
  const [px, py, pz] = useGame.getState().playerPos;
  const distance = Math.hypot(px - x, pz - z);
  if (distance > HANDOVER_RADIUS || Math.abs(py - 0.83) > 1.8) return [];
  return [
    {
      id: `delivery-admin:${offer.id}`,
      label: "Tinjau izin antar",
      title: admin.name,
      priority: 3,
      distance,
      busy,
      anchor: () => [x, 2.28, z],
      execute: () => openWarungPanel("antar"),
    },
  ];
}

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
          label: stop.take
            ? {
                garasi: "Panggil mobil",
                bagasi: "Ambil dari bagasi",
                bak: "Ambil dus",
                muatan: "Ambil dus",
              }[stop.take]
            : "Serahkan paket",
          title: `${order.npcName} · ${order.boxes} dus`,
          distance,
          priority: 0,
          busy,
          error: error ?? undefined,
          execute: async () => {
            if (stop.take === "garasi") return useHud.getState().setSheet("garasi");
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
  const target = loadTarget();
  const load = selfLoad(getDeliverySnapshot(), target);
  const area = useGang.getState().inside === null ? "city" : "gang";
  const closest = (piles[area] ?? [])
    .filter((p) =>
      load.orders.some((o) => o.id === p.orderId && o.status === "DISPATCHED" && load.fits(o)),
    )
    .map((p) => ({ ...p, distance: Math.hypot(px - p.x, pz - p.z) }))
    .sort((a, b) => a.distance - b.distance)[0];
  if (!closest || closest.distance > 2.6) return [];
  const needCar =
    !target && load.orders.find((o) => o.id === closest.orderId)?.vehicleType === "personal";
  return [
    {
      id: `delivery-piles:${closest.orderId}`,
      label: loadingLabel(target, needCar),
      title: `${closest.npcName} · ${closest.boxes} dus`,
      distance: closest.distance,
      priority: 0,
      busy,
      error: error ?? undefined,
      execute: () =>
        needCar ? useHud.getState().setSheet("garasi") : loadParcels(closest.orderId),
    },
  ];
}
