/** @jsxImportSource @/game/jsx */
import { Suspense, useLayoutEffect } from "react";
import { createRoot } from "react-dom/client";
import { Canvas, useThree, useFrame } from "@react-three/fiber";
import { Physics, useRapier } from "@react-three/rapier";
import { useGame } from "@/state/game-store";
import { Jakarta, PlayAreaWalls } from "@/game/world/JakartaScene";
import { RoadNetwork } from "@/game/world/RoadNetwork";
import { trafficVehicles } from "@/game/traffic/traffic-runtime";
import { useMobility } from "@/game/mobility/store";
import { TouringScene } from "@/game/touring/TouringScene";
import { parkingCamera } from "@/game/touring/parking";
import { PhotoCameraPanel } from "@/ui/hud/PhotoCameraPanel";
import { PhotoCapture } from "@/game/photo/PhotoCapture";
import { usePhoto } from "@/game/photo/photo-store";
import { useHud } from "@/state/hud-store";
import { paths, restAreas, type Route } from "@/game/touring/model";
import { SkyEnvironment } from "@/game/world/SkyEnvironment";
import { Rain } from "@/game/weather/Rain";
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
function Convoy({ park, hill }: { park: number; hill: number }) {
  const refs = useRef<(Group | null)[]>([]);
  const poses = useRef(
    hill
      ? [sample(hill), sample(hill + 4), sample(hill + 8)]
      : [sample(370), sample(369), sample(368)],
  );
  useLayoutEffect(() => {
    if (!park) return;
    const {
      spawn: [x, y, z],
      yaw,
    } = restAreas[park]!;
    poses.current.forEach((p, i) =>
      Object.assign(p, {
        x: x + (i ? 3 * Math.cos(yaw) + (8 * i - 2) * Math.sin(yaw) : 0),
        y: y - 0.83,
        z: z + (i ? -3 * Math.sin(yaw) + (8 * i - 2) * Math.cos(yaw) : 0),
        speed: 0,
        yaw: yaw + Math.PI / 2,
      }),
    );
  }, [park]);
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
      group.rotation.set(park ? 0 : -0.08, p.yaw, 0, "YXZ");
    });
    const p = poses.current[0]!;
    renderedVehicles.set(ride.id, p);
    if (shot) panoramaCamera(camera, p, shot, poses.current, false);
    if (useHud.getState().parkingPhoto) {
      const photo = usePhoto.getState();
      if (parkingCamera(camera, p.x, p.z, photo.yaw, photo.pitch, photo.zoom) && !photo.ready)
        usePhoto.setState({ ready: true });
    }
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
function GateCheck() {
  const { world, rapier, step } = useRapier();
  useLayoutEffect(() => {
    Object.assign(window, {
      restClearance: (i: number) => {
        step(1 / 60);
        const {
          center: [x, y, z],
          yaw,
        } = restAreas[i]!;
        const c = Math.cos(yaw),
          s = Math.sin(yaw);
        function across(u: number, v: number, length: number) {
          return (
            world.castShape(
              { x: x + u * c + v * s, y: y + 0.85, z: z - u * s + v * c },
              { x: 0, y: 0, z: 0, w: 1 },
              { x: c, y: 0, z: -s },
              new rapier.Capsule(0.45, 0.38),
              0,
              length,
              true,
              undefined,
              undefined,
              undefined,
              undefined,
              (collider) => !(collider.parent()?.userData as { rampDeck?: boolean })?.rampDeck,
            )?.time_of_impact ?? null
          );
        }
        const edge = i === 3 ? 36.65 : 18.9;
        return {
          bench: across(22, 9, 2),
          post: across(21, 2.4, 2),
          lamp: across(23, -11.7, 2),
          rail: across(25, i === 3 ? 5 : 0, 3),
          pier: i === 3 ? across(25, 0, 55) : null,
          entrance: across(6, 0, 13),
          shelter: across(19, 0, 1.2),
          seat: across(19, 0, 4),
          left: across(26, -edge, 1.6),
          right: across(26, edge, 1.6),
        };
      },
      clearance: (i: number) => {
        step(1 / 60);
        const s = segments[i]!;
        const [x, y, z] = pointAt(s, 0, 0.5);
        const ray = (a: number, b: number, n: number) =>
          world.castRay(
            new rapier.Ray(
              { x: x + a, y: y + 0.54, z: z + b },
              { x: (s.dz / s.len) * n, y: 0, z: (-s.dx / s.len) * n },
            ),
            10,
            true,
          )?.timeOfImpact;
        if (i) return [-1, 1].map((side) => ray(0, 0, side));
        const hits = [];
        for (let dx = -5; dx <= 5; dx += 0.5) {
          const hit = world.castRay(
            new rapier.Ray({ x: x + dx, y: 0.56, z: 850.1 }, { x: 0, y: 0, z: 1 }),
            45,
            true,
          );
          if (hit) hits.push([dx, hit.timeOfImpact, hit.collider.parent()?.userData]);
        }
        return hits;
      },
    });
  }, [world, rapier, step]);
  return null;
}
function View() {
  const [gate, setGate] = useState(false);
  const [show, setShow] = useState(false);
  const [hill, setHill] = useState(0);
  const [park, setPark] = useState(0);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  useLayoutEffect(() => {
    function move(route: Route, i: number, angle = 0, height = 0) {
      setGate(route === "main" && i === 0);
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
      launch: (follow = false) => {
        const boat = scene.getObjectByName("PatenggangLaunch")!;
        const { x, z } = boat.position;
        if (follow) {
          camera.position.set(x - 12, 279.8, z - 8);
          camera.lookAt(x, 275, z);
        }
        const hull = boat.children.find((child) => child.getObjectByName("BowSpray"))!;
        return [x, z, hull.position.y, hull.rotation.x, hull.rotation.z];
      },
      lakeside: () => {
        move("main", 1214);
        camera.position.set(-1999.6, 277.72, 8360);
        camera.lookAt(-1948, 271.7, 8365);
      },
      estate: (index: number, drone = false, angle = 0, rise = 0) => {
        const p = sample(index);
        setHill(index);
        setShow(true);
        useGame.setState({ playerPos: [p.x, p.y + 0.83, p.z] });
        const a = p.yaw + angle;
        const r = drone ? 25 : 4.8;
        const side = drone ? 5 : 0;
        camera.position.set(
          p.x - Math.sin(a) * r + side * Math.cos(a),
          p.y + (drone ? 14 : 2.15) + rise,
          p.z - Math.cos(a) * r - side * Math.sin(a),
        );
        const angleView = a + (drone ? 0.32 : 0.074);
        camera.lookAt(
          camera.position.x + Math.sin(angleView) * 10,
          camera.position.y - (drone ? 1.48 : 0.93),
          camera.position.z + Math.cos(angleView) * 10,
        );
      },
      traffic: () =>
        Array.from(trafficVehicles.entries()).filter(([id]) => id.startsWith("touring-")),
      nearTraffic: () => {
        const [x, , z] = useGame.getState().playerPos;
        return Array.from(trafficVehicles.entries()).some(
          ([id, v]) => id.startsWith("touring-") && Math.hypot(v.x - x, v.z - z) < 24,
        );
      },
      schedule: () =>
        useMobility.setState({ serverTime: 1800000221000, confirmedAt: performance.now() }),
      park: (index: number) => {
        const { spawn } = restAreas[index]!;
        useGame.setState({ playerPos: spawn });
        setShow(true);
        setPark(index);
      },
      convoy: () => {
        setPark(0);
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
  if (gate)
    return (
      <Suspense fallback={null}>
        <Jakarta />
        <RoadNetwork />
        <PlayAreaWalls />
      </Suspense>
    );
  return show ? (
    <Suspense fallback={null}>
      <Convoy key={hill || park} park={park} hill={hill} />
    </Suspense>
  ) : null;
}
function Panel() {
  const [active, setActive] = useState(false);
  useLayoutEffect(() => {
    Object.assign(window, { showPanel: () => setActive(true) });
  }, []);
  const camera = useHud((s) => s.sheet === "camera");
  if (camera) return <PhotoCameraPanel passenger />;
  return active ? <TouringPanorama vehicle={ride} /> : null;
}
createRoot(document.getElementById("root")!).render(
  <>
    <Canvas shadows dpr={1} camera={{ fov: 58, near: 0.1, far: 460 }}>
      <color attach="background" args={["#bbcfdf"]} />
      <fog attach="fog" args={["#c5d7df", 65, 350]} />
      <SceneEnvironment outdoor area="kota" view={{ fogNear: 96, fogFar: 354 }} />
      <SkyEnvironment />
      <Rain />
      <PhotoCapture />
      <Suspense fallback={null}>
        <Physics paused>
          <View />
          <GateCheck />
          <TouringScene />
        </Physics>
      </Suspense>
    </Canvas>
    <Panel />
  </>,
);
