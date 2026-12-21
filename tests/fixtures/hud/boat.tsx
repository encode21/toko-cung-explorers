/** @jsxImportSource @/game/jsx */
import { Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import { Physics } from "@react-three/rapier";
import { FishingSpot } from "@/game/fishing/FishingSpot";
import { remoteStates } from "@/net/net-store";
import { useFleet } from "@/game/fleet/store";
import { localBoat } from "@/net/local-pose";
import { RemotePlayers } from "@/game/net/RemotePlayers";
import { BoatRide } from "@/game/fleet/BoatRide";
import { BeachGround } from "@/game/swimming/BeachGround";
import { Ocean } from "@/game/swimming/Ocean";
import { BEACH, WATER_BODIES } from "@/game/swimming/model";
import { SceneEnvironment } from "@/game/time/SceneEnvironment";
import { describeTime } from "@/game/time/model";
import { useSceneTime } from "@/game/time/scene-time";
import { SkyEnvironment } from "@/game/world/SkyEnvironment";

const night = new URLSearchParams(location.search).has("night");
useSceneTime.setState({ ...describeTime((night ? 22 : 12) * 60), mode: "FIXED_TIME" });

export default function BoatPreview() {
  return (
    <Canvas
      style={{ position: "absolute", inset: 0 }}
      dpr={1}
      gl={{ antialias: true, preserveDrawingBuffer: true }}
      camera={{ position: [-563, 4.35, -54], fov: 58, near: 0.1, far: 420 }}
      onCreated={({ camera, scene }) => {
        camera.lookAt(-563, 0.3, -63);
        Object.assign(window, {
          boatScene: scene,
          boatCamera: camera,
          remoteStates,
          fleet: useFleet,
          getBoat: () => localBoat,
        });
      }}
    >
      <fog attach="fog" args={["#c0e2fb", 110, 335]} />
      <SceneEnvironment />
      <SkyEnvironment />
      <Suspense fallback={null}>
        <Ocean
          name="OpenOcean"
          position={[BEACH.x, BEACH.surface, BEACH.z]}
          body={WATER_BODIES[0]!}
        />
      </Suspense>
      <Suspense fallback={null}>
        <Physics paused>
          <BeachGround />
          <FishingSpot />
          <RemotePlayers />
        </Physics>
      </Suspense>
      <BoatRide />
    </Canvas>
  );
}
