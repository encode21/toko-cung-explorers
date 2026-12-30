/** @jsxImportSource @/game/jsx */
import { Suspense, useLayoutEffect } from "react";
import { createRoot } from "react-dom/client";
import { Canvas, useThree, useFrame } from "@react-three/fiber";
import { Physics } from "@react-three/rapier";
import { useGame } from "@/state/game-store";
import { TouringScene } from "@/game/touring/TouringScene";
import { paths, type Route } from "@/game/touring/model";
import { SkyEnvironment } from "@/game/world/SkyEnvironment";
import { SceneEnvironment } from "@/game/time/SceneEnvironment";

import { LodAvatar } from "@/game/npc/LodAvatar";
import { vehicleSeatAnchor } from "@/game/vehicles/definitions";
import { VehicleModel } from "@/game/traffic/VehicleModel";
import { TouringPanorama } from "@/ui/hud/TouringPanorama";
import { usePanorama, panoramaCamera, followLane } from "@/game/touring/panorama";
import { nearest, segments, pointAt } from "@/game/touring/model";
import { advanceRide, type RideVehicle } from "@/game/vehicles/model";
import { vehiclePerformance } from "@/game/vehicles/performance";
import { renderedVehicles } from "@/game/vehicles/runtime";
import { useRef, useState } from "react";
import type { Group } from "three";
import "@/ui/game-ui/game-ui.css";

const sample = (i: number) => {
  const s = segments[i]!;
  const [x, y, z] = pointAt(s, 2.4);
  return { x, y, z, yaw: Math.atan2(s.dx, s.dz), speed: 8 };
};
const ride: RideVehicle = {
  id: "fixture",
  model: "sport-bike",
  color: "#bbbbbb",
  revision: 0,
  occupants: [],
  pose: sample(370),
  personal: true,
};

function Rider({ kind }: { kind: "sport-bike" | "motorcycle" }) {
  const speed = useRef(0);
  const anim = useRef<"RideBike">("RideBike");
  const anchor = vehicleSeatAnchor(kind, { x: 0, z: 0, yaw: 0 });
  return (
    <group position={[anchor.x, anchor.y - 0.83, anchor.z]}>
      <LodAvatar
        avatarId={kind === "sport-bike" ? "npc-shopper-1" : "npc-pedestrian-2"}
        speed={speed}
        animation={anim}
        groundToWorld={false}
      />
    </group>
  );
}
function Convoy() {
  const refs = useRef<(Group | null)[]>([]);
  const poses = useRef([sample(370), sample(369), sample(368)]);
  const spec = vehiclePerformance("sport-bike");
  useFrame(({ camera }, dt) => {
    const shot = usePanorama.getState().shot;
    poses.current.forEach((p, i) => {
      if (shot) {
        const auto = followLane(p, 1, true, spec.sportHandling);
        if (auto) {
          Object.assign(
            p,
            advanceRide(
              p,
              { steer: auto.steer, throttle: (auto.speed * 3.6) / spec.topKmh, brake: false },
              dt,
              false,
              true,
              spec,
            ),
          );
          p.y = nearest(p.x, p.z)!.y;
        }
      }
      const group = refs.current[i];
      if (!group) return;
      group.position.set(p.x, p.y, p.z);
      group.rotation.set(-0.08, p.yaw, 0, "YXZ");
    });
    const p = poses.current[0]!;
    renderedVehicles.set(ride.id, p);
    if (shot) panoramaCamera(camera, p, shot, poses.current, false);
  });
  return (
    <>
      {(["sport-bike", "family-mpv", "motorcycle"] as const).map((kind, i) => (
        <group
          ref={(el) => {
            refs.current[i] = el;
          }}
          key={kind}
        >
          <VehicleModel kind={kind} color="#bb4231" />
          {kind !== "family-mpv" && <Rider kind={kind} />}
        </group>
      ))}
    </>
  );
}
function View() {
  const [show, setShow] = useState(false);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  useLayoutEffect(() => {
    function move(route: Route, i: number, angle = 0, height = 0) {
      const list = paths[route],
        [x, y, z] = list[i]!,
        [u, v, w] = list[i + 1]!;
      const yaw = Math.atan2(u - x, w - z) + angle;
      useGame.setState({ playerPos: [x, y + 0.83, z] });
      camera.position.set(x, y + 2.6 + height, z);
      camera.lookAt(
        x + 10 * Math.sin(yaw),
        y + 1.15 + (height ? height - 2.7 : ((v - y) * 10) / Math.hypot(u - x, w - z)),
        z + 10 * Math.cos(yaw),
      );
    }
    Object.assign(window, {
      move,
      convoy: () => {
        setShow(true);
        const p = sample(370);
        camera.position.set(p.x + 6 * Math.sin(p.yaw) + 1, p.y + 1.85, p.z + 6 * Math.cos(p.yaw));
        camera.lookAt(p.x, p.y + 1, p.z);
      },
      rear: () => {
        const p = sample(368);
        camera.position.set(p.x - 4 * Math.sin(p.yaw) + 0.8, p.y + 1.4, p.z - 4 * Math.cos(p.yaw));
        camera.lookAt(p.x, p.y + 0.9, p.z);
      },
      lights: () =>
        (scene.getObjectByName("VehicleLensGlow") as import("three").InstancedMesh)?.count,
      ready: (name: string) => !!scene.getObjectByName(name),
    });
    move("main", 369);
  }, [camera, scene]);
  return show ? (
    <Suspense fallback={null}>
      <Convoy />
    </Suspense>
  ) : null;
}
function Panel() {
  const [active, setActive] = useState(false);
  useLayoutEffect(() => {
    Object.assign(window, { showPanel: () => setActive(true) });
  }, []);
  return active ? <TouringPanorama vehicle={ride} /> : null;
}
createRoot(document.getElementById("root")!).render(
  <>
    <Canvas shadows dpr={1} camera={{ fov: 63, near: 0.12, far: 2000 }}>
      <color attach="background" args={["#bbcfdf"]} />
      <fog attach="fog" args={["#c5d7df", 65, 350]} />
      <SceneEnvironment outdoor />
      <SkyEnvironment />
      <Suspense fallback={null}>
        <Physics paused>
          <TouringScene />
        </Physics>
      </Suspense>
      <View />
    </Canvas>
    <Panel />
  </>,
);
