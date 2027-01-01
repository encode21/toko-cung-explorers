// Free-camera stills of Bromo: window.bromoView([x, above ground, z], [x, above ground, z])
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Vector3, type Group } from "three";
import { craterLook, craterOrbit, craterPitch, createCraterGaze } from "@/game/bromo/crater-view";
import { vent } from "@/game/bromo/crater-relief";
import { useMouseDrive } from "@/game/player/useMouseDrive";
import { consumeTouchLook } from "@/game/player/touch-drive";
import { createRoot } from "react-dom/client";
import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { Physics } from "@react-three/rapier";
import BromoScene from "@/game/bromo/BromoScene";
import { elevation, inBromo, loadBromo } from "@/game/bromo/model";
import { SceneEnvironment } from "@/game/time/SceneEnvironment";
import { Rain } from "@/game/weather/Rain";
import { SkyEnvironment } from "@/game/world/SkyEnvironment";
import { convoy, convoyAt, convoyTravel } from "@/game/bromo/convoy";
import { tollCarAt, tollCars, tollTravel } from "@/game/bromo/toll-cars";
import { mobilityNow, useMobility } from "@/game/mobility/store";
import { TollGate } from "@/game/bromo/TollGate";
import { obstacles, rocks } from "@/game/bromo/track";
import { rockContact } from "@/game/bromo/rock-contact";
import { film, horseRide, startRide, touristAt } from "@/game/bromo/horse";
import { useBromoTrip } from "@/game/bromo/trip";
import { TOLL_STOP } from "@/game/bromo/toll";
import { BROMO_SEATS } from "@/game/bromo/places";
import { VehicleLightPool } from "@/game/traffic/VehicleLights";
import { benchSitPose, PLAYER_VISUAL_DROP } from "@/game/world/street-props";
import { Hardtop } from "@/game/bromo/Hardtop";
import { walkingDistance } from "@/game/player/walk-camera";
import { ExplorerAvatar } from "@/game/avatar/ExplorerAvatar";
import { avatarFromSeed } from "@/identity/avatar";
import { VEHICLE_DEFINITIONS, vehicleSeatAnchor } from "@/game/vehicles/definitions";
import { renderedVehicleMotion, renderedVehicles } from "@/game/vehicles/runtime";
import { connectionId } from "@/net/channel-store";
import { useGame } from "@/state/game-store";
import "@/styles.css";

type Point = [number, number, number];
declare const __BROMO_VIEWS__: Record<
  string,
  [Point | null, Point | number | null, string?, string?]
>;
const query = new URLSearchParams(location.search);
const name = query.get("view") ?? "";
const preset = Object.hasOwn(__BROMO_VIEWS__, name) ? __BROMO_VIEWS__[name] : undefined;
// Weather is read once on module load. A direct link to a tyre still needs the same query as QA.
if (preset?.[3] && !query.has("weather")) {
  query.set("weather", preset[3]);
  location.replace("?" + query);
}
if (preset && !query.has("worldTime")) window.sceneTime?.setWorldTime(preset[2] ?? "08:30");
const ground = ([x, y, z]: Point): Point => [x, elevation(x, z) + y, z];
let eye: Point = [-5600, 1263, -9640],
  target: Point = [-5540, 884, -5670];
const lookout = name === "tengok-kawah" || name === "menengadah";
const visitor: Point = [-5446, 0, -5713];
// Same input, orbit and head pose as walking, with a fixed stance at the safe side of the fence.
function Lookout() {
  useMouseDrive();
  const [x, y, z] = ground(visitor);
  const back = useMemo(() => new Vector3(x - vent.x, 0, z - vent.z).normalize(), [x, z]);
  const focus = useMemo(() => new Vector3(), []);
  const gaze = useMemo(createCraterGaze, []);
  const pitch = useRef(name === "menengadah" ? -0.8 : 1.13);
  useFrame(gaze.restore, -2);
  useFrame(({ camera }) => {
    const strength = craterLook(x, z);
    pitch.current = craterPitch(pitch.current + 0.0042 * consumeTouchLook().y, strength);
    const peek = craterOrbit(
      camera.position,
      focus.set(x, y + 1.25, z),
      back,
      pitch.current,
      walkingDistance(1),
      strength,
    );
    camera.lookAt(focus.addScaledVector(back, -peek));
    if (pitch.current < 0) camera.rotateX(-pitch.current);
    gaze.set(pitch.current, strength);
  }, -1);
  return (
    <group position={[x, y, z]} rotation-y={Math.atan2(-back.x, -back.z)}>
      <ExplorerAvatar config={avatarFromSeed("lookout")} sportPose={gaze.apply} />
    </group>
  );
}
function Camera() {
  useFrame(({ camera, gl }) => {
    if (!lookout && !useBromoTrip.getState().horse) {
      camera.position.set(...eye);
      camera.lookAt(...target);
    }
    Object.assign(window, {
      bromoDraw: { calls: gl.info.render.calls, triangles: gl.info.render.triangles },
    });
  });
  return null;
}
// Drive the same 30 m arc beside the sandy track at Pasir Berbisik in either weather.
const driving = query.has("jejak") || name.startsWith("jejak-");
const climbing = name === "kontak-batu";
const dusk = name === "jejak-senja";
const paint = dusk ? "#e5ab27" : "#3b7d4b";
function drivePose(t: number) {
  const speed = 10,
    radius = 36,
    end = -3.04;
  const yaw = end + ((3 - t) * speed) / radius;
  const x = -3830 + radius * (Math.cos(yaw) - Math.cos(end));
  const z = -5140 - radius * (Math.sin(yaw) - Math.sin(end));
  return { x, y: elevation(x, z), z, yaw, speed };
}
// Park with the front tyre on the first large stone in this signed section.
function rockView() {
  const [rx, rz] = rocks.find(([, z, w]) => w > 1 && z < -4500)!;
  const [side, , axle] = VEHICLE_DEFINITIONS["bromo-jeep"].wheels[3]!;
  const yaw = obstacles.find((o) => o.kind === "rocks" && Math.hypot(o.x - rx, o.z - rz) < 10)!.yaw,
    s = Math.sin(yaw),
    c = Math.cos(yaw);
  const x = rx - axle * s - side * c;
  const z = rz - axle * c + side * s;
  const contact = rockContact("bromo-jeep", { x, z, yaw });
  if (!contact) throw new Error("Jip tidak menyentuh batu.");
  renderedVehicles.set("qa", { x, y: contact.y, z, yaw, speed: 0 });
  renderedVehicleMotion.set("qa", { ...contact, lift: 0, steer: 0 });
  eye = [x + 6 * c + 3 * s, contact.y + 1.2, z - 6 * s + 3 * c];
  target = [x + 0.65 * s, contact.y + 0.92, z + 0.65 * c];
  useGame.setState({ playerPos: [x, contact.y + 0.83, z] });
}
// Other stills keep the full rental jeep steering left beside the Jemplang post.
function Jeep() {
  const jeep = useRef<Group>(null);
  const time = useRef(0);
  useFrame(({ setFrameloop }, delta) => {
    if (climbing && jeep.current) {
      const p = renderedVehicles.get("qa")!;
      const m = renderedVehicleMotion.get("qa")!;
      jeep.current.position.set(p.x, p.y, p.z);
      jeep.current.rotation.set(m.pitch ?? 0, p.yaw, m.roll, "YXZ");
    }
    if (!driving || !jeep.current) return;
    time.current = Math.min(3, time.current + Math.min(delta, 0.08));
    const p = drivePose(time.current);
    renderedVehicles.set("qa", p);
    jeep.current.position.set(p.x, p.y, p.z);
    jeep.current.rotation.set(-0.02, p.yaw, 0, "YXZ");
    eye = dusk
      ? [p.x + 3.7, p.y + 2.9, p.z + 5.6]
      : [p.x - 10 * Math.sin(p.yaw), p.y + 4.7, p.z - 10 * Math.cos(p.yaw)];
    target = [p.x, p.y + (dusk ? 1 : 0.25), p.z];
    useGame.setState({ playerPos: [p.x, p.y, p.z] });
    // Freeze after rendering so slow screenshots see the same turn and moving wheels.
    if (time.current === 3)
      requestAnimationFrame(() => {
        setFrameloop("never");
        Object.assign(window, { bromoTrackReady: true });
      });
  }, -1);
  return (
    <group ref={jeep} position={ground([-8480, 0, -1775])}>
      <Hardtop id="qa" color={driving || climbing ? paint : undefined} />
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
if (driving) {
  const pose = drivePose(0);
  renderedVehicles.set("qa", pose);
  renderedVehicleMotion.set("qa", { lift: 0, roll: 0, steer: 0.08 });
  useGame.setState({ playerPos: [pose.x, pose.y, pose.z] });
  useMobility.setState({
    vehicles: [
      {
        id: "qa",
        model: "bromo-jeep",
        color: paint,
        pose,
        revision: 1,
        occupants: [{ connectionId, seat: 0, status: "active" }],
      },
    ],
  });
}
/** Stand beside the convoy jeep that is closest to the savanna bend. */
function convoyEye(): [Point, Point] {
  const spots = convoy.map((jeep) =>
    convoyAt(convoyTravel(jeep, mobilityNow() / 1000 + 3), jeep.bay),
  );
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
/** Stand ahead of the toll car that will be closest to `z` when the still is taken. */
function tollEye(z: number): [Point, Point] {
  const spots = tollCars.map((c) =>
    tollCarAt(tollTravel(c, mobilityNow() / 1000 + 5), c.inner, c.bay),
  );
  const p = spots.reduce((a, b) => (Math.abs(a.z - z) < Math.abs(b.z - z) ? a : b));
  const at = (ahead: number, side: number, up: number): Point => [
    p.x + ahead * Math.sin(p.yaw) + side * Math.cos(p.yaw),
    up,
    p.z + ahead * Math.cos(p.yaw) - side * Math.sin(p.yaw),
  ];
  return [at(16, 3.4, 3), at(0, 0, 0.8)];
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
      <TollGate booth="cawang" />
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
const qa = {
  bromoConvoy: convoyEye,
  bromoObstacle(kind: string): [Point, Point] {
    const o = obstacles.filter((o) => o.kind === kind).at(8)!;
    const at = (u: number, v: number, y: number): Point => [
      o.x + u * Math.sin(o.yaw) + v * Math.cos(o.yaw),
      y,
      o.z + u * Math.cos(o.yaw) - v * Math.sin(o.yaw),
    ];
    return [at(-13, 2.5, 3.2), at(14, 0, 0.2)];
  },
  /** Begin at the same point as a completed payment, without sending an order. */
  bromoRide(t: number, downhill = false) {
    startRide(downhill);
    horseRide.t = t;
    const { pony, eye: from, look } = film(t, downhill);
    horseRide.pony = pony;
    eye = from;
    target = look;
    useGame.setState({ playerPos: [pony.x, pony.y + 1.75, pony.z], pendingTeleport: null });
  },
  bromoView(from: Point, to: Point) {
    // Outside Bromo the city is flat.
    eye = inBromo(from[0], from[2]) ? ground(from) : from;
    target = inBromo(to[0], to[2]) ? ground(to) : to;
    useGame.setState({ playerPos: eye, pendingTeleport: null });
  },
};
Object.assign(window, qa);
if (preset && !driving) {
  const [from, to] = preset;
  if (lookout) useGame.setState({ playerPos: ground(visitor), pendingTeleport: null });
  else if (name === "kuda-wisata") {
    const { x, z, yaw } = touristAt(0, mobilityNow() / 1000 + 3);
    qa.bromoView([x + 6 * Math.cos(yaw), 1.7, z - 6 * Math.sin(yaw)], [x, 1.35, z]);
  } else if (climbing) rockView();
  else if (typeof to === "number") qa.bromoRide(to, name.startsWith("kuda-turun"));
  else if (from && to) qa.bromoView(from, to);
  else if (name.startsWith("mobil-")) qa.bromoView(...tollEye(name === "mobil-tol" ? 2800 : 900));
  else qa.bromoView(...(name === "konvoi" ? convoyEye() : qa.bromoObstacle(name)));
}
createRoot(document.getElementById("root")!).render(
  <Canvas className="world-viewport" shadows dpr={1} camera={{ fov: 58, near: 0.1, far: 28500 }}>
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
        {lookout && <Lookout />}
        <Jeep />
        <Tap />
        <Guests />
      </Physics>
    </Suspense>
    <VehicleLightPool />
    <Camera />
    {driving && <Rain />}
  </Canvas>,
);
