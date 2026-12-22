/** @jsxImportSource @/game/jsx */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { engkelStock } from "../vehicles/engkel";
import { VehicleModel } from "@/game/traffic/VehicleModel";
import { StyledBatch } from "@/game/assets/StyledBatch";
import { useWarung } from "@/game/warung/store";
import { WARUNG_LOTS } from "@/game/warung/lots";
import { useGang } from "@/game/gang/store";
import { GANG_SIDEWALK_EDGE, housePose } from "@/game/gang/model";
import type { VehicleKind } from "@/game/vehicles/definitions";
import { Billboard, Text } from "@react-three/drei";
import { boxStack } from "@/game/warung/KulakanDeliveryScene";
import { useDelivery, type DeliveryPile } from "./store";
import type { DeliveryOrder, DeliveryVehicle } from "./model";

function vehicleKindFor(type: DeliveryVehicle["type"]): VehicleKind {
  return type === "motor" ? "motorcycle" : type === "viar" ? "viar" : "truck";
}

function vehicleColorFor(type: DeliveryVehicle["type"], variant?: string | null) {
  return type === "motor" ? "#315c46" : type === "viar" ? "#e6a817" : engkelStock(variant);
}

/** Animates an NPC courier vehicle moving toward the customer's house along a simple lerp. */
function CourierTransitVehicle({
  order,
  origin,
  variant,
}: {
  order: DeliveryOrder;
  variant: string | null | undefined;
  origin: [number, number];
}) {
  const ref = useRef<Group>(null);
  const dx = order.pos[0] - origin[0];
  const dz = order.pos[2] - origin[1];
  const yaw = Math.atan2(dx, dz);

  useFrame(() => {
    if (!ref.current || !order.etaAt) return;
    const etaMs = Date.parse(order.etaAt);
    const totalMs = 35000;
    const remain = Math.max(0, etaMs - Date.now());
    const progress = Math.max(0, Math.min(1, 1 - remain / totalMs));
    ref.current.position.set(origin[0] + dx * progress, 0, origin[1] + dz * progress);
    ref.current.rotation.y = yaw;
  });

  const kind = vehicleKindFor(order.vehicleType ?? "motor");
  const color = vehicleColorFor(order.vehicleType ?? "motor", variant);
  return (
    <group ref={ref} position={[origin[0], 0, origin[1]]}>
      <VehicleModel kind={kind} color={color} rider />
    </group>
  );
}

type Frame = { x: number; z: number; yaw: number; front: number; side: 1 | -1 };

/** Lokasi warung pemain: kavling kota (lots/lotMarket seperti "Warungku" di peta) atau rumah di kampung. */
function useDeliveryFrame(area: "city" | "gang"): Frame | null {
  const warungId = useWarung((s) => s.data?.warung?.id ?? null);
  const cityLot = useWarung((s) => {
    const id = s.data?.warung?.id;
    return s.lots.find((l) => l.id === id)?.lot ?? s.data?.lotMarket?.find((o) => o.mine)?.lot;
  });
  const gang = useGang((s) => s.data);
  return useMemo(() => {
    if (warungId === null) return null;
    if (area === "city") {
      const lot = cityLot === undefined ? undefined : WARUNG_LOTS[cityLot];
      return lot
        ? { x: lot.x, z: lot.z, yaw: lot.rotation, front: lot.depth / 2 + 1.6, side: 1 }
        : null;
    }
    const house = gang?.houses.find(
      (h) => h.mine && h.warung?.id === warungId && h.warung.lot === null,
    );
    if (!gang || !house) return null;
    const p = housePose(house.number, gang.layout);
    // Posisi paket dihitung dari tepi trotoar di depan rumah.
    return {
      x: gang.layout.origin[0] + p.x,
      z: gang.layout.origin[2] + p.z,
      yaw: p.yaw,
      front: Math.abs(p.x) - GANG_SIDEWALK_EDGE - 1.6,
      side: p.x < 0 ? -1 : 1,
    };
  }, [area, warungId, cityLot, gang]);
}

/** Paket antar sendiri di halaman warung dan kurir yang sedang mengantar di kota. */
export function DeliveryVehicles({ area = "city" }: { area?: "city" | "gang" }) {
  const delivery = useWarung((s) => s.data?.delivery);
  const frame = useDeliveryFrame(area);
  const piles = useMemo(() => {
    if (!frame || !delivery?.unlocked) return [];
    const cos = Math.cos(frame.yaw);
    const sin = Math.sin(frame.yaw);
    return delivery.orders
      .filter((o) => o.assignedSelf && o.status === "DISPATCHED")
      .map((o, i) => {
        const lx = -frame.side * (2.4 + i * 1.3);
        const front = frame.front + 0.4;
        return {
          order: o,
          x: frame.x + lx * cos + front * sin,
          z: frame.z - lx * sin + front * cos,
        };
      });
  }, [frame, delivery]);

  useEffect(() => {
    const setPiles = (next: DeliveryPile[]) =>
      useDelivery.setState((s) => ({ piles: { ...s.piles, [area]: next } }));
    setPiles(
      piles.map(({ order, x, z }) => ({
        orderId: order.id,
        npcName: order.npcName,
        boxes: order.boxes,
        x,
        z,
      })),
    );
    return () => setPiles([]);
  }, [area, piles]);

  useEffect(() => {
    const dock: [number, number] | undefined = frame
      ? [frame.x + Math.sin(frame.yaw) * frame.front, frame.z + Math.cos(frame.yaw) * frame.front]
      : undefined;
    const setDock = (next: typeof dock) =>
      useDelivery.setState((s) => ({ docks: { ...s.docks, [area]: next } }));
    setDock(dock);
    return () => setDock(undefined);
  }, [area, frame]);

  if (!frame || !delivery?.unlocked) return null;
  const origin: [number, number] = [
    frame.x + Math.sin(frame.yaw) * frame.front,
    frame.z + Math.cos(frame.yaw) * frame.front,
  ];
  const activeCourierOrders =
    area === "city"
      ? delivery.orders.filter((o) => !o.assignedSelf && o.status === "IN_TRANSIT" && o.etaAt)
      : [];

  if (!piles.length && !activeCourierOrders.length) return null;
  return (
    <group>
      {piles.map(({ order, x, z }) => (
        <group key={`pile-${order.id}`} position={[x, 0, z]} rotation-y={frame.yaw}>
          <StyledBatch items={boxStack(order.boxes, -0.27, 0)} />
          <Billboard position={[0, 1.6, 0]}>
            <Text fontSize={0.2} color="#fff9e9" outlineWidth={0.02} outlineColor="#4b2a12">
              {`📦 ${order.npcName} · ${order.boxes} dus`}
            </Text>
          </Billboard>
        </group>
      ))}
      {activeCourierOrders.map((order) => (
        <CourierTransitVehicle
          key={order.id}
          order={order}
          origin={origin}
          variant={delivery.vehicles.find((v) => v.id === order.vehicleId)?.variant}
        />
      ))}
    </group>
  );
}
