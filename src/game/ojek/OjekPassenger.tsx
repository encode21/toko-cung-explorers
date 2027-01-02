/** @jsxImportSource @/game/jsx */
import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { LodAvatar } from "@/game/npc/LodAvatar";
import type { AvatarAnimation } from "@/game/avatar/avatar-source";
import { vehicleSeatAnchor } from "@/game/vehicles/definitions";
import { mobilityNow } from "@/game/mobility/store";
import { FALL_MS } from "@/game/vehicles/fall-motion";
import type { RiderAction } from "@/game/avatar/body-pose";
import { bikeFall, fallAnimation, fallenRider, thrownRider } from "@/game/vehicles/bike-fall";
import {
  bikeModel,
  npcSeats,
  rideAnimation,
  rideSeatPose,
  type RideSeat,
  type RidePose,
  type RideVehicle,
} from "@/game/vehicles/model";
import { ownVehicle, renderedVehicles, vehicleAccess } from "@/game/vehicles/runtime";
import { useMobility } from "@/game/mobility/store";
import { useNpcImpact } from "@/game/traffic/useNpcImpact";
import { ImpactVfx } from "@/game/traffic/ImpactReaction";
import { NPC_KNOCK_SECONDS } from "@/game/traffic/npc-impact";
import { PersonCollider } from "@/game/physics/PersonCollider";
import { OjekPassengerBubble } from "./OjekPassengerBubble";
import { NPC_SEAT_MS, ojekTick, passengerPoll, useOjek, type OjekOrder } from "./store";

const PASSENGER_AVATARS = [
  "npc-pedestrian-1",
  "npc-shopper-1",
  "npc-pedestrian-2",
  "npc-shopper-2",
];

const NPC_ID = "ojek-npc";

/** The kerb-side point a player would use for seat 1 (the door, or beside the bike). */
function accessPoint(v: RideVehicle, p: RidePose): [number, number, number] {
  const door = vehicleAccess.get(v.id)?.(1);
  if (door) return door;
  // Same fallback as WorldVehicles::transition for the passenger side.
  return [p.x - 1.65 * Math.cos(p.yaw), (p.y ?? 0) + 0.93, p.z + 1.65 * Math.sin(p.yaw)];
}

/** Pose and animation of an NPC entering or leaving seat 1, using the player boarding beats. */
function npcSeatFrame(v: RideVehicle, p: RidePose, occupant: RideSeat, now: number) {
  const sv = { ...v, occupants: [...v.occupants.filter((s) => s.seat !== 1), occupant] };
  return { anchor: rideSeatPose(sv, p, NPC_ID, now), anim: rideAnimation(sv, NPC_ID, now) };
}

const seatTransition = (
  phase: "entering" | "exiting",
  startedAt: number,
  at: [number, number, number],
): RideSeat => ({
  connectionId: NPC_ID,
  seat: 1,
  status: "active",
  transition: { phase, startedAt, durationMs: NPC_SEAT_MS, from: at, to: at },
});

/** The NPC passenger: waits at pickup, walks to the stopped bike, then rides on the back seat. */
function Passenger({ order }: { order: OjekOrder }) {
  const ref = useRef<Group>(null);
  const body = useRef<Group>(null);
  const picked = useOjek((s) => s.picked);
  // Walking into the seat (a car cabin) must not collide with or be knocked by the waiting vehicle.
  const boarding = useOjek((s) => s.boardingUntil !== null);
  const npcId = `ojek-passenger-${order.id}`;
  const { hit, knocked } = useNpcImpact(npcId, ref, body, picked !== order.id && !boarding, () => {
    useOjek.setState({
      boardingUntil: null,
      passengerDownUntil: Date.now() + NPC_KNOCK_SECONDS * 1000,
    });
  });
  const speech = useRef<Group>(null);
  const entering = useRef<{ vehicleId: string; seat: RideSeat } | null>(null);
  useEffect(
    () => () => {
      const e = entering.current;
      if (e && npcSeats.get(e.vehicleId) === e.seat) npcSeats.delete(e.vehicleId);
    },
    [],
  );
  const tumble = useRef<RiderAction | undefined>(undefined);
  const landed = useRef<[number, number, number] | null>(null);
  const anim = useRef<AvatarAnimation | undefined>("Idle");
  const speed = useRef(0);
  const avatarId = PASSENGER_AVATARS[order.id % PASSENGER_AVATARS.length]!;

  useFrame(() => {
    const g = ref.current;
    if (!g) return;
    if (!hit.current.recovered) {
      anim.current = "Idle";
      speed.current = 0;
      return;
    }
    const { picked, boardingUntil } = useOjek.getState();
    const v = ownVehicle();
    const pose = v ? (renderedVehicles.get(v.id) ?? v.pose) : null;
    const seat = v && pose ? vehicleSeatAnchor(v.model, pose, 1) : null;
    const aboard = picked === order.id;
    g.visible = !aboard || !!seat || !!landed.current;
    if (speech.current) speech.current.visible = true;
    if (entering.current && (aboard || !boardingUntil)) {
      if (npcSeats.get(entering.current.vehicleId) === entering.current.seat)
        npcSeats.delete(entering.current.vehicleId);
      entering.current = null;
    }
    if (aboard && seat && v && pose) {
      const now = mobilityNow();
      const fall = bikeFall(v, now);
      if (fall?.exits[1]) {
        if (!landed.current) useOjek.setState({ passengerDownUntil: Date.now() + FALL_MS });
        if (speech.current) speech.current.visible = false;
        const rider = thrownRider(fall, 1, seat, now, pose);
        landed.current = fall.exits[1];
        g.position.set(rider.x, rider.y - 0.83, rider.z);
        g.rotation.set(rider.rx, rider.ry, rider.rz, "YXZ");
        anim.current = fallAnimation(fall, now);
        tumble.current = fallenRider(fall, 1, pose.yaw, now, pose);
        speed.current = 0;
        return;
      }
      landed.current = null;
      tumble.current = undefined;
      // The anchor is the physics root; the avatar root sits .83 below it (as for players).
      g.position.set(seat.x, seat.y - 0.83, seat.z);
      g.rotation.set(0, seat.ry, seat.rz);
      anim.current = bikeModel(v.model) ? "RideBike" : "RidePassenger";
      speed.current = 0;
    } else if (aboard && landed.current) {
      tumble.current = undefined;
      // Keep the NPC waiting here until the driver gets back on a bike.
      const [x, y, z] = landed.current;
      g.position.set(x, y - 0.83, z);
      g.rotation.set(0, g.rotation.y, 0);
      anim.current = "Idle";
    } else if (boardingUntil && seat && v && pose) {
      // Walk from the kerb to the door (or the bike's side), then get in like a player does.
      const left = boardingUntil - Date.now();
      const to = accessPoint(v, pose);
      if (left > NPC_SEAT_MS) {
        const { boardingMs } = useOjek.getState();
        const u = Math.min(
          1,
          Math.max(0, 1 - (left - NPC_SEAT_MS) / Math.max(1, boardingMs - NPC_SEAT_MS)),
        );
        const { x, z } = order.pickup;
        g.position.set(x + (to[0] - x) * u, 0.06, z + (to[2] - z) * u);
        g.rotation.set(0, Math.atan2(to[0] - x, to[2] - z), 0);
        anim.current = "Walk";
        speed.current = 1.4;
      } else {
        if (!entering.current) {
          const seat = seatTransition("entering", mobilityNow() - (NPC_SEAT_MS - left), to);
          entering.current = { vehicleId: v.id, seat };
          npcSeats.set(v.id, seat);
        }
        const frame = npcSeatFrame(v, pose, entering.current.seat, mobilityNow());
        g.position.set(frame.anchor.x, frame.anchor.y - 0.83, frame.anchor.z);
        g.rotation.set(0, frame.anchor.ry, frame.anchor.rz ?? 0);
        anim.current = frame.anim;
        speed.current = 0;
      }
    } else {
      g.position.set(order.pickup.x, 0.06, order.pickup.z);
      g.rotation.set(0, 0, 0);
      anim.current = "Idle";
      speed.current = 0;
    }
  });

  return (
    <>
      <group ref={ref} name="OjekPassenger">
        <group ref={body}>
          <LodAvatar
            avatarId={avatarId}
            animation={anim}
            speed={speed}
            groundToWorld={false}
            bodyAction={() => tumble.current}
          />
        </group>
        {knocked && <ImpactVfx hit={hit} />}
        <group ref={speech}>
          <OjekPassengerBubble order={order} aboard={picked === order.id} />
        </group>
      </group>
      <PersonCollider
        target={ref}
        npcId={npcId}
        disabled={knocked || boarding || picked === order.id}
      />
    </>
  );
}

/** The paid passenger gets out like a player (door, step), walks to the kerb stop and leaves. */
function Alighting() {
  const a = useOjek((s) => s.alighting);
  const ref = useRef<Group>(null);
  const anim = useRef<AvatarAnimation | undefined>("Idle");
  const speed = useRef(0);
  const exit = useRef<{ seat: RideSeat; to: [number, number, number] } | null>(null);

  useEffect(() => {
    exit.current = null;
    return () => {
      if (a && exit.current && npcSeats.get(a.vehicleId) === exit.current.seat)
        npcSeats.delete(a.vehicleId);
    };
  }, [a]);

  useFrame(() => {
    const g = ref.current;
    if (!g || !a) return;
    const t = Date.now() - a.at;
    const v = (useMobility.getState().vehicles ?? []).find(
      (x: RideVehicle) => x.id === a.vehicleId,
    );
    const pose = v ? (renderedVehicles.get(v.id) ?? v.pose) : null;
    if (!exit.current && v && pose) {
      const to = accessPoint(v, pose);
      exit.current = { seat: seatTransition("exiting", mobilityNow() - t, to), to };
      npcSeats.set(v.id, exit.current.seat);
    }
    if (t < NPC_SEAT_MS && v && pose && exit.current) {
      const frame = npcSeatFrame(v, pose, exit.current.seat, mobilityNow());
      g.position.set(frame.anchor.x, frame.anchor.y - 0.83, frame.anchor.z);
      g.rotation.set(0, frame.anchor.ry, frame.anchor.rz ?? 0);
      anim.current = frame.anim;
      speed.current = 0;
      return;
    }
    if (exit.current && npcSeats.get(a.vehicleId) === exit.current.seat)
      npcSeats.delete(a.vehicleId);
    // Out of the vehicle: walk to the kerb stop and a step past it, then leave.
    const [x, , z] = exit.current?.to ?? [a.toX, 0, a.toZ];
    const dx = a.toX - x,
      dz = a.toZ - z;
    const len = Math.hypot(dx, dz) || 1;
    const walk = ((t - NPC_SEAT_MS) / 1000) * 1.4;
    if (walk >= Math.min(len + 2, 12)) {
      useOjek.setState((s) => (s.alighting === a ? { alighting: null } : {}));
      return;
    }
    g.position.set(x + (dx / len) * walk, 0.06, z + (dz / len) * walk);
    g.rotation.set(0, Math.atan2(dx, dz), 0);
    anim.current = "Walk";
    speed.current = 1.4;
  });

  if (!a) return null;
  return (
    <group ref={ref} name="OjekAlighting">
      <LodAvatar
        avatarId={PASSENGER_AVATARS[a.orderId % PASSENGER_AVATARS.length]!}
        animation={anim}
        speed={speed}
        groundToWorld={false}
      />
    </group>
  );
}

/** Another driver's NPC passenger: sits on seat 1 of that vehicle while the server says it is aboard. */
function RemoteRider({ vehicleId, orderId }: { vehicleId: string; orderId: number }) {
  const ref = useRef<Group>(null);
  const anim = useRef<AvatarAnimation | undefined>("RideBike");
  const speed = useRef(0);
  const avatarId = PASSENGER_AVATARS[orderId % PASSENGER_AVATARS.length]!;

  useFrame(() => {
    const g = ref.current;
    const v = (useMobility.getState().vehicles ?? []).find((x: RideVehicle) => x.id === vehicleId);
    if (!g) return;
    const pose = v ? (renderedVehicles.get(v.id) ?? v.pose) : null;
    const seat = v && pose ? vehicleSeatAnchor(v.model, pose, 1) : null;
    g.visible = !!seat && !(v && bikeFall(v, mobilityNow()));
    if (!seat || !v) return;
    g.position.set(seat.x, seat.y - 0.83, seat.z);
    g.rotation.set(0, seat.ry, seat.rz);
    anim.current = bikeModel(v.model) ? "RideBike" : "RidePassenger";
  });

  return (
    <group ref={ref} name="OjekRemotePassenger">
      <LodAvatar avatarId={avatarId} animation={anim} speed={speed} groundToWorld={false} />
    </group>
  );
}

/** NPC passenger plus the ojek arrival/poll loops (driver ticks 2×/s, passenger polls every 4 s). */
export function OjekPassenger() {
  const order = useOjek((s) => s.data?.ojek.order);
  const working = useOjek(
    (s) => s.onBid || !!(s.data?.ojek.offer || s.data?.ojek.order || s.data?.ojek.job),
  );
  const riding = useOjek((s) => !!s.data?.ojek.ride);

  useEffect(() => {
    if (!working) return;
    const t = setInterval(ojekTick, 500);
    return () => clearInterval(t);
  }, [working]);
  useEffect(() => {
    if (!riding) return;
    const t = setInterval(passengerPoll, 4000);
    return () => clearInterval(t);
  }, [riding]);

  // "vehicleId:orderId" pairs, as a string so mobility polls only re-render when riders change.
  const remote = useMobility((s) =>
    (s.vehicles ?? [])
      .filter((v: RideVehicle) => v.npcRider && v.npcRider.orderId !== order?.id)
      .map((v: RideVehicle) => `${v.id}:${v.npcRider!.orderId}`)
      .join(","),
  );

  return (
    <>
      {order && <Passenger key={order.id} order={order} />}
      <Alighting />
      {remote &&
        remote.split(",").map((pair) => {
          const [vehicleId, orderId] = pair.split(":");
          return <RemoteRider key={pair} vehicleId={vehicleId!} orderId={Number(orderId)} />;
        })}
    </>
  );
}
