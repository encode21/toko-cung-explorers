// Free-camera stills of the airport: ?eye=x,y,z&at=x,y,z
import { Suspense, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { Physics, useRapier } from "@react-three/rapier";
import { useGame } from "@/state/game-store";
import { nearGate } from "@/game/airport/model";
import AirportScene from "@/game/airport/AirportScene";
import { jetFilm, useCharter } from "@/game/airport/charter";
import { SceneEnvironment } from "@/game/time/SceneEnvironment";
import { SkyEnvironment } from "@/game/world/SkyEnvironment";
import "@/styles.css";

const query = new URLSearchParams(location.search);
const point = (key: string): [number, number, number] =>
  (query.get(key) ?? "3000,60,-3300").split(",").map(Number) as [number, number, number];
// Step a player-size capsule through the actual fixed colliders in the paused scene.
function WalkProbe() {
  const { world, rapier } = useRapier();
  useEffect(() => {
    Object.assign(window, {
      walk(x: number, z: number, meters: number) {
        const actor = world.createRigidBody(
          rapier.RigidBodyDesc.dynamic().setTranslation(x, 0.85, z).lockRotations(),
        );
        world.createCollider(rapier.ColliderDesc.capsule(0.45, 0.38).setFriction(0), actor);
        for (let i = 0; i < meters * 12; i++) {
          actor.setLinvel({ x: 5, y: actor.linvel().y, z: 0 }, true);
          world.step();
        }
        const p = actor.translation();
        world.removeRigidBody(actor);
        return { x: p.x, atDoor: nearGate(p.x, p.y, p.z) };
      },
    });
  }, [world, rapier]);
  return null;
}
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
useGame.setState({ playerPos: point("eye") });
if (query.has("paid"))
  useCharter.setState({
    charter: { id: "test", owner: "test", mine: true, flown: false, paid: true, seats: [] },
  });
if (query.has("cabin")) useCharter.setState({ cabin: true });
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
        <WalkProbe />
      </Physics>
    </Suspense>
    <Camera />
  </Canvas>,
);
