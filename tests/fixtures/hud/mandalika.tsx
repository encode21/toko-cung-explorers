/** @jsxImportSource @/game/jsx */
import { Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import { Physics } from "@react-three/rapier";
import MandalikaScene from "@/game/mandalika/MandalikaScene";
import { MX, MZ } from "@/game/mandalika/model";
import { VehicleModel } from "@/game/traffic/VehicleModel";

export default function MandalikaPreview() {
  return (
    <Canvas
      style={{ position: "absolute", inset: 0 }}
      dpr={1}
      gl={{ antialias: true, preserveDrawingBuffer: true }}
      camera={{ position: [MX + 70, 3.5, MZ + 3], fov: 65, near: 0.06, far: 4400 }}
      onCreated={({ camera, scene }) => {
        camera.lookAt(MX + 88, 1.15, MZ + 3);
        Object.assign(window, { raceScene: scene, raceCamera: camera });
      }}
    >
      <color attach="background" args={["#a4dafc"]} />
      <fog attach="fog" args={["#e7f6ff", 500, 2300]} />
      <hemisphereLight color="#fff9ec" groundColor="#ad9e91" intensity={1.4} />
      <directionalLight position={[6, 15, 4]} intensity={1.8} color="#fff3de" />
      <Suspense fallback={null}>
        <Physics paused>
          <MandalikaScene />
          <group name="race-qa-car" position={[MX + 78, 0.04, MZ + 3]} rotation-y={Math.PI / 2}>
            <VehicleModel kind="cung-rx7" color="#ffc324" />
          </group>
        </Physics>
      </Suspense>
    </Canvas>
  );
}
