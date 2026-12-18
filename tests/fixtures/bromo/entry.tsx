// Free-camera stills of Bromo: window.bromoView([x, above ground, z], [x, above ground, z])
import { Suspense, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { Physics } from "@react-three/rapier";
import BromoScene from "@/game/bromo/BromoScene";
import { elevation, inBromo, loadBromo } from "@/game/bromo/model";
import { SceneEnvironment } from "@/game/time/SceneEnvironment";
import { SkyEnvironment } from "@/game/world/SkyEnvironment";
import { convoy, convoyAt, convoyTravel } from "@/game/bromo/convoy";
import { mobilityNow, useMobility } from "@/game/mobility/store";
import { TollGate } from "@/game/bromo/TollGate";
import { obstacles } from "@/game/bromo/track";
import { horseRide, startRide } from "@/game/bromo/horse";
import { useBromoTrip } from "@/game/bromo/trip";
import { TOLL_STOP } from "@/game/bromo/toll";
import { BROMO_SEATS } from "@/game/bromo/places";
import { VehicleLightPool } from "@/game/traffic/VehicleLights";
import { benchSitPose, PLAYER_VISUAL_DROP } from "@/game/world/street-props";
import { Hardtop } from "@/game/bromo/Hardtop";
import { ExplorerAvatar } from "@/game/avatar/ExplorerAvatar";
import { avatarFromSeed } from "@/identity/avatar";
import { vehicleSeatAnchor } from "@/game/vehicles/definitions";
import { renderedVehicleMotion, renderedVehicles } from "@/game/vehicles/runtime";
import { useGame } from "@/state/game-store";
import "@/styles.css";

type Point = [number, number, number];
const ground = ([x, y, z]: Point): Point => [x, elevation(x, z) + y, z];
let eye: Point = [-5600, 1263, -9640],
  target: Point = [-5540, 884, -5670];
function Camera() {
  useFrame(({ camera, gl }) => {
    if (!useBromoTrip.getState().horse) {
      camera.position.set(...eye);
      camera.lookAt(...target);
    }
    Object.assign(window, {
      bromoDraw: { calls: gl.info.render.calls, triangles: gl.info.render.triangles },
    });
  });
  return null;
}
// A full rental jeep steering left beside the Jemplang post.
function Jeep() {
  return (
    <group position={ground([-8480, 0, -1775])}>
      <Hardtop id="qa" />
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const p = vehicleSeatAnchor("bromo-jeep", { x: 0, y: 0, z: 0, yaw: 0 }, i);
        return (
          <group key={i} position={[p.x, p.y - 0.83, p.z]}>
            <ExplorerAvatar
              config={avatarFromSeed(`qa-${i}`)}
              animation={i ? "RidePassenger" : "RideDrive"}
            />
          </group>
        );
      })}
    </group>
  );
}
useMobility.setState({
  vehicles: [{ id: "toll", model: "bromo-jeep", personal: true, occupants: [] }] as never,
});
renderedVehicles.set("qa", { x: 0, y: 0, z: 0, yaw: 0, speed: 0 });
renderedVehicleMotion.set("qa", { lift: 0, roll: 0, steer: -0.45 });
await loadBromo();
useGame.setState({ playerPos: eye });
/** Stand beside the convoy jeep that is closest to the savanna bend. */
function convoyEye(): [Point, Point] {
  const spots = convoy.map((jeep) => convoyAt(convoyTravel(jeep, mobilityNow() / 1000 + 3)));
  const p = spots.reduce((a, b) =>
    Math.hypot(a.x + 3900, a.z + 4500) < Math.hypot(b.x + 3900, b.z + 4500) ? a : b,
  );
  const at = (ahead: number, side: number, up: number): Point => [
    p.x + ahead * Math.sin(p.yaw) + side * Math.cos(p.yaw),
    up,
    p.z + ahead * Math.cos(p.yaw) - side * Math.sin(p.yaw),
  ];
  return [at(9, 5.5, 2.4), at(0, 0, 1.2)];
}
// Someone on the kopi bench, drinking, and someone just sitting.
function Guests() {
  return [0, 3].map((i) => {
    const seat = BROMO_SEATS[8 + i]!;
    const p = benchSitPose(seat, "explorer");
    return (
      <group key={i} position={[p.x, p.y - PLAYER_VISUAL_DROP, p.z]} rotation-y={p.yaw}>
        <Looping drink={i === 0} />
      </group>
    );
  });
}
function Looping({ drink }: { drink: boolean }) {
  const [round, next] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => next((n) => n + 1), 3300);
    return () => clearInterval(timer);
  }, []);
  return (
    <ExplorerAvatar
      key={drink ? round : 0}
      config={avatarFromSeed("guest")}
      animation={drink ? "SitDrink" : "Sit"}
    />
  );
}
// A car that keeps tapping at Gerbang Tol Cawang.
function Tap() {
  useFrame(({ clock }) => {
    const t = clock.elapsedTime % 3;
    renderedVehicles.set("toll", {
      x: t < 2 ? TOLL_STOP : 640,
      y: 0,
      z: 17,
      yaw: Math.PI / 2,
      speed: 0,
    });
  });
  return (
    <>
      <TollGate city />
      <mesh position={[670, -0.02, 20]} rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[80, 30]} />
        <meshStandardMaterial color="#5d6064" />
      </mesh>
      <group position={[TOLL_STOP, 0, 17]} rotation-y={Math.PI / 2}>
        <Hardtop id="toll" />
      </group>
    </>
  );
}
Object.assign(window, {
  bromoConvoy: convoyEye,
  bromoObstacle(kind: string) {
    const o = obstacles.filter((o) => o.kind === kind).at(8)!;
    const at = (u: number, v: number, y: number): Point => [
      o.x + u * Math.sin(o.yaw) + v * Math.cos(o.yaw),
      y,
      o.z + u * Math.cos(o.yaw) - v * Math.sin(o.yaw),
    ];
    return [at(-13, 2.5, 3.2), at(14, 0, 0.2)];
  },
  /** Plays the pony ride from this second. */
  bromoRide(t: number) {
    startRide();
    setTimeout(() => (horseRide.t = t), 2500);
  },
  bromoView(from: Point, to: Point) {
    // Outside Bromo the city is flat.
    eye = inBromo(from[0], from[2]) ? ground(from) : from;
    target = inBromo(to[0], to[2]) ? ground(to) : to;
    useGame.setState({ playerPos: eye, pendingTeleport: null });
  },
});
createRoot(document.getElementById("root")!).render(
  <Canvas shadows dpr={1} camera={{ fov: 58, near: 0.1, far: 28500 }}>
    <color attach="background" args={["#b8d5e8"]} />
    <fog attach="fog" args={["#b8d5e8", 1000, 21200]} />
    <SceneEnvironment outdoor />
    <Environment>
      <Lightformer intensity={1.6} position={[0, 12, 0]} scale={[24, 24, 1]} />
    </Environment>
    <SkyEnvironment />
    <Suspense fallback={null}>
      <Physics paused>
        <BromoScene />
        <Jeep />
        <Tap />
        <Guests />
      </Physics>
    </Suspense>
    <VehicleLightPool />
    <Camera />
  </Canvas>,
);
