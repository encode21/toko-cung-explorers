/** @jsxImportSource @/game/jsx */
import { Suspense, useEffect } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Physics, useRapier } from "@react-three/rapier";
import { BaseAvatarV2 } from "@/game/avatar/BaseAvatarV2";
import { DEFAULT_AVATAR } from "@/identity/avatar";
import { useGame } from "@/state/game-store";
import { HomeScene } from "@/game/home/HomeScene";
import { HOME_ORIGIN, homeRoom } from "@/game/home/model";
import { useHomeDesign } from "@/game/home/design-store";
import { WORLD_GRAVITY } from "@/game/player/movement";

const [x, , z] = HOME_ORIGIN;

/** Keep the test camera inside the actual walls. The editor owns its own camera. */
function RoomView() {
  useFrame(({ camera }) => {
    const { editing, level } = useHomeDesign.getState();
    if (editing) return;
    const { d, loft } = homeRoom(level);
    camera.position.set(x + (loft ? -5.5 : 1), loft ? 3.3 : 2.9, z + d / 2 - 0.5);
    camera.lookAt(x + (loft ? 0.75 : -0.4), loft ? 3.4 : 1.3, z - 2.5);
  });
  return null;
}

function PhysicsProbe() {
  const { world, rapier } = useRapier();
  useEffect(() => {
    Object.assign(window, { homePhysics: world, homeCapsule: new rapier.Capsule(0.45, 0.38) });
    return () => {
      Reflect.deleteProperty(window, "homePhysics");
      Reflect.deleteProperty(window, "homeCapsule");
    };
  }, [world, rapier]);
  return null;
}

function TestPlayer() {
  const [x, y, z] = useGame((s) => s.playerPos);
  return (
    <group position={[x, y - 0.83, z]} rotation-y={-2.8}>
      <BaseAvatarV2 playerAvatar groundToWorld avatar={DEFAULT_AVATAR} />
    </group>
  );
}

export function HomeScenePreview() {
  return (
    <Canvas
      style={{ position: "absolute", inset: 0 }}
      dpr={1}
      gl={{ antialias: true, preserveDrawingBuffer: true }}
      camera={{ position: [x, 2.6, z + 4], fov: 62, near: 0.06, far: 160 }}
      onCreated={({ scene, camera }) =>
        Object.assign(window, { homeScene: scene, homeCamera: camera })
      }
    >
      <ambientLight intensity={0.65} />
      <hemisphereLight color="#fff9ec" groundColor="#978576" intensity={0.95} />
      <directionalLight position={[6, 15, 4]} intensity={1.8} color="#fff3de" />
      <RoomView />
      <Suspense fallback={null}>
        <Physics gravity={[0, WORLD_GRAVITY, 0]}>
          <HomeScene />
          <PhysicsProbe />
          <Suspense fallback={null}>
            <TestPlayer />
          </Suspense>
        </Physics>
      </Suspense>
    </Canvas>
  );
}
