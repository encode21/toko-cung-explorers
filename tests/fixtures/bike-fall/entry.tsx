/** @jsxImportSource @/game/jsx */
// Every avatar falling off, and lifting, the same motorcycle at a chosen moment.
import { Suspense, useRef } from "react";
import { createRoot } from "react-dom/client";
import { Canvas, useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { BaseAvatarV2 } from "@/game/avatar/BaseAvatarV2";
import { VehicleModel } from "@/game/traffic/VehicleModel";
import { mobilityNow, useMobility } from "@/game/mobility/store";
import { rideAnimation, rideSeatPose, type RideVehicle } from "@/game/vehicles/model";
import { bikeFalls, bikeRaised, fallenBikeRoll, fallenBikes } from "@/game/vehicles/bike-fall";
import { liftProgress } from "@/game/vehicles/boarding";
import { npcExplorerLook } from "@/identity/characters";
import { DEFAULT_AVATAR } from "@/identity/avatar";

const query = new URLSearchParams(location.search);
const state = { kind: query.get("kind") ?? "crash", age: 0 };
const model = (query.get("model") ?? "scooter") as RideVehicle["model"];
const rigs = ["explorer", "base", "aether", "oguri"] as const;
const speed = 15;
const vehicles = rigs.map((rig, i): RideVehicle => {
  const x = i * 3.4;
  return {
    id: rig,
    model,
    revision: 2,
    pose: { x, y: 0, z: 0, yaw: 0, speed: 0 },
    occupants: [{ connectionId: rig, userId: i, seat: 0, status: "active" }],
  } as unknown as RideVehicle;
});
useMobility.setState({ vehicles });

function update() {
  const now = mobilityNow();
  const next = vehicles.map((v) => {
    const { x } = v.pose;
    const lift = state.kind === "lift";
    if (!lift) {
      fallenBikes.delete(v.id);
      bikeFalls.set(v.id, {
        id: v.id,
        driver: v.id,
        revision: 2,
        speed,
        at: now - state.age,
        exits: { 0: [x + 1.55, 0.83, 2.4] },
        ...(state.kind === "slide" ? { slide: 600, origin: [x, 0, 0] as never } : {}),
      });
      return v;
    }
    bikeFalls.delete(v.id);
    const rider = {
      ...v.occupants[0]!,
      transition: {
        phase: "entering" as const,
        startedAt: now - state.age,
        durationMs: 3400,
        from: [x - 0.9, 0.83, 0.1] as [number, number, number],
        to: [x - 0.75, 0.83, 0] as [number, number, number],
      },
    };
    fallenBikes.set(v.id, 1.41 * (1 - bikeRaised(liftProgress(rider, now) ?? 1)));
    return { ...v, occupants: [rider] };
  });
  useMobility.setState({ vehicles: next });
}

function Rider({ rig }: { rig: (typeof rigs)[number] }) {
  const root = useRef<Group>(null),
    bike = useRef<Group>(null);
  const anim = useRef<ReturnType<typeof rideAnimation> | undefined>("Idle");
  const avatar =
    rig === "base"
      ? { ...DEFAULT_AVATAR, explorer: undefined }
      : npcExplorerLook("npc-pedestrian-1")!;
  useFrame(() => {
    const v = useMobility.getState().vehicles!.find((v) => v.id === rig)!;
    const now = mobilityNow();
    const p = rideSeatPose(v, v.pose, rig, now);
    root.current!.position.set(p.x, p.y - 0.83, p.z);
    root.current!.rotation.set(p.rx, p.ry, p.rz, "YXZ");
    anim.current = rideAnimation(v, rig, now);
    const tip = fallenBikes.get(rig) ?? fallenBikeRoll(state.age);
    bike.current!.position.set(v.pose.x, 0.26 * (Math.abs(tip) / 1.41) ** 4, 0);
    bike.current!.rotation.z = tip;
  }, -1);
  const trial = rig === "explorer" || rig === "base" ? null : rig;
  return (
    <>
      <group ref={root}>
        <Suspense fallback={null}>
          <BaseAvatarV2
            avatar={avatar as never}
            playerAvatar={rig !== "base"}
            localTrial={trial}
            animation={anim as never}
            dancePlayerId={rig}
            speed={0}
          />
        </Suspense>
      </group>
      <group ref={bike}>
        <Suspense fallback={null}>
          <VehicleModel kind={model} />
        </Suspense>
      </group>
    </>
  );
}
function Clock() {
  useFrame(({ camera, gl, scene }) => {
    update();
    Object.assign(window, { three: { camera, gl, scene }, fallQA: state });
    const [ex = 6.8, ey = 3.4, ez = 10.5] = (query.get("eye") ?? "")
      .split(",")
      .filter(Boolean)
      .map(Number);
    camera.position.set(ex, ey, ez);
    camera.lookAt(Number(query.get("x") ?? 7.3), 0.3, 1);
  }, -2);
  return null;
}
createRoot(document.getElementById("root")!).render(
  <Canvas camera={{ fov: 42 }} style={{ position: "fixed", inset: 0 }} shadows>
    <color attach="background" args={["#b9c7cf"]} />
    <hemisphereLight intensity={1.6} />
    <directionalLight position={[6, 12, 8]} intensity={2} castShadow />
    <mesh rotation-x={-Math.PI / 2} receiveShadow>
      <planeGeometry args={[80, 80]} />
      <meshStandardMaterial color="#6d7378" />
    </mesh>
    <gridHelper args={[80, 80, "#555", "#7d8388"]} position-y={0.005} />
    <Clock />
    {rigs.map((rig) => (
      <Rider key={rig} rig={rig} />
    ))}
  </Canvas>,
);
