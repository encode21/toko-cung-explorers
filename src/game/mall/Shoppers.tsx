/** @jsxImportSource @/game/jsx */
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import { BoxGeometry, MeshStandardMaterial, type Group, type Mesh, type Object3D } from "three";
import { useGame } from "@/state/game-store";
import { mergeParts } from "../assets/merge-parts";
import type { AvatarAnimation } from "../avatar/avatar-source";
import { SoftShadow } from "../avatar/SoftShadow";
import { OptionalAsset } from "../engine/OptionalAsset";
import { CrowdAvatar } from "../npc/CrowdAvatar";
import { turnToward } from "../npc/behavior";
import { MALL } from "./layout";
import { npcExplorerLook } from "@/identity/characters";
import { ExplorerAvatar } from "../avatar/ExplorerAvatar";
import { REGISTERS, type Shop } from "./registers";
import { SHOPPERS, shopperPose, cashierAction, type Trip } from "./shopping-routes";

const paper = new MeshStandardMaterial({ vertexColors: true, roughness: 0.86 });
const box = new BoxGeometry();
const bags = ["#e55965", "#1c998d", "#d5913c", "#8359b8"].map((color) =>
  mergeParts(
    [
      { p: [0, -0.285, 0], s: [0.19, 0.31, 0.38], color },
      { p: [0, -0.155, 0], s: [0.197, 0.048, 0.387], color: "#ffe7b7" },
      { p: [0, -0.288, 0], s: [0.2, 0.118, 0.118], color: "#fff3d7", rx: Math.PI / 4 },
      { p: [0, -0.069, -0.054], s: [0.019, 0.168, 0.018], color: "#634531", rx: 0.5 },
      { p: [0, -0.069, 0.054], s: [0.019, 0.168, 0.018], color: "#634531", rx: -0.5 },
      { p: [0, 0, 0], s: [0.019, 0.02, 0.047], color: "#634531" },
    ],
    () => box,
  ),
);

function Shopper({ trip, index }: { trip: Trip; index: number }) {
  const root = useRef<Group>(null);
  const speed = useRef(0);
  const animation = useRef<AvatarAnimation>("Idle");
  const bag = useRef<Mesh>(null);
  const onCounter = useRef<Mesh>(null);
  const geometry = bags[index % bags.length]!;
  const { x, y, z, front } = REGISTERS[trip.shop];
  const hand = useRef<Object3D | null>(null);
  useFrame(({ clock }, dt) => {
    const p = shopperPose(trip, clock.elapsedTime);
    const body = root.current!;
    body.position.set(p.x, p.y + 0.074, p.z);
    body.rotation.y = turnToward(body.rotation.y, p.yaw, dt);
    animation.current = p.action;
    speed.current = p.speed;
    if (onCounter.current) onCounter.current.visible = p.action === "Checkout";
    bag.current!.visible = p.bag;
  });
  // Follow the hand, but keep the paper bag upright through the wrist swing.
  function holdBag(scene: Object3D) {
    if (!bag.current?.visible) return;
    hand.current ??= scene.getObjectByName("LeftWrist")!;
    const grip = bag.current.position;
    hand.current.getWorldPosition(grip);
    root.current!.worldToLocal(grip);
    grip.x += Math.sign(grip.x) * 0.065;
  }
  return (
    <>
      {trip.shop !== "cafe" && (
        <mesh
          ref={onCounter}
          position={[x - front * 0.52, y + 1.4, z + front * 0.12]}
          rotation-y={Math.PI / 2}
          geometry={geometry}
          material={paper}
          dispose={null}
          visible={false}
        />
      )}
      <group ref={root} name={"MallShopper:" + trip.avatar}>
        <CrowdAvatar
          ambient
          avatarId={trip.avatar}
          animation={animation}
          speed={speed}
          sportPose={holdBag}
        />
        <mesh ref={bag} geometry={geometry} material={paper} dispose={null} visible={false} />
        <SoftShadow />
      </group>
    </>
  );
}

function Cashier({ shop }: { shop: Shop }) {
  const { x, y, z, avatar, front } = REGISTERS[shop];
  const animation = useRef<AvatarAnimation>("Idle");
  useFrame(({ clock }) => {
    animation.current = cashierAction(shop, clock.elapsedTime);
  });
  const yaw = shop === "cafe" ? Math.PI : (front === 1 ? 0 : Math.PI) - front * Math.sign(x) * 0.22;
  return (
    <group
      name={"MallCashier:" + shop}
      position={[
        x,
        y + (shop === "cafe" ? 0.34 : 0.27),
        z - front * (shop === "cafe" ? 1.25 : 0.79),
      ]}
      rotation-y={yaw}
    >
      {shop === "cafe" ? (
        <ExplorerAvatar avatar={npcExplorerLook(avatar)!} animation={animation} />
      ) : (
        <CrowdAvatar ambient avatarId={avatar} animation={animation} />
      )}
    </group>
  );
}

export function Shoppers() {
  const near = useGame(
    ({ playerPos: [x, , z] }) =>
      Math.abs(x - MALL.x) < MALL.w / 2 + 10 && Math.abs(z - MALL.z) < MALL.d / 2 + 23,
  );
  return near ? (
    <OptionalAsset>
      {(Object.keys(REGISTERS) as Shop[]).map((shop) => (
        <Cashier key={shop} shop={shop} />
      ))}
      {SHOPPERS.map((trip, index) => (
        <Shopper key={trip.avatar} trip={trip} index={index} />
      ))}
    </OptionalAsset>
  ) : null;
}
