import { useGang } from "@/game/gang/store";
import { CITY_GANG_GATE, gangHalte } from "@/game/gang/model";
import { useWarung } from "@/game/warung/store";
import { useMobility } from "@/game/mobility/store";
import { vehicleFor } from "@/game/vehicles/model";
import { connectionId } from "@/net/channel-store";
import { parkedForDelivery, tailgate } from "./dropoff";
import { stowedCargo } from "./cargo";
import { trackedSelfOrder, useDelivery } from "@/game/delivery/store";

/** A single waypoint ID survives loading, changing vehicles and switching customers. */
export function useDeliveryWaypoint(active: boolean) {
  useWarung((s) => (active ? s.data?.delivery?.orders : null));
  useDelivery((s) => (active ? s.piles : null));
  useDelivery((s) => (active ? s.inHand : null));
  useDelivery((s) => (active ? s.rideId : null));
  useDelivery((s) => (active ? s.activeSelfOrderId : null));
  useMobility((s) => (active ? s.vehicles : null));
}

export type DeliveryGuide = {
  position: [number, number, number];
  /** Set when the stop is in the other world: `position` is then the way there. */
  via?: "gate" | "halte" | "drive" | "cargo";
  handover?: boolean;
  take?: "bagasi" | "bak" | "muatan" | "garasi";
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
  if (cargo && !riding) {
    const { x, z } = cargo.ride.pose;
    const parked =
      inside === null && parkedForDelivery({ x, z }, { x: order.pos[0], z: order.pos[2] });
    if (!parked)
      return {
        position: [x, 0, z],
        via: "cargo",
        hint: `Naik ${cargo.name}, parkir dekat ${order.npcName}`,
      };
    const take = cargo.name === "mobil" ? "bagasi" : cargo.name === "kendaraan" ? "muatan" : "bak";
    return {
      position: tailgate(cargo.ride),
      via: "cargo",
      take,
      hint:
        take === "bagasi"
          ? "Ambil dus di bagasi"
          : take === "bak"
            ? `Ke bak ${cargo.name}`
            : "Ambil dus",
    };
  }
  if (order.stowed && !riding && inside === null) {
    if (order.vehicleType === "personal")
      return { position: order.pos, via: "cargo", take: "garasi", hint: "Panggil mobil pribadi" };
    return { position: order.pos, take: "muatan", hint: "Ambil dus dari muatan" };
  }
  if (order.status === "IN_TRANSIT")
    return inside === null
      ? { position: order.pos, handover: true, hint: order.addressLabel }
      : leave("kota");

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
