/** @jsxImportSource @/game/jsx */
import { Suspense, useState } from "react";
import { createRoot } from "react-dom/client";
import { Canvas } from "@react-three/fiber";
import { Matrix4, Quaternion, Vector3, type InstancedMesh, type WebGLRenderer } from "three";
import { VehicleModel } from "@/game/traffic/VehicleModel";
import { blueprintGeometries } from "@/game/assets/blueprint-geometry";
import { CAR_BLUEPRINTS, type BlueprintModel } from "@/game/vehicles/blueprints";
import { SHOWROOM_MODELS } from "@/game/showroom/models";
import { mobilityNow } from "@/game/mobility/store";
import type { RideVehicle } from "@/game/vehicles/model";

type TestModel = BlueprintModel | "cung-rx7" | "cung-supra";
const qa: {
  current: TestModel;
  model?: (kind: TestModel, traffic?: boolean) => void;
  door?: (seat: number | null) => void;
  renderer?: WebGLRenderer;
  ready?: () => boolean;
  view?: (rear: boolean) => void;
  doorAngle?: () => number;
  rearDoorZ?: () => number;
  names?: Record<string, string>;
} = { current: "car" };
Object.assign(window, { carsQA: qa });
const colors = {
  car: "#b4c4cf",
  sport: "#1847b8",
  "cung-rx7": SHOWROOM_MODELS["cung-rx7"].color,
  "cung-supra": SHOWROOM_MODELS["cung-supra"].color,
  "luxury-van": "#f4f3ee",
  "family-mpv": "#191e26",
  convertible: "#3f9991",
  sedan: "#a10000",
  pickup: "#c6cec9",
  "double-cabin": "#994836",
  "baja-ev": CAR_BLUEPRINTS["baja-ev"].color,
  mpv: "#e1e6e5",
  angkot: "#318879",
  "city-car": "#ddab30",
};
export function Car() {
  const [model, setModel] = useState<TestModel>("car");
  const [seat, setSeat] = useState<number | null>(null);
  const [traffic, setTraffic] = useState(false);
  qa.model = (kind: TestModel, npc = false) => {
    setTraffic(npc);
    setSeat(null);
    setModel(kind);
  };
  qa.door = setSeat;
  qa.current = model;
  if (traffic) return <VehicleModel kind={model} color="#d7604b" rider trafficId="npc-preview" />;
  const vehicle: RideVehicle = {
    id: "preview",
    model,
    color: colors[model],
    revision: 1,
    pose: { x: 0, y: 0, z: 0, yaw: 0, speed: 0 },
    occupants:
      seat === null
        ? []
        : [
            {
              seat: 0,
              connectionId: "driver",
              status: "active",
              transition: {
                phase: "seated",
                startedAt: 0,
                durationMs: 2000,
                from: [0, 0, 0],
                to: [0, 0, 0],
              },
            },
            {
              seat,
              connectionId: "passenger",
              status: "active",
              transition: {
                phase: "entering",
                startedAt: mobilityNow() - 300000,
                durationMs: 600000,
                from: [2, 0.93, 0],
                to: [2, 0.93, 0],
              },
            },
          ],
  };
  return <VehicleModel kind={model} color={colors[model]} emptyBed vehicle={vehicle} />;
}
createRoot(document.getElementById("root")!).render(
  <Canvas
    shadows
    dpr={2}
    camera={{ position: [6.7, 3.9, 7.8], fov: 23.5 }}
    onCreated={({ camera, gl, scene }) => {
      camera.lookAt(0, 0.95, 0);
      qa.renderer = gl;
      qa.ready = () => {
        const car = scene.getObjectByName(`vehicle-${qa.current}`);
        if (!car?.visible || gl.info.render.calls <= 10) return false;
        // Suspense can retain a hidden car while the next GLB loads.
        if (
          !Object.hasOwn(SHOWROOM_MODELS, qa.current) &&
          !["sport", "sedan", "city-car", "family-mpv", "luxury-van", "baja-ev"].includes(
            qa.current,
          )
        )
          return true;
        let painted = false;
        let rearDoor = false;
        let leftDriver = false;
        let twoTone = false;
        car.traverseVisible((part) => {
          if (part.name === "gt-body-paint") painted = true;
          if (part.name === "gt-door-2") rearDoor = true;
          if (part.name === "gt-door-0") leftDriver = part.position.x < 0;
          if (part.name === "gt-body-roof") twoTone = true;
        });
        return (
          painted &&
          leftDriver === ["luxury-van", "family-mpv", "sport", "cung-rx7"].includes(qa.current) &&
          rearDoor ===
            (qa.current === "baja-ev" ||
              qa.current === "sedan" ||
              qa.current === "luxury-van" ||
              qa.current === "family-mpv") &&
          twoTone === (qa.current === "city-car")
        );
      };
      qa.view = (rear: boolean) => {
        camera.position.set(6.7, 3.9, rear ? -7.8 : 7.8);
        camera.lookAt(0, 0.95, 0);
      };
      qa.rearDoorZ = () => scene.getObjectByName("gt-door-2")!.position.z;
      qa.doorAngle = () => {
        if (qa.current === "sedan") return Math.abs(scene.getObjectByName("gt-door-2")!.rotation.y);
        if (["sport", "city-car", "luxury-van", "family-mpv", "baja-ev"].includes(qa.current))
          return Math.abs(scene.getObjectByName("gt-door-0")!.rotation.y);
        let angle = 0;
        scene.traverse((part) => {
          const mesh = part as InstancedMesh;
          if (!mesh.isInstancedMesh || mesh.geometry !== blueprintGeometries[`${qa.current}-door0`])
            return;
          const m = new Matrix4(),
            q = new Quaternion();
          mesh.getMatrixAt(0, m);
          m.decompose(new Vector3(), q, new Vector3());
          angle = q.angleTo(new Quaternion());
        });
        return angle;
      };
    }}
  >
    <color attach="background" args={["#e8edf0"]} />
    <hemisphereLight args={["#eff7ff", "#9c9d97", 2]} />
    <directionalLight
      position={[4, 8, 6]}
      intensity={3}
      castShadow
      shadow-mapSize-width={2048}
      shadow-mapSize-height={2048}
      shadow-normalBias={0.02}
    />
    <directionalLight position={[-5, 3, -4]} intensity={1.2} color="#b6d6ea" />
    <mesh rotation-x={-Math.PI / 2} position-y={-0.015} receiveShadow>
      <planeGeometry args={[200, 200]} />
      <meshStandardMaterial color="#e8edf0" roughness={0.9} />
    </mesh>
    <Suspense fallback={null}>
      <Car />
    </Suspense>
  </Canvas>,
);
qa.names = Object.fromEntries(Object.entries(CAR_BLUEPRINTS).map(([id, b]) => [id, b.name]));
