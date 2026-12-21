/** @jsxImportSource @/game/jsx */
import { useEffect, useMemo, useRef, type ComponentRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { Shadow } from "@react-three/drei";
import { type Group, MeshStandardMaterial, Object3D, Quaternion, Vector3 } from "three";
import { DEFAULT_AVATAR } from "@/identity/avatar";
import { useProfile } from "@/identity/profile-store";
import type { AnimateCar } from "../assets/cars/GlbCar";
import { useWheelSetupState } from "../assets/cars/use-wheel-setup";
import { wheelSizeAt } from "../assets/cars/wheel-sizing";
import { playCue, playVehicleDoor } from "../audio/sound-palette";
import type { AvatarAnimation } from "../avatar/avatar-source";
import { BaseAvatarV2 } from "../avatar/BaseAvatarV2";
import { ExplorerAvatar } from "../avatar/ExplorerAvatar";
import { EXPLORER_SCALE } from "../avatar/explorer-rig";
import { createRidePose } from "../avatar/ride-pose";
import { OptionalAsset } from "../engine/OptionalAsset";
import { VEHICLE_DEFINITIONS } from "../vehicles/definitions";
import {
  boardingPose,
  doorAngle,
  rideAnimation,
  rideSeatPose,
  slideDoor,
  type RideVehicle,
} from "../vehicles/model";
import { isMotorcycle } from "../vehicles/motorcycles";
import { ROW_Z, BOARD_MS, type CastPose, type Parked } from "./garage-floor";
import { GarageVehicleAsset } from "./GarageArrival";
import { DisplayVehicle } from "./DisplayVehicle";
import { attachRiderGear } from "./rider-gear";
import { useGarasi, type GarasiSnapshot } from "./store";

// Sample the same driver transition used on the road without registering a second world vehicle.
function previewRide(car: Parked): RideVehicle {
  const door = VEHICLE_DEFINITIONS[car.model].seats[0]!.door;
  const { tuning } = car;
  const x = car.x + door[0],
    z = ROW_Z + door[2];
  return {
    id: "garage:" + car.id,
    model: car.model === "van" ? "luxury-van" : car.model,
    color: car.color,
    revision: 0,
    ...(tuning && { tuning }),
    pose: { x: car.x, y: 0, z: ROW_Z, speed: 0, yaw: 0 },
    occupants: [
      {
        seat: 0,
        status: "active",
        connectionId: "driver",
        transition: {
          phase: "entering",
          startedAt: 0,
          durationMs: BOARD_MS,
          from: [x, 0.83, z],
          to: [x, door[1], z],
        },
      },
    ],
  };
}

function BayVehicle({
  car,
  ride,
  index,
  pose,
}: {
  car: Parked;
  ride: RideVehicle;
  index: number;
  pose: RefObject<CastPose>;
}) {
  const root = useRef<Group>(null);
  const def = VEHICLE_DEFINITIONS[car.model];
  const { setup, status } = useWheelSetupState(car.model, ride.tuning);
  const lamps = useMemo(
    () => ({
      front: new MeshStandardMaterial({
        color: "#dce6f1",
        emissive: "#fff5d1",
        emissiveIntensity: 0,
      }),
      rear: new MeshStandardMaterial({
        color: "#a61c16",
        emissive: "#ff2a12",
        emissiveIntensity: 0,
      }),
    }),
    [],
  );
  useEffect(
    () => () => {
      lamps.front.dispose();
      lamps.rear.dispose();
    },
    [lamps],
  );
  useFrame(() => {
    const p = pose.current,
      active = p.index === index;
    const on = active && p.board > 0.94;
    lamps.front.emissiveIntensity = on ? 4 : 0;
    lamps.rear.emissiveIntensity = on ? 2 : 0;
    root.current!.position.set(active ? p.carX : car.x, 0, active ? p.carZ : ROW_Z);
    root.current!.rotation.y = active ? p.carYaw : 0;
  }, -1);
  const animate = useMemo<AnimateCar>(() => {
    const pivot = new Vector3(),
      axis = new Vector3(),
      q = new Quaternion();
    function rotate(obj: Object3D, angle: number) {
      q.setFromAxisAngle(axis, angle);
      obj.position.sub(pivot).applyQuaternion(q).add(pivot);
      obj.quaternion.premultiply(q);
    }
    const seat = def.seats[0]!;
    return (part, obj) => {
      if (part.wheel === undefined && part.door !== (seat.doorSeat ?? 0)) return false;
      obj.position.set(...part.p);
      obj.rotation.set(part.rx ?? 0, part.ry ?? 0, part.rz ?? 0);
      obj.scale.set(...part.s);
      const p = pose.current;
      if (p.index !== index) return true;
      if (part.wheel !== undefined) {
        pivot.set(...def.wheels[part.wheel]!);
        const size = wheelSizeAt(setup?.wheelSizes, pivot.z).wheelSize;
        axis.set(1, 0, 0);
        rotate(obj, p.distance / (pivot.y * (1 + size / 100)));
        if (pivot.z > 0) {
          axis.set(0, 1, 0);
          rotate(obj, p.steering * 0.4);
        }
      } else if (seat.slide)
        slideDoor(obj.position, seat.slide, ride.occupants[0], p.board * BOARD_MS);
      else if (seat.hinge) {
        pivot.set(...seat.hinge);
        if (seat.hingeAxis) axis.set(...seat.hingeAxis).normalize();
        else axis.set(0, 1, 0);
        rotate(obj, -Math.sign(pivot.x) * doorAngle(ride.occupants[0], p.board * BOARD_MS));
      }
      return true;
    };
  }, [def, index, pose, ride, setup]);
  const motion = { animate, lamps };
  return (
    <group ref={root} position={[car.x, 0, ROW_Z]}>
      <Shadow
        position-y={0.023}
        scale={[def.size[0] * 1.54, def.size[2] * 1.32, 1]}
        colorStop={0.44}
        opacity={0.79}
      />
      <group position-y={setup?.lift ?? 0}>
        <GarageVehicleAsset
          car={car}
          partsPending={status === "loading"}
          fallback={<DisplayVehicle {...car} setup={undefined} fallback motion={motion} />}
        >
          <DisplayVehicle {...car} setup={setup} motion={motion} />
        </GarageVehicleAsset>
      </group>
    </group>
  );
}

function riderStyle(data: GarasiSnapshot | null) {
  const equipment = (kind: "helmet" | "jacket") =>
    data?.catalog[kind]?.find((item) =>
      data.garasi.owned.some(
        (entry) => entry.kind === kind && entry.itemId === item.id && entry.equipped,
      ),
    );
  return JSON.stringify({
    helmet: equipment("helmet") ?? { color: "#f1f1ec", shape: "half" },
    jacket: equipment("jacket"),
  });
}

export function GarageCast({ cars, pose }: { cars: Parked[]; pose: RefObject<CastPose> }) {
  const data = useGarasi((s) => s.data);
  const rides = useMemo(() => cars.map(previewRide), [cars]);
  const avatar = useProfile((s) => s.appearanceDraft ?? s.profile?.avatar ?? DEFAULT_AVATAR);
  const character = useProfile((s) => s.profile?.equippedCharacter);
  const player = useRef<Group>(null),
    shadow = useRef<ComponentRef<typeof Shadow>>(null),
    beam = useRef<Group>(null);
  const target = useMemo(() => new Object3D(), []);
  const speed = useRef(0),
    animation = useRef<AvatarAnimation | undefined>(undefined);
  const rig = useRef<{
    scene: Object3D;
    ik: ReturnType<typeof createRidePose>;
    detach?: (() => void) | undefined;
  } | null>(null);
  const lastBoard = useRef(0);

  function releaseRig() {
    rig.current?.detach?.();
    rig.current = null;
  }
  useEffect(() => () => releaseRig(), []);
  useFrame(() => {
    rig.current?.ik.restore();
    const p = pose.current,
      ride = rides[p.index],
      actor = player.current!;
    speed.current = p.walking ? 4.2 : 0;
    shadow.current!.visible = !ride || p.board < 0.35;
    beam.current!.visible = !!ride && p.board > 0.94;
    if (!ride) {
      if (rig.current) releaseRig();
      lastBoard.current = 0;
      animation.current = undefined;
      actor.position.set(p.x, 0, p.z);
      actor.rotation.set(0, p.yaw, 0);
      return;
    }
    const now = p.board * BOARD_MS;
    const anchor = rideSeatPose(
      ride,
      { ...ride.pose, x: p.carX, z: p.carZ, yaw: p.carYaw },
      "driver",
      now,
    );
    actor.position.set(anchor.x, anchor.y - 0.83, anchor.z);
    actor.rotation.set(anchor.rx, anchor.ry, anchor.rz, "YXZ");
    animation.current = rideAnimation(ride, "driver", now);
    if (animation.current === "Walk") speed.current = 2.5;
    const lamp = VEHICLE_DEFINITIONS[ride.model].headlights;
    beam.current!.position.set(
      p.carX + Math.sin(p.carYaw) * lamp.z,
      lamp.y,
      p.carZ + Math.cos(p.carYaw) * lamp.z,
    );
    target.position.set(0, -lamp.y, 4);
    beam.current!.rotation.y = p.carYaw;
    if (lastBoard.current < 0.09 && p.board >= 0.09 && p.board < 0.94) {
      if (isMotorcycle(ride.model)) playCue("vehicle-seat", 0.65);
      else playVehicleDoor(true, 0.7);
    }
    if (lastBoard.current < 0.94 && p.board >= 0.94 && !isMotorcycle(ride.model))
      playVehicleDoor(false, 0.7);
    lastBoard.current = p.board;
  }, -1);

  // Applied after the avatar mixer. Keep the hand on the actual handle and then the wheel.
  function sportPose(scene: Object3D) {
    const p = pose.current,
      ride = rides[p.index];
    if (!ride) return;
    if (rig.current?.scene !== scene) {
      releaseRig();
      const explorer = !!scene.getObjectByName("RightElbow");
      rig.current = {
        scene,
        ik: createRidePose(scene, explorer ? EXPLORER_SCALE : 1),
        detach: isMotorcycle(ride.model)
          ? attachRiderGear(scene, riderStyle(data), explorer)
          : undefined,
      };
    }
    const boarding =
      p.board < 1 ? boardingPose(ride, ride.occupants[0]!, p.board * BOARD_MS) : undefined;
    if (boarding || p.board > 0.77)
      rig.current.ik.apply(VEHICLE_DEFINITIONS[ride.model].seats[0]!, boarding);
  }
  const props = { avatar, character, speed, animation, sportPose };
  return (
    <>
      {cars.map((car, index) => (
        <BayVehicle key={car.id} car={car} ride={rides[index]!} index={index} pose={pose} />
      ))}
      <group ref={player}>
        <Shadow ref={shadow} scale={[1.35, 1.12, 1]} position-y={0.026} opacity={0.68} />
        <OptionalAsset fallback={<BaseAvatarV2 {...props} fallback />}>
          {character ? <BaseAvatarV2 {...props} /> : <ExplorerAvatar {...props} />}
        </OptionalAsset>
      </group>
      <group ref={beam} visible={false}>
        <spotLight
          color="#fff1ca"
          target={target}
          intensity={48}
          distance={10}
          angle={0.57}
          penumbra={0.68}
        />
        <primitive object={target} />
      </group>
    </>
  );
}
