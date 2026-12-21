/** @jsxImportSource @/game/jsx */
import { useEffect, useMemo, useRef } from "react";
import { Text } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { CuboidCollider, RigidBody, type RapierCollider } from "@react-three/rapier";
import { MeshBasicMaterial, type Group, type Mesh } from "three";
import type { GangData, GangHouse } from "../gang/model";
import { houseLevel } from "../kebun/model";
import { useGame } from "@/state/game-store";
import { useMobility } from "../mobility/store";
import { renderedVehicles } from "../vehicles/runtime";
import { reducedMotion } from "../vehicles/visual";
import { VEHICLE_DEFINITIONS } from "../vehicles/definitions";
import { OutdoorBatch } from "../world/OutdoorBatch";
import { checkGarageEntry } from "./entrance";
import {
  BAY_FRONT,
  BAY_WIDTH,
  SHUTTER_HEIGHT,
  bayPlan,
  bayX,
  homeBay,
  occupiesBay,
  shouldOpen,
  type Bay,
} from "./home-bay";
import { bayParts, signals, slats } from "./bay-parts";

const luminous = new MeshBasicMaterial({ toneMapped: false });

function busyBay(bay: Bay, gang: number) {
  for (const ride of useMobility.getState().vehicles ?? []) {
    const pose = renderedVehicles.get(ride.id) ?? ride.pose;
    if (pose.gang !== gang) continue;
    const [w, , length] = VEHICLE_DEFINITIONS[ride.model].size;
    if (occupiesBay(bay, pose.x, pose.z, pose.yaw, w, length)) return true;
  }
  return false;
}

function Shutter({ bay, gang }: { bay: Bay | null; gang: number }) {
  const roller = useRef<Group>(null);
  const block = useRef<RapierCollider>(null);
  const signal = useMemo(() => new MeshBasicMaterial({ color: "#ffac35", toneMapped: false }), []);
  useEffect(() => () => signal.dispose(), [signal]);
  const hold = useRef(0);
  const backdrop = useRef<Mesh>(null);
  useFrame((_, delta) => {
    if (!bay || !roller.current) return;
    const [x, y, z] = useGame.getState().playerPos;
    const occupied = busyBay(bay, gang);
    const approaching = shouldOpen(bay, x, y, z, hold.current > 0);
    const dt = Math.min(0.1, delta);
    hold.current = approaching || occupied ? 0.55 : Math.max(0, hold.current - dt);
    const scale = roller.current.scale;
    const target = hold.current > 0 ? 0.018 : 1;
    if (scale.y !== target) {
      const step = reducedMotion() ? 1 : dt * 2.25;
      scale.y =
        scale.y < target ? Math.min(target, scale.y + step) : Math.max(target, scale.y - step);
    }
    const clear = scale.y < 0.06;
    if (block.current?.isValid() && block.current.isEnabled() === clear)
      block.current.setEnabled(!clear);
    signal.color.setHex(clear ? 0x52fab4 : 0xffac35);
    if (backdrop.current) backdrop.current.visible = scale.y < 1;
    if (approaching || occupied) checkGarageEntry(bay, gang, clear, occupied);
  });
  return (
    <>
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider
          ref={block}
          position={[0, SHUTTER_HEIGHT / 2, BAY_FRONT]}
          args={[1.92, SHUTTER_HEIGHT / 2, 0.09]}
        />
      </RigidBody>
      <group ref={roller} name="PintuGarasi" position={[0, SHUTTER_HEIGHT, BAY_FRONT]}>
        <OutdoorBatch items={slats} shadows={false} />
      </group>
      {bay && (
        <mesh
          ref={backdrop}
          name="GarageDoorWhiteBackdrop"
          visible={false}
          position={[0, SHUTTER_HEIGHT / 2, BAY_FRONT - 0.09]}
          raycast={() => null}
          userData={{ ignoreCameraCollision: true }}
        >
          <planeGeometry args={[3.84, SHUTTER_HEIGHT]} />
          <meshBasicMaterial color="#ffffff" toneMapped={false} fog={false} />
        </mesh>
      )}
      <OutdoorBatch items={signals} material={signal} shadows={false} />
    </>
  );
}

export function HomeGarage({
  house,
  data,
  mine,
}: {
  house: GangHouse;
  data: GangData;
  mine: boolean;
}) {
  const level = houseLevel(house);
  const { back, center, roof, depth } = bayPlan(level);
  const plan = useMemo(() => (mine ? homeBay(data) : null), [mine, data]);
  const paint = house.style.paint.color,
    tiles = house.style.roof.color;
  const { items, lights } = useMemo(() => bayParts(level, paint, tiles), [level, paint, tiles]);
  return (
    <group name="GarasiRumah" position-x={bayX(house.number)}>
      <OutdoorBatch items={items} />
      <OutdoorBatch items={lights} material={luminous} shadows={false} />
      <Text
        color="#fff3ce"
        position={[0, (roof + SHUTTER_HEIGHT) / 2, BAY_FRONT + 0.204]}
        fontSize={0.23}
        letterSpacing={0.19}
      >
        GARASI
      </Text>
      <RigidBody type="fixed" colliders={false}>
        {[-1, 1].map((s) => (
          <CuboidCollider
            key={s}
            args={[0.115, roof / 2, depth / 2]}
            position={[s * (BAY_WIDTH / 2 - 0.115), roof / 2, center]}
          />
        ))}
        {[-1, 1].map((s) => (
          <CuboidCollider
            key={"post" + s}
            args={[0.2, roof / 2, 0.19]}
            position={[s * 2.1, roof / 2, BAY_FRONT]}
          />
        ))}
        <CuboidCollider
          args={[BAY_WIDTH / 2, roof / 2, 0.33]}
          position={[0, roof / 2, back + 0.33]}
        />
        <CuboidCollider
          args={[BAY_WIDTH / 2, 0.12, depth / 2]}
          position={[0, roof - 0.09, center]}
        />
        <CuboidCollider
          args={[BAY_WIDTH / 2, (roof - SHUTTER_HEIGHT) / 2, 0.2]}
          position={[0, (roof + SHUTTER_HEIGHT) / 2, BAY_FRONT]}
        />
      </RigidBody>
      <Shutter bay={plan} gang={data.gang} />
    </group>
  );
}
