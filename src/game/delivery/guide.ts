import { useGang } from "@/game/gang/store";
import { CITY_GANG_GATE, gangHalte } from "@/game/gang/model";
import { useWarung } from "@/game/warung/store";
import { useMobility } from "@/game/mobility/store";
import { vehicleFor } from "@/game/vehicles/model";
import { connectionId } from "@/net/channel-store";
import { stowedCargo } from "./cargo";
import { trackedSelfOrder, useDelivery } from "./store";

export type DeliveryGuide = {
  position: [number, number, number];
  /** Set when the stop is in the other world: `position` is then the way there. */
  via?: "gate" | "halte" | "drive" | "cargo";
  hint: string;
};

/** Where the player should walk now for the tracked self-delivery: the parcel, the customer, or the door between worlds. */
export function deliveryGuide(): DeliveryGuide | null {
  const order = trackedSelfOrder();
  if (!order) return null;
  const { inside, data: gang } = useGang.getState();
  const riding = !!vehicleFor(useMobility.getState().vehicles ?? [], connectionId);
  /** Out of this kampung: drivers cross the gate, walkers take the bus. */
  const leave = (to: string): DeliveryGuide | null => {
    if (!gang) return null;
    const [ox, , oz] = gang.layout.origin;
    if (riding)
      return { position: [ox, 0, oz - 13], via: "drive", hint: `Lewati Gerbang Kampung ke ${to}` };
    const [x, , z] = gangHalte(gang.layout);
    return { position: [x, 0, z], via: "halte", hint: `Naik bus di halte ke ${to}` };
  };

  const cargo = stowedCargo();
  if (cargo && !cargo.riding) {
    const { x, z } = cargo.ride.pose;
    // The parcels are in the vehicle: it has to come along before anything can be handed over.
    if (inside !== null || Math.hypot(x - order.pos[0], z - order.pos[2]) > 30)
      return { position: [x, 0, z], via: "cargo", hint: `Naik ${cargo.name}, paketnya di dalam` };
  }
  if (order.status === "IN_TRANSIT")
    return inside === null ? { position: order.pos, hint: order.addressLabel } : leave("kota");

  const pile = useDelivery
    .getState()
    .piles[inside === null ? "city" : "gang"]?.find((p) => p.orderId === order.id);
  if (pile) return { position: [pile.x, 0, pile.z], hint: "Paket di depan warungmu" };

  const { data, lots } = useWarung.getState();
  const inCity =
    lots.some((l) => l.id === data?.warung?.id) || !!data?.lotMarket?.some((offer) => offer.mine);
  if (inside !== null) return leave(inCity ? "kota" : "kampungmu");
  if (inCity) return null;
  const gate = gang?.layout.gate ?? CITY_GANG_GATE;
  if (riding)
    return {
      position: [gate.x, 0, gate.z + 2],
      via: "drive",
      hint: "Paket di rumahmu, lewati Gerbang Kampung",
    };
  return {
    position: [gate.x - 6.2, 0, gate.z - 1.8],
    via: "gate",
    hint: "Paket di rumahmu, masuk lewat Gerbang Kampung",
  };
}
