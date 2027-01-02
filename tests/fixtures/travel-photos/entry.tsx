/** @jsxImportSource @/game/jsx */
// Postcards for the travel loader: ?place=gang&eye=x,y,z&at=x,y,z&koko=side,distance,ground
import { Suspense } from "react";
import { createRoot } from "react-dom/client";
import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { Physics } from "@react-three/rapier";
import type { Object3D } from "three";
import { LodAvatar } from "@/game/npc/LodAvatar";
import AirportScene from "@/game/airport/AirportScene";
import { MANDALIKA_VIEW } from "@/game/mandalika/model";
import MandalikaScene from "@/game/mandalika/MandalikaScene";
import BromoScene from "@/game/bromo/BromoScene";
import { TouringScene } from "@/game/touring/TouringScene";
import { nearPakis } from "@/game/touring/pakis-world";
import { roadLevel } from "@/game/touring/model";
import { Battleground } from "@/game/arena/Battleground";
import { CawangBase } from "@/game/arena/CawangBase";
import { elevation, loadBromo } from "@/game/bromo/model";
import { MountainScene } from "@/game/mountain/MountainScene";
import { ClubScene } from "@/game/club/ClubScene";
import { useClub } from "@/game/club/store";
import { DungeonScene } from "@/game/dungeon/DungeonScene";
import { useDungeon } from "@/game/dungeon/store";
import { GarageScene } from "@/game/garasi/GarageScene";
import { GarageSession } from "@/game/garasi/garage-session";
import { parkRow } from "@/game/garasi/garage-floor";
import { GangScene } from "@/game/gang/GangScene";
import { useGang } from "@/game/gang/store";
import { ShowroomInterior } from "@/game/showroom/ShowroomInterior";
import { MOTOR_VENUE, NIAGA_VENUE } from "@/game/showroom/layout";
import { ALL_SITES } from "@/game/venues/layout";
import HallInterior from "@/game/entertainment/HallInterior";
import { HALLS } from "@/game/entertainment/layout";
import VenueScene from "@/game/venues/VenueScene";
import { WarungScene } from "@/game/warung/WarungScene";
import { useWarung } from "@/game/warung/store";
import { OutdoorNeighborhood } from "@/game/world/OutdoorNeighborhood";
import { TokoCung } from "@/game/world/TokoCung";
import { SkyEnvironment } from "@/game/world/SkyEnvironment";
import { SceneEnvironment } from "@/game/time/SceneEnvironment";
import { Snowfall } from "@/game/weather/Snowfall";
import { useGame } from "@/state/game-store";
import { useMobility } from "@/game/mobility/store";
import { useRoadside } from "@/game/touring/roadside/store";
import { workshops } from "@/game/touring/roadside/places";
import { tyrePlace, tyrePose } from "@/game/touring/roadside/tyre-work";
import { renderedVehicles } from "@/game/vehicles/runtime";
import { VehicleModel } from "@/game/traffic/VehicleModel";
import { startGangFixture } from "../obby/gang";
import { createSnapshot } from "../warung/data";
import "@/styles.css";

const query = new URLSearchParams(location.search);
const place = query.get("place") ?? "kota";
const numbers = (key: string) => (query.get(key) ?? "0,0,0").split(",").map(Number);
const eye = numbers("eye") as [number, number, number],
  at = numbers("at") as [number, number, number];
const [side, distance, ground] = numbers("koko") as [number, number, number];
const site = ALL_SITES.find((s) => s.key === place);
const outdoors =
  [
    "kota",
    "grosir",
    "gang",
    "bromo",
    "mandalika",
    "bandara",
    "gunung",
    "cawang",
    "touring",
  ].includes(place) ||
  (!!site && !site.indoor);
if (place === "bromo" || place === "touring") await loadBromo();
window.sceneTime?.setWorldTime("09:30");
useGame.setState({ playerPos: [at[0], ground + 0.83, at[2]], overlay: "none" });
if (place === "gang") {
  startGangFixture();
  const data = useGang.getState().data!;
  const shop = (id: number, name: string, level: number, levelName: string) => ({
    id,
    name,
    level,
    levelName,
    lot: null,
    open: true,
  });
  data.houses[0] = {
    ...data.houses[0]!,
    ownerId: "a",
    warung: shop(37, "Warung Sari", 2, "Warung Sembako"),
  };
  data.houses[1] = { ...data.houses[1]!, ownerId: "b", warung: shop(38, "Toko Berkah", 3, "Toko") };
  useGang.setState({ data: { ...data } });
}
if (place === "warung") {
  const data = createSnapshot("waiting");
  data.warung!.id = 32; // Slot 0: the room at WARUNG_ORIGIN.
  useWarung.setState({ data, inside: { ...data.warung!, ownerName: "Sari" } });
}
if (place === "klub") useClub.setState({ inside: true });
if (place === "misi")
  useDungeon.setState({
    data: {
      config: { version: 2, assets: {}, objectives: [], easterEggs: [] },
      instance: { realm: "qa", status: "ACTIVE", found: [], progress: [], members: [] },
    } as never,
  });

// ?clock=6245 shows the incidents of that server second.
if (query.has("clock"))
  useMobility.setState({
    serverTime: Number(query.get("clock")) * 1000,
    confirmedAt: performance.now(),
  });
// ?service=main-62,0,1 parks a car at that tambal ban, its people work on those wheels and so does a guest.
const [shopId, ...punctures] = (query.get("service") ?? "").split(",");
const shop = workshops.find((w) => w.id === shopId);
const parkedCar = shop && {
  x: shop.p[0] + 4.4 * Math.sin(shop.yaw),
  y:
    roadLevel(shop.p[0] + 4.4 * Math.sin(shop.yaw), shop.p[2] + 4.4 * Math.cos(shop.yaw)) ??
    shop.p[1],
  z: shop.p[2] + 4.4 * Math.cos(shop.yaw),
  yaw: shop.yaw + Math.PI / 2,
  speed: 0,
};
if (shop && parkedCar) {
  renderedVehicles.set("qa-car", parkedCar);
  useRoadside.setState({
    service: {
      shop: shop.id,
      id: "qa-car",
      model: "sedan",
      pose: parkedCar,
      tyres: punctures.map(Number),
    },
  });
}
function Guest() {
  const p = parkedCar!;
  const { hub, spot } = tyrePlace("sedan", p, 0, [p.x, p.y, p.z]);
  const pose = () => tyrePose(hub, { x: spot[0], z: spot[2] }, p.y, performance.now() / 1000);
  return (
    <>
      <group position={[p.x, p.y, p.z]} rotation-y={p.yaw}>
        <VehicleModel kind="sedan" />
      </group>
      <group
        position={[spot[0], p.y, spot[2]]}
        rotation-y={Math.atan2(hub[0] - spot[0], hub[2] - spot[2])}
      >
        <LodAvatar avatarId="npc-pedestrian-1" bodyAction={pose} />
      </group>
    </>
  );
}

const session = new GarageSession(() => undefined);
const garage = parkRow(
  (["cung-supra", "cung-mini", "cung-taycan"] as const).map((model, i) => ({
    id: model,
    model,
    name: model,
    category: "",
    color: ["#d8432f", "#e2a33a", "#3d7fb8"][i]!,
  })),
  4,
);

function Scene() {
  const hall = HALLS.find((h) => h.kind === place);
  if (hall) return <HallInterior hall={hall} />;
  if (site) return <VenueScene site={site} />;
  if (place === "gang") return <GangScene />;
  if (place === "warung") return <WarungScene />;
  if (place === "bromo") return <BromoScene />;
  if (place === "touring") return <TouringScene />;
  if (place === "kaldera") return <Battleground gun={false} size={2} stage={3} dungeon />;
  if (place === "cawang") return <CawangBase />;
  if (place === "mandalika") return <MandalikaScene />;
  if (place === "bandara") return <AirportScene />;
  if (place === "gunung") return <MountainScene />;
  if (place === "klub") return <ClubScene />;
  if (place === "misi") return <DungeonScene />;
  if (place === "showroom") return <ShowroomInterior venue={MOTOR_VENUE} />;
  if (place === "niaga") return <ShowroomInterior venue={NIAGA_VENUE} />;
  if (place === "garasi")
    return (
      <GarageScene
        cars={garage}
        capacity={4}
        session={session}
        owner="Koko Cung"
        showExit={false}
      />
    );
  return (
    <>
      <OutdoorNeighborhood />
      <TokoCung />
    </>
  );
}
// Bromo heights are given above the ground.
const level = (p: number[]) =>
  place === "bromo" || (place === "touring" && nearPakis(p[0]!, p[2]!) && p[0]! < 0)
    ? elevation(p[0]!, p[2]!)
    : place === "touring"
      ? (roadLevel(p[0]!, p[2]!) ?? 0)
      : 0;
const yaw = Math.atan2(at[0] - eye[0], at[2] - eye[2]);
// Hold the greeting; the Wave clip would be over before the photo is taken.
const wave = (scene: Object3D) => {
  scene.getObjectByName("LeftUpperArm")?.rotation.set(0, 0, 2.3);
  scene.getObjectByName("LeftLowerArm")?.rotation.set(0, 0, 0.35);
};
function Shot() {
  useFrame(({ camera, gl, scene }) => {
    camera.position.set(eye[0], eye[1] + level(eye), eye[2]);
    camera.lookAt(at[0], at[1] + level(at), at[2]);
    Object.assign(window, {
      photoDraw: { triangles: gl.info.render.triangles },
      three: { gl, scene, camera },
    });
  });
  // Close to the lens, waving, like the original Toko Cung postcard.
  const x = eye[0] + distance * Math.sin(yaw) - side * Math.cos(yaw),
    z = eye[2] + distance * Math.cos(yaw) + side * Math.sin(yaw);
  return distance ? (
    <group position={[x, ground + level([x, 0, z]), z]} rotation-y={yaw + Math.PI}>
      <LodAvatar avatarId="npc_daily_cung" sportPose={wave} />
    </group>
  ) : null;
}
const far = place === "bromo" ? 28500 : place === "mandalika" ? MANDALIKA_VIEW.far : 2600;
const SKY = "#b9d8ef";
createRoot(document.getElementById("root")!).render(
  <Canvas
    shadows
    dpr={1}
    style={{ width: 1000, height: 750 }}
    camera={{ fov: Number(query.get("fov") ?? 50), near: 0.1, far }}
  >
    <color attach="background" args={[SKY]} />
    <fog attach="fog" args={[SKY, far * 0.05, far * 0.8]} />
    {!["klub", "misi", "kaldera"].includes(place) && <SceneEnvironment outdoor={outdoors} />}
    <Environment>
      <Lightformer intensity={1.6} position={[0, 12, 0]} scale={[24, 24, 1]} />
      <Lightformer
        intensity={0.9}
        color="#bcdcf5"
        position={[-14, 4, -6]}
        rotation-y={Math.PI / 2}
        scale={[30, 6, 1]}
      />
    </Environment>
    {outdoors && <SkyEnvironment />}
    {["kota", "grosir", "gang"].includes(place) && <Snowfall />}
    <Suspense fallback={null}>
      <Physics paused>
        <Scene />
        {parkedCar && <Guest />}
      </Physics>
    </Suspense>
    <Suspense fallback={null}>
      <Shot />
    </Suspense>
  </Canvas>,
);
