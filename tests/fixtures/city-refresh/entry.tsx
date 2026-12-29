/** @jsxImportSource @/game/jsx */
import { Suspense, useState } from "react";
import { createRoot } from "react-dom/client";
import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { Physics, useRapier } from "@react-three/rapier";
import { OutdoorNeighborhood } from "@/game/world/OutdoorNeighborhood";
import { useCustomerShops } from "@/game/world/customer-shops";
import { TokoCung } from "@/game/world/TokoCung";
import { PrincipalBuilding } from "@/game/dungeon/DungeonScene";
import { ClubFacade } from "@/game/club/ClubFacade";
import { SwimmingBeach } from "@/game/swimming/SwimmingBeach";
import { FishingSpot } from "@/game/fishing/FishingSpot";
import { SkyEnvironment } from "@/game/world/SkyEnvironment";
import { Snowfall } from "@/game/weather/Snowfall";
import { SceneEnvironment } from "@/game/time/SceneEnvironment";
import { VehicleModel } from "@/game/traffic/VehicleModel";
import { VehicleWarmup } from "@/game/assets/cars/VehicleWarmup";
import { TrafficRun, startTraffic } from "./TrafficRun";
import { CityAdBoard } from "@/game/world/CityAdvertising";
import { CITY_AD_SLOTS } from "@/game/world/city-advertising";
import { LOW_QUALITY, outdoorViewDistance } from "@/game/engine/quality";
import { useGame } from "@/state/game-store";
import { applyMissionAction, emptySession } from "@/game/missions/model";
import { TRUCK_PARCELS, TRUCK_SOURCE, TRUCK_START } from "@/game/missions/truck-model";
import { useTruckRoom } from "@/game/missions/truck-state";
import type { Vec3 } from "@/game/world/layout";

const traffic = new URLSearchParams(location.search).has("traffic");
const qa: {
  frames: number;
  calls?: number;
  triangles?: number;
  shops?: () => ReturnType<typeof useCustomerShops.getState>["shops"];
  truckStart?: typeof TRUCK_START;
  startDelivery?: () => void;
  ground?: (x: number, z: number) => number | null;
  view?: (position: Vec3, target: Vec3) => void;
  mode?: (mode: string) => void;
  ad?: (url: string) => void;
} = { frames: 0 };
Object.assign(window, { cityQA: qa });
qa.shops = () => useCustomerShops.getState().shops;
qa.truckStart = TRUCK_START;
qa.startDelivery = () => {
  const result = applyMissionAction(
    emptySession(),
    "accept",
    TRUCK_SOURCE,
    TRUCK_PARCELS,
    Date.now(),
  );
  useTruckRoom.setState({ mission: result.session.active });
};
useGame.setState({ playerPos: [0, 0.83, 12], overlay: "none" });
function Probe() {
  const { world, rapier } = useRapier();
  qa.ground = (x: number, z: number) => {
    const hit = world.castRay(new rapier.Ray({ x, y: 1, z }, { x: 0, y: -1, z: 0 }), 5, true);
    return hit ? 1 - hit.timeOfImpact : null;
  };
  useFrame(({ gl }) => {
    qa.frames++;
    qa.calls = gl.info.render.calls;
    qa.triangles = gl.info.render.triangles;
  });
  return null;
}
function Scene() {
  const [mode, setMode] = useState("city");
  const [imageUrl, setImageUrl] = useState("");
  qa.mode = setMode;
  qa.ad = setImageUrl;
  return (
    <>
      {mode === "city" ? (
        <>
          <OutdoorNeighborhood />
          {traffic && <TrafficRun />}
          <TokoCung />
          <PrincipalBuilding />
          <ClubFacade />
          <SwimmingBeach />
          <FishingSpot />
          <Snowfall />
        </>
      ) : (
        <>
          <mesh rotation-x={-Math.PI / 2} position-y={-0.005} receiveShadow>
            <planeGeometry args={[150, 150]} />
            <meshStandardMaterial color="#9faaa8" roughness={0.95} />
          </mesh>
          {mode === "ad" ? (
            <CityAdBoard
              slot={{ ...CITY_AD_SLOTS[0]!, id: "qa", position: [0, 0, 0], yaw: 0, imageUrl }}
            />
          ) : (
            <VehicleModel
              kind={mode === "truck" ? "truck" : "mpv"}
              color="#eceee8"
              rider
              emptyBed
            />
          )}
        </>
      )}
      <Probe />
    </>
  );
}
const view = outdoorViewDistance(false, LOW_QUALITY);
createRoot(document.getElementById("root")!).render(
  <Canvas
    frameloop={traffic ? "never" : "always"}
    shadows={!LOW_QUALITY}
    dpr={1}
    camera={{ position: [34, 24, 49], fov: traffic ? 58 : 50, near: 0.1, far: view.far }}
    gl={
      traffic ? { antialias: false, powerPreference: "default" } : { preserveDrawingBuffer: true }
    }
    onCreated={(state) => {
      const { camera, gl, scene } = state;
      Object.assign(qa, { scene, gl, camera });
      qa.view = (position: Vec3, target: Vec3) => {
        useGame.setState({ playerPos: [target[0], 0.83, target[2]] });
        camera.position.set(...position);
        camera.lookAt(...target);
        camera.updateProjectionMatrix();
      };
      if (traffic) startTraffic(state);
      else qa.view([34, 24, 49], [0, 2, -3]);
    }}
  >
    <color attach="background" args={["#b9d8ef"]} />
    <fog attach="fog" args={["#b9d8ef", view.fogNear, view.fogFar]} />
    <SceneEnvironment />
    {traffic && <VehicleWarmup vehicles />}
    <SkyEnvironment />
    {!LOW_QUALITY && (
      <Environment>
        <Lightformer intensity={1.6} position={[0, 12, 0]} scale={[24, 24, 1]} />
        <Lightformer
          intensity={0.9}
          color="#bcdcf5"
          position={[-14, 4, -6]}
          rotation-y={Math.PI / 2}
          scale={[30, 6, 1]}
        />
      </Environment>
    )}
    <Suspense fallback={null}>
      <Physics gravity={[0, -9.81, 0]}>
        <Scene />
      </Physics>
    </Suspense>
  </Canvas>,
);
