/** @jsxImportSource @/game/jsx */
import { Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import { Physics } from "@react-three/rapier";
import { FishingPier } from "@/game/fishing/FishingPier";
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
      camera={{ position: [-564, 3, -61], fov: 58, near: 0.1, far: 420 }}
      onCreated={({ camera, scene }) => {
        camera.lookAt(-564, 0, -75);
        Object.assign(window, { boatScene: scene, boatCamera: camera });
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
          <FishingPier />
        </Physics>
      </Suspense>
      <BoatRide />
    </Canvas>
  );
}
