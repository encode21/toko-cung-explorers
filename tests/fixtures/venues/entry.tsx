import { WorldMap } from "@/ui/minimap/WorldMap";
import { useGang } from "@/game/gang/store";
import type { GangData } from "@/game/gang/model";
import { GameModal } from "@/ui/game-ui/GamePanel";
import { MountainHud } from "@/ui/hud/MountainHud";
import { boardHelicopter, landHelicopter, useMountain } from "@/game/mountain/store";
import { CITY_HELIPAD, MOUNTAIN_HELIPAD, type WorldLocation } from "@/game/mountain/model";
import { useWarung } from "@/game/warung/store";
import { BusTravelPanel } from "@/ui/hud/BusTravelPanel";
import { syncBusService } from "@/game/world/bus-service";
import { openBusMenu } from "@/game/world/halte-actions";
import { brtStop } from "@/game/world/transjakarta";
import { useBusRide, tickBusRide, skipBusRide } from "@/game/world/bus-ride";
import { CityMap } from "@/ui/minimap/CityMap";
import { Monas } from "@/game/venues/Monas";
import { monasStop } from "@/game/venues/monas-lift";
import { MonasLift } from "@/ui/hud/MonasLift";
import { useMobility } from "@/game/mobility/store";
import { BUILDING_LOTS } from "@/game/world/outdoor-layout";
import { BuildingLot } from "@/game/world/BuildingLot";
import { StreetFurniture } from "@/game/world/props/StreetFurniture";
import { RoadNetwork } from "@/game/world/RoadNetwork";
import { GroundShadows } from "@/game/world/GroundShadows";
import { VenueFronts } from "@/game/venues/VenueFronts";
import { PlayerVehicles } from "@/game/vehicles/PlayerVehicles";
import { setCarIgnition } from "@/game/vehicles/car-controls";
import { renderedVehicles, useVehicleInput } from "@/game/vehicles/runtime";
import { ServiceBays } from "@/game/vehicles/ServiceBays";
import { syncDamage, useDents } from "@/game/vehicles/damage";
import { workshopCamera, useWorkshop } from "@/game/vehicles/workshop";
import { WorkshopHud } from "@/ui/hud/WorkshopHud";
import { SHOWROOM_VENUES } from "@/game/showroom/layout";
import { AmbientMusic } from "@/game/audio/AmbientMusic";
import { worldAudioAudible, audioAudible } from "@/game/audio/audio-manager";
import { resumeAudioContext } from "@/game/audio/audio-context";
import { Rain } from "@/game/weather/Rain";
import { WORKSHOPS, MONAS, inMonasMuseum } from "@/game/world/expansion-plan";
import { Model } from "@/game/world/Model";
import { useSceneTravel } from "@/game/engine/use-scene-travel";
import {
  useTravelScene,
  useLoader,
  sceneReleased,
  markLocationReady,
  sceneRendered,
} from "@/ui/hud/travel-loader";
import { createRoot } from "react-dom/client";
import { Suspense } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Physics, useRapier } from "@react-three/rapier";
import { GarasiPanel } from "@/ui/hud/GarasiPanel";
import { VehicleCollectionScreen } from "@/ui/hud/VehicleCollectionScreen";
import { useGarasi } from "@/game/garasi/store";
import { useGame } from "@/state/game-store";
import { useNet } from "@/net/net-store";
import { useChannels } from "@/net/channel-store";
import { useControls } from "@/game/player/control-state";
import { contextActions } from "@/game/interactions/context-action";
import { buildingWalkSpeed } from "@/game/interactions/building-walk";
import { Vector3 } from "three";
import { SpendingNotice } from "@/ui/hud/SpendingNotice";
import { showSpending } from "@/state/spending";
import { receiveTicket } from "@/game/traffic/police";
import { useVisit, arrive, recoverVisit } from "@/game/venues/store";
import { VenueHud } from "@/ui/hud/VenueHud";
import { ActionDock } from "@/ui/hud/ActionDock";
import "@/ui/hud/mobile-controls.css";
import VenueScene from "@/game/venues/VenueScene";
import { basketballCamera } from "@/game/venues/basketball-motion";
import { SITES, racketCamera, venueWalkTarget, type ALL_SITES } from "@/game/venues/layout";
import { GBK_ARENAS } from "@/game/world/gbk-layout";
import { sportMessage, useSports } from "@/game/venues/sports";
import { footballCamera } from "@/game/venues/football-motion";
import { connectionId } from "@/net/channel-store";
import { newMatch, step } from "../../../relay/sports.mjs";
import type { VenueWindow } from "./client";
import "@/styles.css";
import "@/ui/hud/showroom-panel.css";
import "@/ui/hud/travel-loader.css";

const fixture = window as VenueWindow;
const cars = Array.from({ length: 16 }, (_, i) => ({
  id: "test-" + i,
  name: "Mobil " + (i + 1),
  model: "car",
  color: "#35748c",
}));
// The garage may receive the original catalog even after the client has replaced the car.
const legacyMcLaren = {
  id: "cung-velocity",
  name: "Velocity R",
  color: "#75d922",
  price: 2500000,
} as const;
useGarasi.setState({
  busy: true,
  data: {
    catalog: { car: cars, showroom: [legacyMcLaren], paint: [], jacket: [], helmet: [] },
    garasi: {
      motor: null,
      cash: 0,
      spotName: "Tes",
      hasWarung: true,
      owned: [
        ...cars.map((c) => ({ kind: "car" as const, itemId: c.id, equipped: true })),
        { kind: "showroom", itemId: legacyMcLaren.id, equipped: false },
      ],
    },
  },
});
useNet.setState({ connected: true });
useControls.setState({ playerReady: true });
useChannels.setState({ playing: true, lease: { channel: "CHANNEL-01", connectionId } });
const root = createRoot(document.querySelector("#root")!);
function PhysicsCheck({ v }) {
  const { world, rapier } = useRapier();
  useFrame(({ camera, scene }) => {
    if (useSports.getState().matches.length) {
      const f = v.fields[0];
      const { players, ball } = useSports.getState().matches[0];
      const view = v.key === "gbk" ? footballCamera(players[0], ball, 1, camera.aspect) : null;
      const cx = v.x + f.x + (view?.x ?? 0);
      const cz = v.z + f.z + (view?.z ?? 0);
      if (v.sport === "basketball") {
        const view = basketballCamera(players, players[0], ball, camera.aspect);
        camera.position.set(cx + view.x, view.height, cz + view.z);
        camera.lookAt(cx + view.focusX, view.focusY, cz - 7.8);
      } else if (v.sport === "padel" || v.sport === "tennis") {
        const team = players.find((p) => p.id === connectionId)?.team;
        const frame = racketCamera(v.sport, team ? -1 : 1);
        camera.position.set(cx, frame.height, cz + frame.z);
        camera.lookAt(cx, 0, cz + frame.focusZ);
      } else {
        camera.position.set(cx, view.height, cz);
        camera.lookAt(v.x + f.x + (view?.focusX ?? 0), 0, v.z + f.z + (view?.focusZ ?? 0));
      }
    }
    if (document.body.dataset.ready === v.key) return;
    const [x, , z] = v.spawn;
    const hit = world.castRay(new rapier.Ray({ x, y: 1, z }, { x: 0, y: -1, z: 0 }), 2, true);
    if (!hit || Math.abs(hit.timeOfImpact - 1) >= 0.1) return;
    if (v.sport === "basketball" && scene.getObjectByName("BasketballHall")) {
      const ceiling = world.castRay(
        new rapier.Ray({ x: v.x, y: 1, z: v.z }, { x: 0, y: 1, z: 0 }),
        20,
        true,
      );
      if (ceiling && ceiling.timeOfImpact > 6) document.body.dataset.hall = "covered";
    }
    document.body.dataset.ready = v.key;
  });
  return null;
}
// This fixture has no Player body. Exercise the start and arrival frames explicitly.
function enterVenue(v: (typeof ALL_SITES)[number]) {
  useGame.setState({
    playerPos: v.returnPoint,
    playerGrounded: true,
    pendingTeleport: null,
    overlay: "none",
  });
  const enter = contextActions().find((a) => a.id === v.id);
  if (!enter) throw Error("Missing door " + v.key);
  enter.execute();
  const move = new Vector3();
  const [x, , z] = v.returnPoint;
  const speed = buildingWalkSpeed({ x, z }, 1 / 60, move, true);
  const target = venueWalkTarget(v);
  if (
    speed <= 0 ||
    move.dot(new Vector3(target[0] - x, 0, target[2] - z)) <= 0 ||
    useGame.getState().pendingTeleport ||
    useVisit.getState().gate
  )
    throw Error("Expected a walk before admission at " + v.key);
  useGame.setState({ playerPos: [target[0], target[1] + 0.83, target[2]] });
  buildingWalkSpeed({ x: target[0], z: target[2] }, 1 / 60, move, true);
}

function render(key: string, mode = "scene") {
  const v = SITES.find((s) => s.key === key);
  document.body.dataset.ready = "";
  delete document.body.dataset.hall;
  if (v) {
    if (mode === "ticket") {
      const prev = SITES.find((s) => s.key === useVisit.getState().visit?.venue);
      if (prev) {
        recoverVisit();
        if (useGame.getState().pendingTeleport !== prev.returnPoint) throw new Error("Wrong exit");
      }
      useWarung.setState({ data: { warung: { cash: key === "ragunan" ? 16040104 : 16093804 } } });
      enterVenue(v);
    } else if (mode === "scene") {
      arrive({ venue: v.key, visitId: key, courts: v.courts });
      if (useGame.getState().pendingTeleport !== v.spawn) throw new Error("Wrong spawn");
      useGame.setState({ playerPos: v.spawn, pendingTeleport: null });
    }
    const pvp = mode === "home" || mode === "away";
    const m = newMatch(v.key, 0, pvp ? 1 : 2);
    m.phase = "playing";
    m.host = mode === "watch" ? "peer" : connectionId;
    m.players[0].id = m.host;
    if (pvp) {
      m.players[0].id = m.host = mode === "away" ? "peer" : connectionId;
      m.players[1].id = mode === "away" ? connectionId : "peer";
    }
    const live = pvp || mode === "match" || mode === "watch";
    if (live) step(m, new Map());
    useSports.setState({ venue: v.key, matches: live ? [m] : [], resultAt: undefined });
  }
  root.render(
    <div
      className="world-viewport game-ui"
      data-compact={window.innerHeight < 500}
      data-game-ui-root
      style={{ width: "100vw", height: "100dvh", position: "relative" }}
    >
      <SpendingNotice />
      {v ? (
        <>
          {mode !== "ticket" && (
            <Canvas
              key={key}
              camera={{ fov: 58 }}
              onCreated={({ camera }) => {
                camera.position.set(v.x, 4.6, v.spawn[2] + 2.4);
                camera.lookAt(v.x, 1, v.spawn[2] - 10);
              }}
            >
              <color attach="background" args={["#9cd6ff"]} />
              {v.sport !== "basketball" && (
                <>
                  <hemisphereLight intensity={1.6} />
                  <directionalLight position={[5, 10, -2]} intensity={1.4} />
                </>
              )}
              <Suspense fallback={null}>
                <Physics>
                  <VenueScene site={v} />
                  <PhysicsCheck v={v} />
                </Physics>
              </Suspense>
            </Canvas>
          )}
          <div className="mmo-hud pointer-events-none absolute inset-0">
            <VenueHud />
          </div>
        </>
      ) : key === "city-dock" ? (
        <div className="mmo-hud pointer-events-none absolute inset-0">
          <ActionDock inHome={false} />
        </div>
      ) : (
        <VehicleCollectionScreen title="Garasi" className="game-garasi-sheet" onClose={() => {}}>
          <GarasiPanel />
        </VehicleCollectionScreen>
      )}
    </div>,
  );
}

function expireVisit() {
  const visit = useVisit.getState().visit;
  const place = SITES.find((s) => s.key === visit?.venue);
  if (!place) throw new Error("Missing visit");
  const lease = useChannels.getState().lease;
  useChannels.setState({ lease: { ...lease, visit } });
  useChannels.setState({ lease: { ...lease, visit: null } });
  if (
    useVisit.getState().visit ||
    useSports.getState().matches.length ||
    useGame.getState().pendingTeleport !== place.returnPoint
  )
    throw new Error("Expired ticket must return to the gate");
}
function GalleryWeather() {
  const museum = useGame((s) => inMonasMuseum(s.playerPos));
  return museum ? null : <Rain />;
}

function MonasCheck() {
  const { world, rapier } = useRapier();
  useFrame(({ camera, scene }) => {
    document.body.dataset.weather = String(!!scene.getObjectByName("WeatherRain")?.visible);
    document.body.dataset.audio = audioAudible() ? String(worldAudioAudible()) : "suspended";
    const pending = useGame.getState().pendingTeleport;
    if (pending) useGame.setState({ playerPos: pending, pendingTeleport: null });
    const [x, y, z] = useGame.getState().playerPos,
      level = monasStop([x, y, z]);
    if (level < 0) {
      camera.position.set(x + 2, 2.25, z + 1);
      camera.lookAt(x, 2.15, z - 10);
      if (scene.getObjectByName("SlideLeft")?.position.x > -0.75)
        document.body.dataset.closed = "true";
      return;
    }
    camera.position.set(x, y + 1.4, z + 2.3);
    camera.lookAt(x, y + 1, z - 5);
    if (level === 0) {
      scene.traverse((node) => {
        if (node.name === "SlideLeft" && node.position.x < -1.7)
          document.body.dataset.open = "true";
      });
      camera.position.set(x + 2, 2.25, z + 10.5);
      camera.lookAt(x, 2.15, z - 0.8);
    }
    if (level === 1) {
      camera.position.set(x + 3, y + 1.6, z - 4);
      camera.lookAt(x, y + 1.3, z - 13);
    }
    const hit = world.castRay(new rapier.Ray({ x, y, z }, { x: 0, y: -1, z: 0 }), 2, true);
    if (level === 0 || (hit && Math.abs(hit.timeOfImpact - 0.83) < 0.05))
      document.body.dataset.ready = "monas-" + level;
  });
  return null;
}
function showMonas() {
  recoverVisit();
  useGame.setState({ playerPos: [MONAS.x, 0.83, MONAS.z + 44], pendingTeleport: null });
  root.render(
    <div
      className="game-ui world-viewport"
      data-game-ui-root
      style={{ width: "100vw", height: "100dvh" }}
    >
      <AmbientMusic />
      <Canvas camera={{ fov: 58 }}>
        <GalleryWeather />
        <color attach="background" args={["#9cd6ff"]} />
        <hemisphereLight intensity={1.8} />
        <directionalLight position={[4, 10, 2]} intensity={1.3} />
        <mesh position={[MONAS.x, -0.016, MONAS.z + 20]} rotation-x={-Math.PI / 2}>
          <planeGeometry args={[210, 210]} />
          <meshStandardMaterial color="#c0b6a3" />
        </mesh>
        <Suspense fallback={null}>
          <Physics>
            <Model url="/assets/world/monas.glb" position={[MONAS.x, 0, MONAS.z]} />
            <Monas />
            <MonasCheck />
          </Physics>
        </Suspense>
      </Canvas>
      <MonasLift />
    </div>,
  );
}
function openLift() {
  const act = contextActions().find((a) => a.id === "monas:lift");
  if (!act) throw new Error("Missing lift action");
  act.execute();
}
function WorkshopCheck({ lot }) {
  useFrame(({ scene, camera, gl }) => {
    const shutter = scene.getObjectByName("shutter-" + lot.id);
    if (!shutter) return;
    const t = fixture.serviceTest;
    if (!t) return;
    t.shutter = shutter.scale.y;
    t.worldFrame = gl.info.render.frame;
    t.dented = !!useDents.getState()["ride-mine"];
    t.phase = useWorkshop.getState().service?.phase || "parked";
    t.pose = renderedVehicles.get("mine");
    if (t.phase === "parked" && t.pose) {
      const dx = Math.sin(lot.rotation),
        dz = Math.cos(lot.rotation);
      camera.position.set(t.pose.x + 7 * dx, 3.2, t.pose.z + 7 * dz);
      camera.lookAt(lot.x, 2.3, lot.z);
    } else workshopCamera(camera, lot);
    const visual = scene.getObjectByName("ride-visual-mine");
    if (visual)
      t.depth =
        (visual.position.x - lot.x) * Math.sin(lot.rotation) +
        (visual.position.z - lot.z) * Math.cos(lot.rotation);
  });
  return null;
}

function showWorkshop(
  index = 0,
  driving = false,
  healthy = false,
  { legacy, rx7 }: { legacy?: boolean; rx7?: boolean } = {},
) {
  const bay = WORKSHOPS[index]!;
  const lot = BUILDING_LOTS.find((l) => l.id === bay.lotId)!;
  const x = bay.position[0] + (driving ? 4 : 0) * Math.sin(lot.rotation);
  const z = bay.position[2] + (driving ? 4 : 0) * Math.cos(lot.rotation);
  useGame.setState({ playerPos: [x, 0.83, z], pendingTeleport: null });
  useWarung.setState({ data: { warung: { cash: 16035104 } } });
  useGarasi.setState({ busy: false, error: "" });
  useVehicleInput.setState({ throttle: 0, steer: 0, brake: false });
  const vehicle: NonNullable<VenueWindow["serviceTest"]>["vehicle"] = {
    id: "mine",
    mine: true,
    personal: true,
    model: rx7 ? "cung-rx7" : index ? "city-car" : "sedan",
    color: rx7 ? "#ffc324" : index ? "#ddab30" : "#a10000",
    stockColor: rx7 ? "#ffc324" : index ? "#ddab30" : "#a10000",
    paintId: null,
    ...(legacy
      ? {}
      : { armor: false, armorPrice: 150000, paintFinishSupported: true, plateSupported: true }),
    tuning: { rim: "stock", rimColor: "stock", caliperColor: "stock", height: 0 },
    pose: { x, y: 0, z, speed: 0, yaw: lot.rotation + Math.PI },
    revision: 1,
    damage: healthy ? null : { id: "ride-mine", x: -0.7, z: 1, power: 0.95, at: 10, fee: 75000 },
    occupants: driving ? [{ seat: 0, connectionId, status: "active" }] : [],
  };
  fixture.serviceTest = {
    vehicle,
    cash: 16035104,
    payments: [],
    armorOrders: [],
    owned: ["hitam-doff"],
    paintOrders: [],
    tuneOrders: [],
    bodyKitFees: [],
  };
  setCarIgnition(driving ? vehicle.id : null);
  useMobility.setState({ vehicles: [vehicle], error: "" });
  syncDamage([vehicle]);
  root.render(
    // Match render("garage"): keep the portal host mounted while replacing the workshop.
    <div
      className="world-viewport game-ui"
      data-game-ui-root
      data-compact={window.innerHeight < 500}
    >
      <Canvas
        key={`workshop-${index}-${driving}-${healthy}-${vehicle.model}`}
        camera={{ fov: 53 }}
        onCreated={({ camera }) => workshopCamera(camera, lot)}
      >
        <color attach="background" args={["#a4cdea"]} />
        <hemisphereLight intensity={1.8} />
        <directionalLight position={[-5, 10, 4]} intensity={1.5} />
        <mesh position={[x, -0.1, z]}>
          <boxGeometry args={[60, 0.2, 60]} />
          <meshStandardMaterial color="#6e894f" />
        </mesh>
        <Suspense fallback={null}>
          <Physics>
            <RoadNetwork />
            <StreetFurniture />
            <GroundShadows />
            {BUILDING_LOTS.filter((l) => Math.hypot(l.x - lot.x, l.z - lot.z) < 15).map((l) => (
              <BuildingLot key={l.id} lot={l} />
            ))}
            <ServiceBays />
            <PlayerVehicles />
            <WorkshopCheck lot={lot} />
          </Physics>
        </Suspense>
      </Canvas>
      <WorkshopHud />
    </div>,
  );
}

async function showBus() {
  useGame.setState({ playerPos: brtStop("tj-antasari").board, pendingTeleport: null });
  useWarung.setState({ data: { warung: { cash: 10000 } } });
  fixture.gateTest = { requests: [], ready: false };
  await syncBusService();
  openBusMenu("tj-antasari");
  root.render(
    <div className="game-ui world-viewport" data-game-ui-root>
      <BusTravelPanel />
    </div>,
  );
}
async function finishBus() {
  if (!useBusRide.getState().riding) throw Error("Did not board");
  skipBusRide();
  for (let i = 0; i < 60; i++) {
    tickBusRide(1 / 60);
    await Promise.resolve();
  }
  const t = fixture.gateTest!;
  delete fixture.gateTest;
  return {
    ...t,
    paid: useWarung.getState().data.warung.cash,
    arrived: useGame.getState().pendingTeleport === brtStop("tj-kemang").board,
    currentTab: t.ticket?.["connectionId"] === connectionId,
  };
}

function showFront() {
  const v = SITES.find((s) => s.key === "republic")!;
  const [x, , z] = v.position;
  useGame.setState({ playerPos: v.returnPoint });
  root.render(
    <Canvas
      style={{ height: "100dvh" }}
      camera={{ fov: 46 }}
      onCreated={({ camera }) => {
        camera.position.set(x + 6, 4.3, z + 13);
        camera.lookAt(x, 3, z - 3);
      }}
    >
      <color attach="background" args={["#9cd6ff"]} />
      <hemisphereLight intensity={1.6} />
      <directionalLight position={[5, 10, 5]} intensity={1.25} />
      <mesh position={[x, -0.1, z]}>
        <boxGeometry args={[100, 0.2, 100]} />
        <meshStandardMaterial color="#b0ad9f" />
      </mesh>
      <Suspense fallback={null}>
        <Physics>
          <VenueFronts />
        </Physics>
      </Suspense>
    </Canvas>,
  );
}

function TravelProbe() {
  useSceneTravel();
  return <AmbientMusic />;
}
async function travelCheck() {
  const waitFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));
  useMobility.setState({ vehicles: [] });
  // Keep the game viewport mounted across trips so subsequent HUD portals have a host.
  root.render(
    <div className="game-ui world-viewport" data-game-ui-root>
      <TravelProbe />
    </div>,
  );
  for (let i = 0; i < 20 && !useTravelScene.getState().mounted; i++) await waitFrame();
  if (useTravelScene.getState().mounted?.art !== "kota") throw Error("Expected Jakarta");
  // The workshop fixture otherwise puts the player back in the driver's seat on every read.
  delete fixture.serviceTest;
  async function travel(art: "venue" | "kota" | "showroom") {
    let released = false;
    for (let i = 0; i < 200; i++) {
      await waitFrame();
      const loader = useLoader.getState().loader;
      const place = useTravelScene.getState().mounted;
      if (!loader && released && place?.art === art) break;
      if (loader?.phase === "releasing" && !place && !released) {
        released = true;
        sceneReleased(loader.id);
      }
      if (place?.art === art && loader && markLocationReady(place.key)) {
        const pos = useGame.getState().pendingTeleport;
        if (pos) useGame.setState({ playerPos: pos, pendingTeleport: null });
        sceneRendered(loader.id, place.key, false);
      }
    }
    if (!released || useLoader.getState().loader || useTravelScene.getState().mounted?.art !== art)
      throw Error("Travel failure " + art);
  }
  arrive({ venue: "ragunan", visitId: "fixture", courts: 0 });
  await travel("venue");
  recoverVisit();
  await travel("kota");
  for (const v of GBK_ARENAS) {
    enterVenue(v);
    if (
      useGame.getState().pendingTeleport !== v.spawn ||
      useVisit.getState().visit ||
      useVisit.getState().gate
    )
      throw Error("Exploration cannot open a ticket " + v.key);
    await travel("venue");
    useGame.setState({ playerPos: [v.x, 0.83, v.z + v.depth / 2 - 2] });
    const exit = contextActions().find((a) => a.id === "visit:exit");
    if (!exit) throw Error("Missing exit " + v.key);
    exit.execute();
    if (useGame.getState().pendingTeleport !== v.returnPoint) throw Error("Wrong exit " + v.key);
    await travel("kota");
  }
  await resumeAudioContext();
  for (const venue of SHOWROOM_VENUES) {
    useGame.getState().requestTeleport(venue.roomSpawn);
    if (worldAudioAudible()) throw Error("Outdoor audio during entry " + venue.name);
    await travel("showroom");
    if (!audioAudible() || worldAudioAudible()) throw Error("Audio inside " + venue.name);
    useGame.getState().requestTeleport(venue.cityReturn);
    await travel("kota");
    if (!worldAudioAudible()) throw Error("Missing outdoor audio after " + venue.name);
  }
}
Object.assign(window, {
  travelCheck,
  showRegions: () => {
    const names = [
      "Dina",
      "Bagas",
      "Yuni",
      "Rizki",
      "Nadia",
      "Budi",
      "Damar",
      "Ratih",
      "Arief",
      "Tari",
    ];
    useGang.setState({
      inside: null,
      data: {
        gang: 1,
        home: { gang: 1, number: 1 },
        layout: {
          origin: [0, 0, 0],
          house_spacing: 24,
          house_offset: 18,
          gate: { x: -12, z: 100 },
        },
        text: {
          gang: "Gang :gang",
          gate: "Gerbang Kampung",
          empty: "Kosong",
          address: "Gang :gang No. :house",
        },
        houses: names.map((name, i) => ({
          number: i + 1,
          ownerName: name,
          mine: i === 0,
          warung: { name: "Warung " + name, open: i % 3 === 0 },
        })),
      } as GangData,
    });
    useGame.setState({ playerPos: [65, 0.87, 49], pendingTeleport: null, overlay: "none" });
    root.render(
      <div
        className="game-ui world-viewport"
        data-game-ui-root
        style={{ height: "100dvh", width: "100vw" }}
      >
        <GameModal
          title="Peta Dunia"
          className="game-map-sheet"
          bodyClassName="game-scroll-flush"
          onClose={() => root.render(null)}
        >
          <WorldMap />
        </GameModal>
      </div>,
    );
  },
  showFlight: (from: WorldLocation) => {
    Object.assign(window, { gateTest: { ready: true, requests: [] } });
    const pad = from === "city" ? CITY_HELIPAD : MOUNTAIN_HELIPAD;
    useGame.setState({ playerPos: [...pad.spawn], pendingTeleport: null, overlay: "none" });
    useMobility.setState({ vehicles: [], helicopter: null });
    boardHelicopter(from);
    if (!useMountain.getState().boarding) throw Error("Boarding failed");
    root.render(
      <div
        className="game-ui world-viewport"
        data-game-ui-root
        style={{ height: "100dvh", width: "100vw" }}
      >
        <MountainHud />
      </div>,
    );
  },
  landFlight: () => {
    landHelicopter(useMountain.getState().flight!);
    return useGame.getState().pendingTeleport;
  },
  showMonas,
  resumeAudioContext,
  expireVisit,
  approachMonas: () => useGame.setState({ playerPos: [MONAS.x, 0.83, MONAS.z + 34.5] }),
  openLift,
  showBus,
  finishBus,
  showWorkshop,
  driveToWorkshop: () => useVehicleInput.setState({ throttle: 1 }),
  showFront,
  showVenue: render,
  footballPossession: (index: number) => {
    const m = structuredClone(useSports.getState().matches[0]!);
    const p = m.players[index]!;
    m.carrier = index;
    Object.assign(m.ball, { x: p.x, z: p.z + (p.team ? 0.68 : -0.68) });
    useSports.setState({ matches: [m], at: performance.now() });
  },
  finishCourt: (score: [number, number]) => {
    const { venue, matches } = useSports.getState();
    sportMessage({
      venue,
      at: performance.now(),
      matches: [{ ...matches[0], phase: "finished", score }],
    });
    if (useGame.getState().pendingTeleport) throw new Error("Teleported during final score");
    return useSports.getState().resultAt;
  },
  showWaitingCourt: () => {
    Object.assign(window, { gateTest: { requests: [], visit: useVisit.getState().visit } });
    useSports.setState({ venue: "", matches: [] });
  },
  showFullTeam: () => {
    const m = newMatch("basketball", 0, 3);
    for (const p of m.players) if (p.team === 1) p.id = "red-" + p.slot;
    useSports.setState({ venue: "basketball", matches: [m] });
  },
  showCity: () => {
    useGame.setState({ playerPos: [154, 0.83, -388], pendingTeleport: null });
    root.render(
      <div
        className="game-ui world-viewport"
        data-game-ui-root
        style={{ height: "100dvh", width: "100vw" }}
      >
        <CityMap forceCity />
      </div>,
    );
  },
  showSpending,
  receiveTicket,
  closeGarage: () => root.render(null),
});
render("garage");
