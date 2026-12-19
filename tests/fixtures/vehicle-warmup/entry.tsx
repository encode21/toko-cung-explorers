/** @jsxImportSource @/game/jsx */
import { Suspense, useState } from "react";
import { createRoot } from "react-dom/client";
import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { Physics } from "@react-three/rapier";
import { OutdoorNeighborhood } from "@/game/world/OutdoorNeighborhood";
import { VehicleWarmup } from "@/game/assets/cars/VehicleWarmup";
import { useVehicleWarmup } from "@/game/assets/cars/vehicle-warmup";
import { SkyEnvironment } from "@/game/world/SkyEnvironment";
import { SceneEnvironment } from "@/game/time/SceneEnvironment";
import { VehicleModel } from "@/game/traffic/VehicleModel";
import { LOW_QUALITY, outdoorViewDistance } from "@/game/engine/quality";
import { useGame } from "@/state/game-store";
import type { VehicleKind } from "@/game/vehicles/definitions";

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
    if (city)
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
function Spawner() {
  const [kind, setKind] = useState<VehicleKind | null>(null);
  qa.spawn = setKind;
  return kind && <VehicleModel key={kind} kind={kind} color="#d7604b" rider cargoOpen={false} />;
}
const view = outdoorViewDistance(false, LOW_QUALITY);
createRoot(document.getElementById("root")!).render(
  <Canvas
    shadows={!LOW_QUALITY}
    dpr={1}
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
    <SceneEnvironment />
    <SkyEnvironment />
    {!LOW_QUALITY && (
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
    {query.has("warm") && <VehicleWarmup />}
  </Canvas>,
);
