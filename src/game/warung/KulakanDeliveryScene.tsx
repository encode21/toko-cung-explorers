/** @jsxImportSource @/game/jsx */
import { HeldCarton } from "@/game/avatar/HeldCarton";
import { ENGKEL_YELLOW } from "@/game/vehicles/engkel";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { Billboard, Text } from "@react-three/drei";
import { Quaternion, Vector3, Group, type Mesh } from "three";
import { CuboidCollider, RigidBody, useRapier, type RapierRigidBody } from "@react-three/rapier";
import { setSolid } from "@/game/physics/solid";
import { trafficVehicles } from "@/game/traffic/traffic-runtime";
import { deliveryPose } from "./delivery-motion";
import { useMobility } from "@/game/mobility/store";
import { VehicleModel } from "@/game/traffic/VehicleModel";
import { vehicleFor } from "@/game/vehicles/model";
import { connectionId } from "@/net/channel-store";
import { VEHICLE_DEFINITIONS } from "@/game/vehicles/definitions";
import { StyledBatch } from "@/game/assets/StyledBatch";
import type { AssetPart, Finish, Shape } from "@/game/assets/parts";
import { useMovingInteractable } from "@/game/interactions/dynamic";
import { NpcLabel } from "@/game/world/NpcLabel";
import { DELIVERY_TEAMS } from "@/game/npc/crew";
import { STORIES } from "@/game/npc/stories";
import type { AvatarAnimation } from "@/game/avatar/avatar-source";
import { crewPose, unloadingDoor } from "./crew-motion";
import { useDeliveryTrips } from "./use-delivery-trips";
import { LodAvatar } from "@/game/npc/LodAvatar";
import { useDelivery } from "@/game/delivery/store";
import { stowedCargo } from "@/game/delivery/cargo";
import { carryingCarton, PICKUP_SPOT, type PublicWarung } from "./model";
import { useWarung, loadDeliveryTrips } from "./store";
import { useGang } from "@/game/gang/store";
import { useChannels } from "@/net/channel-store";
import {
  TRUCK_SLOT_GAP,
  deliveryJourney,
  cityDeliveryRoute,
  deliveryRoute,
  type DeliveryTrip,
  type DeliveryLayout,
} from "./delivery-route";

const part = (
  p: [number, number, number],
  s: [number, number, number],
  color: string,
  shape: Shape = "box",
  finish: Finish = "paint",
): AssetPart => ({ p, s, color, shape, finish });

/** A small stack of cardboard boxes (dus) with tape, n boxes, max 6 drawn. */
export function boxStack(n: number, ox = 0, oz = 0): AssetPart[] {
  const out: AssetPart[] = [];
  for (let i = 0; i < Math.min(n, 6); i++) {
    const x = ox + (i % 2) * 0.55;
    const y = 0.2 + Math.floor(i / 2) * 0.4;
    out.push(
      part([x, y, oz], [0.5, 0.38, 0.42], "#c49a6c"),
      part([x, y + 0.195, oz], [0.5, 0.015, 0.1], "#e8d6a8", "box", "plastic"),
    );
  }
  return out;
}

/** Ground ring + label while this player still has dus to pick up. */
function PickupBeacon() {
  const ring = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    if (ring.current) ring.current.scale.setScalar(1 + Math.sin(clock.elapsedTime * 3) * 0.08);
  });
  return (
    <group name="KulakanPickupBeacon">
      <mesh ref={ring} rotation-x={-Math.PI / 2} position-y={0.08}>
        <ringGeometry args={[1.15, 1.35, 40]} />
        <meshBasicMaterial color="#ffce52" transparent opacity={0.9} depthWrite={false} />
      </mesh>
      <Billboard position={[0, 2.2, 0]}>
        <Text fontSize={0.28} color="#fff4cc" outlineWidth={0.02} outlineColor="#4b2a12">
          AMBIL DUS DI SINI
        </Text>
      </Billboard>
    </group>
  );
}

/** "Bawa sendiri" boxes waiting at Toko Cung's pickup area, one labelled stack per player. */
export function PickupPiles() {
  const pickups = useWarung((s) => s.pickups);
  const mine = useWarung((s) =>
    (s.data?.shipments ?? []).some((x) => x.mode === "ambil" && x.status === "PENDING"),
  );
  if (!pickups.length && !mine) return null;
  return (
    <group name="KulakanPickups" position={[PICKUP_SPOT[0], 0, PICKUP_SPOT[1]]}>
      {mine && <PickupBeacon />}
      {pickups.slice(0, 6).map((p, i) => {
        const ox = (i % 3) * 1.4 - 1.4;
        const oz = Math.floor(i / 3) * 1.3;
        return (
          <group key={p.warungId} position={[ox, 0, oz]}>
            <StyledBatch items={boxStack(p.boxes)} />
            <Billboard position={[0.27, 1.55, 0]}>
              <Text fontSize={0.2} color="#fff9e9" outlineWidth={0.02} outlineColor="#4b2a12">
                {`📦 ${p.owner ?? "Pemain"} · ${p.boxes} dus`}
              </Text>
            </Billboard>
          </group>
        );
      })}
    </group>
  );
}

/** Boxes in your arms while carrying a "bawa sendiri" kulakan; mounted in the player's visual group. */
export function CarriedBoxes() {
  const data = useWarung((s) => s.data);
  const transfer = useDelivery((s) => s.handoff);
  useDelivery((s) => s.inHand);
  useDelivery((s) => s.rideId);
  useDelivery((s) => s.activeSelfOrderId);
  // On a ride the parcel is stowed, not held over the steering wheel.
  const vehicles = useMobility((s) => s.vehicles);
  const riding = !!vehicleFor(vehicles ?? [], connectionId);
  return !riding && !transfer && carryingCarton(data, !!stowedCargo()) ? (
    <HeldCarton name="CarriedBoxes" />
  ) : null;
}

const backup = ["npc-courier", "npc-nakama-warehouse", "npc-shopper-2"];

function CrewMember({
  trip,
  member,
  clock,
  door,
}: {
  trip: DeliveryTrip;
  member: number;
  clock: RefObject<number>;
  door: { x: number; z: number };
}) {
  const id = trip.team == null ? undefined : DELIVERY_TEAMS[trip.team]?.[member];
  const name = id ? STORIES[id]!.name : member ? "Kru cadangan" : "Sopir cadangan";
  const avatar = id ?? backup[member]!;
  const root = useRef<Group>(null);
  const label = useRef<Group>(null);
  const animation = useRef<AvatarAnimation>("Idle");
  const pace = useRef(0);
  const anchor = useRef(new Group());
  const active = useRef(false);
  useMovingInteractable(
    anchor,
    {
      id: `working-${id ?? `${trip.id}-${member}`}`,
      label: name,
      persona: "",
      role: "kurir",
      avatarId: avatar,
    },
    active,
  );
  useFrame(() => {
    const body = root.current;
    const truck = body?.parent;
    active.current = false;
    if (!body || !truck?.parent?.visible) return;
    const pose = crewPose(trip, member, clock.current, truck.rotation.y, door);
    body.position.set(pose.x, pose.seated ? 0.59 : 0.06, pose.z);
    body.rotation.y = pose.yaw;
    body.scale.setScalar(pose.seated ? 0.85 : 1);
    animation.current = pose.seated
      ? "Sit"
      : pose.carrying
        ? "CarryBox"
        : pose.pace > 0
          ? "Walk"
          : "Idle";
    pace.current = pose.pace;
    if (label.current) label.current.visible = !pose.seated;
    active.current = !pose.seated;
    if (active.current) body.getWorldPosition(anchor.current.position);
  });
  return (
    <group ref={root} name={`Crew:${name}`}>
      <LodAvatar avatarId={avatar} animation={animation} speed={pace} />
      {member !== 0 && <HeldCarton animation={animation} />}
      <group ref={label}>
        <NpcLabel text={name} />
      </group>
    </group>
  );
}

const TRUCK_BOUNDS = VEHICLE_DEFINITIONS.truck.collision;

/** Arrival, carrying and departure use the same ETA outside and while serving inside. */
export function DeliveryTruck({
  card,
  depth,
  roadZ = depth / 2 + 3.4,
  journey,
  slot = 0,
}: {
  card: Pick<PublicWarung, "id" | "truckEta">;
  depth: number;
  roadZ?: number;
  /** City convoy slot (journeys carry their own): parks TRUCK_SLOT_GAP further back per slot. */
  slot?: number;
  journey?: { trip: DeliveryTrip; area: "city" | "gang" | "interior"; layout: DeliveryLayout };
}) {
  const root = useRef<Group>(null);
  const truck = useRef<Group>(null);
  const [unloading, setUnloading] = useState(false);
  const porter = useRef<Group>(null);
  const porterAnimation = useRef<AvatarAnimation>("Walk");
  const body = useRef<RapierRigidBody>(null);
  const lastEta = useRef(card.truckEta);
  if (card.truckEta) lastEta.current = card.truckEta;
  const transform = useMemo(
    () => ({ position: new Vector3(), rotation: new Quaternion(), direction: new Vector3() }),
    [],
  );
  const trafficId = journey ? `kulakan-trip:${journey.trip.id}` : `kulakan:${card.id}:${slot}`;
  const lot = journey?.trip.lot,
    house = journey?.trip.house,
    spacing = journey?.layout.house_spacing,
    tripSlot = journey?.trip.slot ?? 0;
  const route = useMemo(
    () =>
      lot != null
        ? cityDeliveryRoute(lot, tripSlot)
        : house === undefined
          ? null
          : deliveryRoute(house, spacing, undefined, tripSlot),
    [lot, house, spacing, tripSlot],
  );
  const trip = journey?.trip;
  const crew = trip?.unloadMs && journey && route ? trip : null;
  const door =
    crew && journey && route
      ? journey.area === "interior"
        ? {
            x: depth / 2 + 1.65 - roadZ,
            z: 2.7 + tripSlot * TRUCK_SLOT_GAP,
          }
        : unloadingDoor(crew, route, journey.layout)
      : null;
  const journeyTime = useRef(Date.now());
  const lastPose = useRef<{ x: number; z: number; yaw: number } | null>(null);
  const { world, rapier } = useRapier();
  const shape = useMemo(() => new rapier.Cuboid(...TRUCK_BOUNDS.half), [rapier]);
  useEffect(
    () => () => {
      trafficVehicles.delete(trafficId);
    },
    [trafficId],
  );
  useFrame((_, dt) => {
    if ((!lastEta.current && !journey) || !root.current || !truck.current) return;
    const now = Date.now();
    const nextTime = crew
      ? Math.min(now, journeyTime.current + Math.min(dt, 0.12) * 1300)
      : journeyTime.current + Math.min(dt, 0.05) * 1000;
    const eta = journey?.trip.etaAt ?? lastEta.current!;
    const p = deliveryPose(journey ? nextTime : Date.now(), eta, depth / 2, roadZ);
    let tx = p.truckX - slot * TRUCK_SLOT_GAP,
      tz = roadZ,
      yaw = Math.PI / 2;
    if (!journey && slot) {
      // The courier walks from this convoy truck to the same door.
      const startX = -3.6 - slot * TRUCK_SLOT_GAP,
        dx = 2.7 - startX,
        dz = depth / 2 - roadZ + 1.65,
        phase = Math.max(0, (Date.now() - eta) / 1000 + 20) % 10,
        f = phase < 5 ? phase / 5 : 2 - phase / 5;
      p.porter.x = startX + dx * f;
      p.porter.yaw = Math.atan2(dx, dz) + (p.carrying ? 0 : Math.PI);
    }
    let loading = false;
    if (journey && route) {
      const pose = deliveryJourney(nextTime, journey.trip, route);
      p.visible =
        pose.visible &&
        (journey.area === "interior" ? pose.area === "gang" : pose.area === journey.area);
      loading = pose.loading;
      p.unloading = pose.unloading;
      const side = journey.trip.house % 2 ? -1 : 1;
      const houseZ = route.door.z;
      if (journey.area === "interior" && crew) {
        const remaining = eta - nextTime;
        const before = Math.max(0, remaining - crew.unloadMs!);
        const after = Math.max(0, -remaining - 5000);
        p.visible = pose.visible && before < 8000 && after < 8000;
        tx = -tripSlot * TRUCK_SLOT_GAP + (after - before) / 200;
        tz = roadZ;
        yaw = Math.PI / 2;
      } else if (journey.area === "interior") {
        tx = side * (pose.z - houseZ);
        tz = roadZ - side * (pose.x - route.stop.x);
        yaw = pose.yaw + (side * Math.PI) / 2;
        const startX = -side * 3.6 + side * (route.stop.z - houseZ);
        p.porter.x =
          startX +
          (2.7 - startX) *
            (p.carrying
              ? Math.max(0, (nextTime - eta + 20000) % 10000) / 5000
              : 2 - Math.max(0, (nextTime - eta + 20000) % 10000) / 5000);
        p.porter.yaw =
          Math.atan2(2.7 - startX, depth / 2 - roadZ + 1.65) + (p.carrying ? 0 : Math.PI);
      } else {
        const ox = pose.area === "gang" ? journey.layout.origin[0]! : 0;
        const oz = pose.area === "gang" ? journey.layout.origin[2]! : 0;
        tx = ox + pose.x;
        tz = oz + pose.z;
        yaw = pose.yaw;
        const phase = Math.max(0, (nextTime - eta + 20000) / 1000) % 10;
        const t = phase < 5 ? phase / 5 : 2 - phase / 5;
        const startX = route.stop.x + side * 1.7,
          endX = side * (journey.layout.house_offset - 8);
        p.porter.x = journey.layout.origin[0]! + startX + (endX - startX) * t;
        const startZ = route.stop.z - 3.6,
          endZ = houseZ + 2.7;
        p.porter.z = journey.layout.origin[2]! + startZ + (endZ - startZ) * t;
        p.porter.yaw = Math.atan2(endX - startX, endZ - startZ) + (p.carrying ? 0 : Math.PI);
      }
    }
    root.current.visible = p.visible;
    if (body.current?.isValid()) setSolid(body.current, p.visible);
    if (!p.visible) {
      journeyTime.current = crew ? now : nextTime;
      trafficVehicles.delete(trafficId);
      return;
    }
    truck.current.position.set(tx, 0, tz);
    truck.current.rotation.y = yaw;
    truck.current.updateWorldMatrix(true, false);
    truck.current.getWorldPosition(transform.position);
    truck.current.getWorldQuaternion(transform.rotation);
    transform.direction.set(0, 0, 1).applyQuaternion(transform.rotation);
    if (
      journey &&
      body.current?.isValid() &&
      world.intersectionWithShape(
        {
          x: transform.position.x,
          y: transform.position.y + TRUCK_BOUNDS.centerY,
          z: transform.position.z,
        },
        transform.rotation,
        shape,
        rapier.QueryFilterFlags.EXCLUDE_SENSORS |
          (crew ? rapier.QueryFilterFlags.EXCLUDE_FIXED : 0),
        undefined,
        undefined,
        body.current,
      )
    ) {
      // Keep the previous transform while a vehicle/person blocks the route; never catch up by jumping.
      const old = lastPose.current;
      if (old) {
        truck.current.position.set(old.x, 0, old.z);
        truck.current.rotation.y = old.yaw;
        const traffic = trafficVehicles.get(trafficId);
        if (traffic) traffic.speed = 0;
      } else {
        root.current.visible = false;
        setSolid(body.current, false);
      }
      return;
    }
    journeyTime.current = nextTime;
    lastPose.current = { x: tx, z: tz, yaw };
    if (
      body.current?.isValid() &&
      Math.hypot(
        body.current.translation().x - transform.position.x,
        body.current.translation().z - transform.position.z,
      ) > 20
    )
      body.current.setTranslation(
        {
          x: transform.position.x,
          y: transform.position.y + TRUCK_BOUNDS.centerY,
          z: transform.position.z,
        },
        true,
      );
    body.current?.setNextKinematicTranslation({
      x: transform.position.x,
      y: transform.position.y + TRUCK_BOUNDS.centerY,
      z: transform.position.z,
    });
    body.current?.setNextKinematicRotation(transform.rotation);
    trafficVehicles.set(trafficId, {
      x: transform.position.x,
      z: transform.position.z,
      dx: transform.direction.x,
      dz: transform.direction.z,
      speed: p.unloading || loading ? 0 : 3,
      kind: "truck",
      halfLength: TRUCK_BOUNDS.half[2],
      halfWidth: TRUCK_BOUNDS.half[0],
    });
    if ((loading || p.unloading) !== unloading) setUnloading(loading || p.unloading);
    if (porter.current) {
      porter.current.visible = p.unloading;
      porter.current.position.set(p.porter.x, 0.16, p.porter.z);
      porter.current.rotation.y = p.porter.yaw;
    }
    porterAnimation.current = p.carrying ? "CarryBox" : "Walk";
  });
  if (!lastEta.current && !journey) return null;
  return (
    <group
      ref={root}
      name={journey ? `DeliveryTrip:${journey.trip.id}` : `DeliveryTruck:${card.id}`}
      visible={false}
    >
      <group ref={truck} position={[0, 0, roadZ]} rotation-y={Math.PI / 2} name="DeliveryVehicle">
        <VehicleModel kind="truck" color={ENGKEL_YELLOW} cargoOpen={unloading} />
        {crew &&
          door &&
          [0, 1, 2].map((member) => (
            <CrewMember key={member} member={member} trip={crew} clock={journeyTime} door={door} />
          ))}
      </group>
      <RigidBody
        ref={body}
        type="kinematicPosition"
        colliders={false}
        position={[0, TRUCK_BOUNDS.centerY, roadZ]}
      >
        <CuboidCollider args={TRUCK_BOUNDS.half} />
      </RigidBody>
      {!crew && (
        <group ref={porter} visible={false} name="DeliveryPorter">
          <LodAvatar avatarId="npc-courier" animation={porterAnimation} speed={1.2} groundToWorld />
          <HeldCarton animation={porterAnimation} />
        </group>
      )}
    </group>
  );
}

/** Trips live above house streaming, so walking away never removes a truck still on the road. */
export function DeliveryFleet({ area }: { area: "city" | "gang" }) {
  const channel = useChannels((s) => s.lease?.channel);
  const trips = useDeliveryTrips();
  const gang = useGang((s) => s.data);
  const inside = useGang((s) => s.inside);
  useEffect(() => {
    void loadDeliveryTrips();
    const timer = setInterval(() => {
      if (!document.hidden) void loadDeliveryTrips();
    }, 5000);
    return () => clearInterval(timer);
  }, [channel]);
  const layout = gang?.layout ?? { origin: [6000, 0, 3000], house_spacing: 24, house_offset: 18 };
  return (
    <group name="DeliveryFleet">
      {trips
        .filter((t) => area === "city" || t.gang === inside)
        .map((trip) => (
          <DeliveryTruck
            key={trip.id}
            card={{ id: trip.warungId, truckEta: trip.etaAt }}
            depth={15.4}
            journey={{ trip, area, layout }}
          />
        ))}
    </group>
  );
}
