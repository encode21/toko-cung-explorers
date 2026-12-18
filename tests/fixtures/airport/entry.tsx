// Free-camera stills of the airport: ?eye=x,y,z&at=x,y,z
import { Suspense, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { Physics } from "@react-three/rapier";
import AirportScene from "@/game/airport/AirportScene";
import { useCharter } from "@/game/airport/charter";
import { jetFilm } from "@/game/airport/JetFilm";
import { SceneEnvironment } from "@/game/time/SceneEnvironment";
import { SkyEnvironment } from "@/game/world/SkyEnvironment";
import "@/styles.css";

const query = new URLSearchParams(location.search);
const point = (key: string): [number, number, number] =>
  (query.get(key) ?? "3000,60,-3300").split(",").map(Number) as [number, number, number];
function Camera() {
  useFrame(({ camera, gl }) => {
    if (!query.has("film")) camera.position.set(...point("eye"));
    if (!query.has("film")) camera.lookAt(...point("at"));
    Object.assign(window, { draw: { triangles: gl.info.render.triangles } });
  });
  return null;
}
window.sceneTime?.setWorldTime("10:30");
// ?film=1 plays the jet film; window.jetFilm.t is its clock.
Object.assign(window, { jetFilm });
if (query.has("film"))
  useCharter.setState({
    film: { scene: "bromo", checkpoint: true, position: [-8500, 850.83, -1800] },
  });
createRoot(document.getElementById("root")!).render(
  <Canvas shadows dpr={1} camera={{ fov: 58, near: 0.1, far: 8000 }}>
    <color attach="background" args={["#b8d5e8"]} />
    <SceneEnvironment outdoor />
    <Environment>
      <Lightformer intensity={1.6} position={[0, 12, 0]} scale={[24, 24, 1]} />
    </Environment>
    <SkyEnvironment />
    <Suspense fallback={null}>
      <Physics paused>
        <AirportScene />
      </Physics>
    </Suspense>
    <Camera />
  </Canvas>,
);
