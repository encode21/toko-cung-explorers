/** @jsxImportSource @/game/jsx */
import { cloneElement, Suspense, useState } from "react";
import { createRoot } from "react-dom/client";
import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, Lightformer, useGLTF } from "@react-three/drei";
import { Physics } from "@react-three/rapier";
import { OutdoorNeighborhood } from "@/game/world/OutdoorNeighborhood";
import { VehicleWarmup } from "@/game/assets/cars/VehicleWarmup";
import {
  CITY_VEHICLES,
  LOBBY_VEHICLES,
  canEnterVehicleScene,
  cityVehiclesWarm,
  useVehicleWarmup,
} from "@/game/assets/cars/vehicle-warmup";
import { SkyEnvironment } from "@/game/world/SkyEnvironment";
import { SceneEnvironment } from "@/game/time/SceneEnvironment";
import { VehicleModel } from "@/game/traffic/VehicleModel";
import { FAST_TABLET, LOW_QUALITY, outdoorViewDistance, renderDpr } from "@/game/engine/quality";
import { useMobility } from "@/game/mobility/store";
import { useGarasi } from "@/game/garasi/store";
import { GarasiPanel } from "@/ui/hud/GarasiPanel";
import "@/ui/hud/showroom-panel.css";
import { useGame } from "@/state/game-store";
import { useGameSettings } from "@/state/game-settings";
import type { RideModel, RideVehicle } from "@/game/vehicles/model";
import { R34_PARTS, STOCK_TUNING } from "@/game/vehicles/tuning";

const query = new URLSearchParams(location.search);
const city = query.has("city");
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const qa = ((window as any).warmupQA = { frames: 0, gaps: [] as number[], hide: "" } as any);
useGame.setState({ playerPos: [0, 0.83, 12], overlay: "none" });
let last = 0;
function Probe() {
  useFrame(({ gl, scene }) => {
    const now = performance.now();
    if (last) qa.gaps.push(now - last);
    last = now;
    qa.frames++;
    qa.calls = gl.info.render.calls;
    qa.triangles = gl.info.render.triangles;
    qa.programs = gl.info.programs?.length;
    if (city && !FAST_TABLET)
      scene.traverse((o) => {
        const hidden =
          (qa.hide === "walkers" && o.name.startsWith("Passer:")) ||
          (qa.hide === "vehicles" && o.name.startsWith("vehicle-"));
        if (o.name.startsWith("Passer:") || o.name.startsWith("vehicle-")) o.visible = !hidden;
      });
  });
  return null;
}
qa.warm = useVehicleWarmup;
qa.mobility = useMobility;
qa.settings = useGameSettings;
qa.ready = cityVehiclesWarm;
qa.canEnter = canEnterVehicleScene;
qa.urls = CITY_VEHICLES.map(({ url }) => url);
qa.preview = (model: RideModel) => {
  const car = { id: model, model, name: model, color: "#d7604b", price: 0, blurb: "" };
  useGarasi.setState({
    busy: true, // Keep the local catalog when the panel mounts.
    data: {
      catalog: { car: [car], paint: [], jacket: [], helmet: [] },
      garasi: {
        motor: null,
        cash: 0,
        spotName: "",
        hasWarung: true,
        owned: [{ kind: "car", itemId: model, equipped: true }],
      },
    },
  });
  const host = document.body.appendChild(document.createElement("div"));
  host.style.cssText = "position:fixed;inset:0;display:flex";
  const panel = createRoot(host);
  panel.render(<GarasiPanel />);
  qa.closePreview = () => {
    panel.unmount();
    host.remove();
  };
};
if (query.has("warm") && !query.has("skipLobby"))
  for (const { url } of LOBBY_VEHICLES) useGLTF.preload(url, false);
function Spawner() {
  const [kind, setKind] = useState<RideModel | null>(null);
  const [traffic, setTraffic] = useState<RideModel | null>(null);
  qa.spawn = setKind;
  qa.traffic = setTraffic;
  if (traffic) return <VehicleModel kind={traffic} trafficId="npc-1" />;
  if (!kind) return null;
  const vehicle: RideVehicle = {
    id: "remote",
    model: kind,
    color: "#d7604b",
    personal: true,
    pose: { x: 0, y: 0, z: 0, yaw: 0, speed: 0 },
    revision: 1,
    occupants: [],
    ...(kind === "cung-eclipse-gsx" && {
      tuning: { ...STOCK_TUNING, bodyKit: 1, paintFinish: "doff" },
    }),
    ...(kind === "sport" && {
      tuning: {
        ...STOCK_TUNING,
        rim: "enkei-rpf1",
        brakeKit: "brembo",
        bodyKit: R34_PARTS.reduce((mask, part) => mask | part.bit, 0),
      },
    }),
  };
  return kind === "angkot" ? (
    <VehicleModel kind={kind} rider />
  ) : (
    <VehicleModel key={kind} kind={kind} color={vehicle.color} vehicle={vehicle} />
  );
}
const view = outdoorViewDistance(false, LOW_QUALITY && !FAST_TABLET);
const root = createRoot(document.getElementById("root")!);
const canvas = (
  <Canvas
    shadows={!LOW_QUALITY || FAST_TABLET}
    dpr={FAST_TABLET ? renderDpr("MEDIUM") : 1}
    camera={{ position: [6, 3, 8], fov: 58, near: 0.1, far: view.far }}
    onCreated={({ camera, gl, scene }) => {
      Object.assign(qa, { scene, gl, camera });
      qa.view = (p: number[], t: number[]) => {
        useGame.setState({ playerPos: [t[0]!, 0.83, t[2]!] });
        camera.position.set(p[0]!, p[1]!, p[2]!);
        camera.lookAt(t[0]!, t[1]!, t[2]!);
      };
      camera.lookAt(0, 1, 0);
    }}
  >
    <color attach="background" args={["#b9d8ef"]} />
    <fog attach="fog" args={["#b9d8ef", view.fogNear, view.fogFar]} />
    <SceneEnvironment stableLighting={FAST_TABLET} />
    <SkyEnvironment />
    {(!LOW_QUALITY || FAST_TABLET) && (
      <Environment>
        <Lightformer intensity={1.6} position={[0, 12, 0]} scale={[24, 24, 1]} />
      </Environment>
    )}
    <Suspense fallback={null}>
      <Physics>
        {city ? (
          <OutdoorNeighborhood />
        ) : (
          <mesh rotation-x={-Math.PI / 2} receiveShadow>
            <planeGeometry args={[150, 150]} />
            <meshStandardMaterial color="#9faaa8" />
          </mesh>
        )}
        <Spawner />
        <Probe />
      </Physics>
    </Suspense>
    {query.has("warm") && <VehicleWarmup vehicles />}
  </Canvas>
);
root.render(canvas);
let channel = 0;
qa.rejoin = () => {
  qa.previousRenderer = qa.gl;
  root.render(cloneElement(canvas, { key: ++channel }));
};
