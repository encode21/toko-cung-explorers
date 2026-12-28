/** @jsxImportSource @/game/jsx */
import { Text } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { useRef } from "react";
import { CylinderGeometry, MeshBasicMaterial, MeshStandardMaterial, type Group } from "three";
import { CashierDesk } from "../world/RetailFixtures";
import { REGISTERS } from "./registers";
import { BuildingDetail } from "../world/BuildingDetail";
import { OptionalModel } from "../world/Model";
import { OutdoorBatch, type OutdoorPart } from "../world/OutdoorBatch";
import { architecture as a } from "./architecture";
import { Shoppers } from "./Shoppers";
import { BELT_SPEED, ESCALATORS, LEVEL, LOWER, MALL, UPPER } from "./layout";

const glow = new MeshBasicMaterial({ toneMapped: false });
const glass = new MeshStandardMaterial({ transparent: true, opacity: 0.29, depthWrite: false });
const circle = new CylinderGeometry(0.5, 0.5, 1, 48);
const step = (UPPER - LOWER) / 30;
const rise = LEVEL / 30;
const treads: OutdoorPart[] = [];
for (let i = 0; i < 30; i++) {
  treads.push(
    { p: [0, i * rise, i * step], s: [2.25, rise, step], color: "#55505b" },
    { p: [0, i * rise + rise / 2, i * step - step / 2], s: [2.25, 0.018, 0.043], color: "#f0cd93" },
  );
}
function Belt({ up }: { up: boolean }) {
  const ref = useRef<Group>(null);
  useFrame(({ clock }) => {
    const phase = ((clock.elapsedTime * BELT_SPEED) / step) % 1;
    const t = up ? phase : 1 - phase;
    ref.current!.position.set(0, t * rise, LOWER + t * step);
  });
  return (
    <group ref={ref}>
      <OutdoorBatch items={treads} shadows={false} />
    </group>
  );
}

function Fountain() {
  const ref = useRef<Group>(null);
  useFrame(({ clock }) => {
    for (const [i, wave] of ref.current!.children.entries()) {
      const t = (clock.elapsedTime * 0.48 + i / 3) % 1;
      wave.scale.setScalar(0.18 + t * 2.14);
    }
  });
  return (
    <group position={[0, 0.128, 0]}>
      <group ref={ref} rotation-x={-Math.PI / 2}>
        {[0, 1, 2].map((i) => (
          <mesh key={i}>
            <ringGeometry args={[0.976, 1, 64]} />
            <meshBasicMaterial color="#a3f8ff" transparent opacity={0.65} />
          </mesh>
        ))}
      </group>
      <mesh position-y={0.39}>
        <cylinderGeometry args={[0.042, 0.16, 0.8, 12]} />
        <meshBasicMaterial color="#b3f5ff" />
      </mesh>
      <mesh position-y={0.77}>
        <sphereGeometry args={[0.106, 12, 8]} />
        <meshBasicMaterial color="#e1faff" />
      </mesh>
    </group>
  );
}

function collider({ s: [w, h, d], p, rx, ry }: OutdoorPart, i: number) {
  return (
    <CuboidCollider
      key={i}
      args={[w / 2, h / 2, d / 2]}
      position={p}
      rotation={[rx ?? 0, ry ?? 0, 0]}
    />
  );
}
export function Mall() {
  return (
    <group name="Cung Mall" position={[MALL.x, 0, MALL.z]}>
      <OutdoorBatch items={a.shell} shadows={false} castShadow />
      <RigidBody type="fixed" colliders={false}>
        {a.walls.map(collider)}
      </RigidBody>
      <RigidBody type="fixed" colliders={false} userData={{ cameraPassThrough: true }}>
        {a.barriers.map(collider)}
      </RigidBody>
      <BuildingDetail x={MALL.x} z={MALL.z} radius={34}>
        <OutdoorBatch items={a.boxes} shadows={false} />
        <OutdoorBatch items={a.round} geometry={circle} shadows={false} />
        <OutdoorBatch items={a.leaves} shape="foliage" shadows={false} />
        <OutdoorBatch items={a.glass} material={glass} shadows={false} />
        <OutdoorBatch items={a.lamps} material={glow} shadows={false} />
        {a.signs.map(({ name, p, yaw, size, color }, i) => (
          <Text key={i} position={p} rotation-y={yaw} fontSize={size}>
            {name}
            <meshBasicMaterial color={color} toneMapped={false} />
          </Text>
        ))}
        {ESCALATORS.map(({ x, side, up }, i) => (
          <group key={i} position-x={x} rotation-y={side === 1 ? 0 : Math.PI}>
            <Belt up={up} />
          </group>
        ))}
        <Fountain />
        <Shoppers />
        <OptionalModel url="/assets/world/cung-mall.glb" groundAlign={false} />
        {Object.entries(REGISTERS).map(
          ([shop, { x, y, z, front }]) =>
            shop !== "cafe" && (
              <group
                key={shop}
                position={[x, y + 0.06, z]}
                rotation-y={front === 1 ? 0 : Math.PI}
                scale={[0.77, 0.82, 0.79]}
              >
                <CashierDesk />
              </group>
            ),
        )}
      </BuildingDetail>
    </group>
  );
}
