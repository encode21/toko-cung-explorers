/** @jsxImportSource @/game/jsx */
import { useEffect, useMemo, useRef, useState } from "react";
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
import { LodAvatar } from "@/game/npc/LodAvatar";
import type { AvatarAnimation } from "@/game/avatar/avatar-source";
import { HeldCarton } from "@/game/avatar/HeldCarton";
import { NpcLabel } from "@/game/world/NpcLabel";
import { useGame } from "@/state/game-store";
import { recipientReturn } from "./dropoff";
import { trackedSelfOrder, useDelivery, type DeliveryPile, type ParcelTransfer } from "./store";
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

  if (order.vehicleType === "personal") return null;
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

const recipients: Record<string, string> = {
  romlah: "npc-shopper-1",
  kosim: "npc-owner",
  euis: "npc-hijab-a",
  ujang: "npc-mang-udin",
  darto: "npc-pak-darman",
  haji: "npc-agus",
  sari: "npc-bu-sri",
  dimas: "npc-shopper-2",
  ningrat: "npc-hijab-b",
  cimei: "npc-cashier",
};

/** The carton travels between the parked vehicle, the player's hands and the recipient. */
function MovingParcel({ transfer }: { transfer: ParcelTransfer }) {
  const box = useRef<Group>(null);
  const elapsed = useRef(0);
  const [x, , z] = transfer.player;
  const [tx, , tz] = transfer.vehicle ?? transfer.order.pos;
  const dx = tx - x,
    dz = tz - z;
  const span = Math.max(0.01, Math.hypot(dx, dz));
  const reach = Math.min(0.46, span / 2);
  useFrame((_, delta) => {
    if (!box.current) return;
    elapsed.current += delta;
    const t = Math.min(1, elapsed.current / 0.45);
    box.current.visible = t < 1;
    const progress = transfer.vehicle ? 1 - t : t;
    const end = transfer.vehicle ? span : span - reach;
    const offset = (reach + progress * (end - reach)) / span;
    box.current.position.set(x + dx * offset, 0.78 + 0.18 * Math.sin(Math.PI * t), z + dz * offset);
  });
  return (
    <group ref={box} rotation-y={Math.atan2(dx, dz)} scale={0.86}>
      <StyledBatch items={boxStack(1)} />
    </group>
  );
}

function Recipient({
  order,
  received,
  leaving,
}: {
  order: DeliveryOrder;
  received: boolean;
  leaving: boolean;
}) {
  const root = useRef<Group>(null);
  const animation = useRef<AvatarAnimation>("Wave");
  const speed = useRef(0);
  const elapsed = useRef(0);
  const route = useMemo(() => recipientReturn(order.pos), [order.pos]);
  const [x, y, z] = order.pos;
  useFrame((_, dt) => {
    const actor = root.current;
    if (!actor) return;
    const [px, , pz] = useGame.getState().playerPos;
    if (!leaving) {
      actor.rotation.y = Math.atan2(px - x, pz - z);
      elapsed.current = received ? elapsed.current + dt : 0;
      const t = Math.max(0, Math.min(1, (elapsed.current - 0.48) / 0.6));
      actor.rotation.x = Math.sin(t * Math.PI) * 0.13;
      animation.current = elapsed.current >= 0.28 ? "CarryBox" : "Wave";
      return;
    }
    // Keep the farewell independent of the action lock and the next delivery.
    const { dx, dz, tx, tz, house } = route;
    const across = Math.hypot(dx, dz),
      inward = Math.hypot(tx, tz);
    elapsed.current += dt;
    const distance = Math.max(0, elapsed.current - 1.55) * 1.28;
    const u = across ? Math.min(1, distance / across) : 1;
    const v = Math.max(0, Math.min(1, (distance - across) / inward));
    const face = u < 1 ? Math.atan2(dx, dz) : Math.atan2(tx, tz);
    const turn = face - actor.rotation.y;
    actor.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-10 * dt));
    actor.rotation.x = 0;
    actor.position.set(x + dx * u + tx * v, y + (house ? 0.14 * v : 0), z + dz * u + tz * v);
    speed.current = distance > 0 && v < 1 ? 1.28 : 0;
    animation.current = "CarryBox";
  });
  return (
    <group position={order.pos} ref={root}>
      <LodAvatar
        avatarId={recipients[order.npcKey ?? ""] ?? "npc-shopper-1"}
        speed={speed}
        animation={animation}
        groundToWorld
      />
      {(received || leaving) && <HeldCarton animation={animation} />}
      {!leaving && <NpcLabel text={received ? "Terima kasih!" : order.npcName} height={1.73} />}
    </group>
  );
}

function NearbyRecipient() {
  const handoff = useDelivery((s) => s.handoff);
  useDelivery((s) => s.activeSelfOrderId);
  useWarung((s) => s.data?.delivery?.orders);
  const order = handoff?.order ?? trackedSelfOrder();
  const [last, setLast] = useState<DeliveryOrder | null>(null);
  const nearby = useGame(
    (s) =>
      !!order &&
      order.status === "IN_TRANSIT" &&
      Math.hypot(s.playerPos[0] - order.pos[0], s.playerPos[2] - order.pos[2]) < 26,
  );
  const departed = useGame(
    (s) => !!last && Math.hypot(s.playerPos[0] - last.pos[0], s.playerPos[2] - last.pos[2]) > 18,
  );
  useEffect(() => {
    if (handoff && !handoff.vehicle) setLast(handoff.order);
    else if (departed) setLast(null);
  }, [handoff, departed]);
  const waiting = nearby ? order : null;
  const returning = last && !departed && last.npcKey !== waiting?.npcKey ? last : null;
  return (
    <>
      {[waiting, returning].map(
        (customer) =>
          customer && (
            <Recipient
              key={customer.id}
              order={customer}
              received={!!handoff && !handoff.vehicle}
              leaving={customer === returning}
            />
          ),
      )}
      {handoff && <MovingParcel transfer={handoff} />}
    </>
  );
}

function PackingAdmin({ frame, name }: { frame: Frame; name: string }) {
  const speed = useRef(0);
  const animation = useRef<AvatarAnimation>("Wave");
  const x = frame.x + Math.sin(frame.yaw) * frame.front - 1.4 * frame.side * Math.cos(frame.yaw);
  const z = frame.z + Math.cos(frame.yaw) * frame.front + 1.4 * frame.side * Math.sin(frame.yaw);
  const nearby = useGame((s) => Math.hypot(s.playerPos[0] - x, s.playerPos[2] - z) < 22);
  return nearby ? (
    <group position={[x, 0, z]} rotation-y={frame.yaw}>
      <LodAvatar avatarId="npc-delivery-admin" speed={speed} animation={animation} groundToWorld />
      <NpcLabel text={name + " · Minta izin antar"} />
      <group position={[0, 0, 0.55]}>
        <StyledBatch items={boxStack(1)} />
      </group>
    </group>
  ) : null;
}

export function DeliveryVehicles({ area = "city" }: { area?: "city" | "gang" }) {
  return (
    <>
      {area === "city" && <NearbyRecipient />}
      <DeliveryFleet area={area} />
    </>
  );
}

/** Paket antar sendiri di halaman warung dan kurir yang sedang mengantar di kota. */
function DeliveryFleet({ area }: { area: "city" | "gang" }) {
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

  const offer = delivery.orders.find((o) => o.status === "PREPARED" && o.courierId);
  const admin =
    offer && delivery.couriers.find((c) => c.id === offer.courierId && c.role === "admin");
  if (!piles.length && !activeCourierOrders.length && !admin) return null;
  return (
    <group>
      {admin && <PackingAdmin frame={frame} name={admin.name} />}
      {piles.map(({ order, x, z }) => (
        <group key={`pile-${order.id}`} position={[x, 0, z]} rotation-y={frame.yaw}>
          <StyledBatch items={boxStack(order.boxes, -0.27, 0)} />
          <Billboard position={[0, 1.6, 0]}>
            <Text fontSize={0.2} color="#fff9e9" outlineWidth={0.02} outlineColor="#4b2a12">
              {`${order.npcName} · ${order.boxes} dus`}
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
