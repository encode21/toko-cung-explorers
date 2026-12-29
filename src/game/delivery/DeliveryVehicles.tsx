/** @jsxImportSource @/game/jsx */
import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import type { Group } from "three";
import { engkelStock } from "../vehicles/engkel";
import { VehicleModel } from "@/game/traffic/VehicleModel";
import { StyledBatch } from "@/game/assets/StyledBatch";
import { useWarung } from "@/game/warung/store";
import { warungOpenNow } from "@/game/warung/model";
import { useSceneTime } from "@/game/time/scene-time";
import { WARUNG_LOTS } from "@/game/warung/lots";
import { useGang } from "@/game/gang/store";
import { GANG_SIDEWALK_EDGE, housePose } from "@/game/gang/model";
import { performContextAction } from "@/game/interactions/context-action";
import { Billboard, Text } from "@react-three/drei";
import { boxStack } from "@/game/warung/KulakanDeliveryScene";
import { LodAvatar } from "@/game/npc/LodAvatar";
import type { AvatarAnimation } from "@/game/avatar/avatar-source";
import { HeldCarton } from "@/game/avatar/HeldCarton";
import { NpcLabel } from "@/game/world/NpcLabel";
import { useGame } from "@/state/game-store";
import { recipientReturn } from "./dropoff";
import { trackedSelfOrder, useDelivery, type DeliveryPile, type ParcelTransfer } from "./store";
import {
  adminDelivery,
  adminTrip,
  type DeliveryOrder,
  type DeliveryVehicle,
  type DeliveryCourier,
} from "./model";
import {
  cityDock,
  courierKind,
  courierTrip,
  adminSpot,
  courierTrips,
  type DeliveryDock,
} from "./courier";

function CourierTransitVehicle({
  dock,
  order,
  vehicle,
  courier,
  boxes,
  startedAt,
}: {
  dock: DeliveryDock;
  order: DeliveryOrder;
  vehicle: DeliveryVehicle;
  courier: DeliveryCourier;
  boxes: number;
  startedAt: number | undefined;
}) {
  const root = useRef<Group>(null);
  const actor = useRef<Group>(null);
  const parcel = useRef<Group>(null);
  const cargo = useRef<Group>(null);
  const label = useRef<Group>(null);
  const speed = useRef(0);
  const animation = useRef<AvatarAnimation>("Idle");
  const grip = useRef<AvatarAnimation>("Idle");
  const kind = courierKind(vehicle);
  const [x, , z] = order.pos;
  const trip = useMemo(() => courierTrip(dock, kind, { x, z }), [dock, kind, x, z]);
  const eta = Date.parse(order.etaAt!);
  // A restored trip is already on the road. Keep the old transit window without replaying loading.
  const start = startedAt ?? eta - 35000 - trip.depart * 1000;
  const [loading, setLoading] = useState(
    () => !!startedAt && Date.now() < start + trip.depart * 1000,
  );
  const color =
    kind === "motorcycle"
      ? "#315c46"
      : kind === "truck"
        ? engkelStock(vehicle.variant)
        : kind === "pickup"
          ? "#f4f1ea"
          : "#e6a817";
  const bedY = kind === "truck" ? 0.97 : kind === "motorcycle" ? 0.94 : 0.69;
  const bedZ = { motorcycle: -0.58, viar: -0.9, pickup: -1.55, truck: -2.35 }[kind];
  const cartons = useMemo(() => {
    if (kind !== "motorcycle") return boxStack(boxes, boxes > 1 ? -0.275 : 0);
    const stack = boxStack(1);
    if (boxes > 1)
      stack.push(
        ...boxStack(1).map((p) => ({ ...p, p: [0, p.p[1] + 0.4, 0] as [number, number, number] })),
      );
    return stack;
  }, [kind, boxes]);
  useFrame(() => {
    if (!root.current || !actor.current || !parcel.current || !cargo.current || !label.current)
      return;
    const now = Date.now();
    root.current.visible = now < eta && (!!startedAt || eta - now <= 35000);
    if (!root.current.visible) return;
    const elapsed = (now - start) / 1000;
    const p = trip.pose(elapsed, (eta - start) / 1000);
    root.current.position.set(p.vehicle.x, 0, p.vehicle.z);
    root.current.rotation.y = p.vehicle.yaw;
    actor.current.position.set(p.x, p.y, p.z);
    actor.current.rotation.y = p.yaw;
    actor.current.rotation.x = 0.32 * Math.sin(p.lift * Math.PI);
    speed.current = p.speed;
    animation.current = p.animation;
    label.current.visible = !p.boarding;
    if (loading === p.boarding) setLoading(!p.boarding);
    cargo.current.visible = p.loaded;
    const held = p.lift === 1 && p.transfer === 0;
    grip.current = held ? "CarryBox" : "Idle";
    parcel.current.visible = !held && !p.loaded;
    if (parcel.current.visible) {
      const t = p.transfer;
      parcel.current.position.set(
        (p.x + Math.sin(p.yaw) * (0.55 - 0.19 * p.lift)) * (1 - t),
        0.07 + 0.69 * p.lift + (bedY - 0.76) * t + 0.35 * Math.sin(Math.PI * t),
        (-trip.back + 0.36 * Math.cos(p.yaw)) * (1 - t) + bedZ * t,
      );
      parcel.current.rotation.y = p.yaw;
    }
  });
  return (
    <group ref={root} name={`CourierTrip:${vehicle.id}`} visible={false}>
      <VehicleModel kind={kind} color={color} emptyBed cargoOpen={loading && kind === "truck"} />
      <group ref={actor}>
        <LodAvatar
          avatarId={courier.role === "admin" ? "npc-delivery-admin" : "npc-courier"}
          speed={speed}
          animation={animation}
          groundToWorld
        />
        <HeldCarton animation={grip} />
        <group ref={label}>
          <NpcLabel text={`${courier.name} · ${boxes} dus`} />
        </group>
      </group>
      <group ref={parcel}>
        <StyledBatch items={boxStack(1)} />
      </group>
      <group ref={cargo} position={[0, bedY, bedZ]} scale={kind === "motorcycle" ? 0.8 : 1}>
        <StyledBatch items={cartons} />
      </group>
    </group>
  );
}

/** Lokasi warung pemain: kavling kota (lots/lotMarket seperti "Warungku" di peta) atau rumah di kampung. */
function useDeliveryFrame(area: "city" | "gang"): DeliveryDock | null {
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
      return lot ? cityDock(lot) : null;
    }
    const house = gang?.houses.find(
      (h) => h.mine && h.warung?.id === warungId && h.warung.lot === null,
    );
    if (!gang || !house) return null;
    const p = housePose(house.number, gang.layout);
    // Posisi paket dihitung dari tepi trotoar di depan rumah.
    const [ox, , oz] = gang.layout.origin;
    const side = p.x < 0 ? -1 : 1;
    const curb = GANG_SIDEWALK_EDGE + 1.6;
    return {
      x: ox + side * curb,
      z: oz + p.z,
      yaw: p.yaw,
      road: curb + side * 1.6,
      side,
      gangExit: { x: ox - 1.6, z: oz - 160 },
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

/** Touch look dispatches worldTap, while a desktop click comes through the canvas. */
function parcelAction(id: string) {
  const worldTap = () => void performContextAction(id);
  return {
    userData: { worldTap },
    onClick: (event: ThreeEvent<MouseEvent>) => {
      if (event.delta >= 5) return;
      event.stopPropagation();
      worldTap();
    },
  };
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
    <group
      position={order.pos}
      ref={root}
      {...(!leaving && !received && parcelAction(`delivery-handover:${order.id}`))}
    >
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

function PackingAdmin({
  frame,
  name,
  orderId,
  ready,
}: {
  frame: DeliveryDock;
  name: string;
  /** Unset while no parcel waits for the owner. */
  orderId: number | undefined;
  /** A courier and a vehicle are free, so the owner can approve. */
  ready: boolean;
}) {
  const speed = useRef(0);
  const { x, z } = adminSpot(frame);
  const nearby = useGame((s) => Math.hypot(s.playerPos[0] - x, s.playerPos[2] - z) < 22);
  return nearby ? (
    <group
      position={[x, 0, z]}
      rotation-y={frame.yaw}
      {...(orderId && parcelAction(`delivery-admin:${orderId}`))}
    >
      <LodAvatar
        avatarId="npc-delivery-admin"
        speed={speed}
        animation={ready ? "Wave" : "Idle"}
        groundToWorld
      />
      <NpcLabel
        text={`${name} · ${ready ? "Minta izin antar" : orderId ? "Paket menunggu" : "Admin paket"}`}
      />
      <mesh position-y={2.08}>
        <boxGeometry args={[1.12, 0.36, 0.18]} />
        <meshBasicMaterial visible={false} />
      </mesh>
      {orderId && (
        <group position={[0, 0, 0.55]}>
          <StyledBatch items={boxStack(1)} />
        </group>
      )}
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

/** Paket antar sendiri dan keberangkatan kurir dari warung kota atau kampung. */
function DeliveryFleet({ area }: { area: "city" | "gang" }) {
  const delivery = useWarung((s) => s.data?.delivery);
  const frame = useDeliveryFrame(area);
  const departures = useDelivery((s) => s.departures);
  const hour = useSceneTime((s) => Math.floor(s.hour));
  const open = useWarung((s) => !!s.data?.warung && warungOpenNow(s.data.warung, hour));
  const piles = useMemo(() => {
    if (!frame || !delivery?.unlocked) return [];
    const cos = Math.cos(frame.yaw);
    const sin = Math.sin(frame.yaw);
    return delivery.orders
      .filter((o) => o.assignedSelf && o.status === "DISPATCHED")
      .map((o, i) => {
        const lx = -frame.side * (3.5 + i * 1.3);
        const front = 0.4;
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
    const dock = frame ?? undefined;
    const setDock = (next: typeof dock) =>
      useDelivery.setState((s) => ({ docks: { ...s.docks, [area]: next } }));
    setDock(dock);
    return () => setDock(undefined);
  }, [area, frame]);

  if (!frame || !delivery?.unlocked) return null;
  const { admin, offer } = adminDelivery(delivery);
  const request = adminTrip(delivery);
  const trips = courierTrips(delivery);
  return (
    <group>
      {admin && admin.status !== "SICK" && (open || offer) && (
        <PackingAdmin
          frame={frame}
          name={admin.name}
          orderId={offer?.id}
          ready={!!request && !request.waiting}
        />
      )}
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
      {trips.map((trip) => (
        <CourierTransitVehicle
          key={trip.order.id}
          dock={frame}
          {...trip}
          startedAt={departures[trip.order.id]}
        />
      ))}
    </group>
  );
}
