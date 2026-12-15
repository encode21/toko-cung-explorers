import { Monas } from "@/game/venues/Monas";
import { monasStop } from "@/game/venues/monas-lift";
import { MonasLift } from "@/ui/hud/MonasLift";
import { useMobility } from "@/game/mobility/store";
import { WorkshopHud } from "@/ui/hud/WorkshopHud";
import { WORKSHOPS, MONAS } from "@/game/world/expansion-plan";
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
import { SpendingNotice } from "@/ui/hud/SpendingNotice";
import { showSpending } from "@/state/spending";
import { receiveTicket } from "@/game/traffic/police";
import { useVisit, arrive, recoverVisit } from "@/game/venues/store";
import { VenueHud } from "@/ui/hud/VenueHud";
import VenueScene from "@/game/venues/VenueScene";
import { SITES } from "@/game/venues/layout";
import { useSports } from "@/game/venues/sports";
import { connectionId } from "@/net/channel-store";
import { newMatch, step } from "../../../relay/sports.mjs";
import "@/styles.css";
import "@/ui/hud/showroom-panel.css";

const cars = Array.from({ length: 16 }, (_, i) => ({
  id: "test-" + i,
  name: "Mobil " + (i + 1),
  model: "car",
  color: "#35748c",
}));
useGarasi.setState({
  busy: true,
  data: {
    catalog: { car: cars, paint: [], jacket: [], helmet: [] },
    garasi: {
      motor: null,
      cash: 0,
      spotName: "Tes",
      hasWarung: true,
      owned: cars.map((c) => ({ kind: "car", itemId: c.id, equipped: true })),
    },
  },
});
useNet.setState({ connected: true });
useControls.setState({ playerReady: true });
useChannels.setState({ playing: true, lease: { channel: "CHANNEL-01", connectionId } });
const root = createRoot(document.querySelector("#root")!);
function PhysicsCheck({ v }) {
  const { world, rapier } = useRapier();
  useFrame(({ camera }) => {
    if (useSports.getState().matches.length) {
      const f = v.fields[0];
      const football = v.key === "gbk";
      const { players, ball } = useSports.getState().matches[0];
      const cx = v.x + f.x + (football ? players[0].x * 0.6 + ball.x * 0.25 : 0);
      const cz = v.z + f.z + (football ? players[0].z * 0.68 + ball.z * 0.23 : 0);
      camera.position.set(cx, football ? 16 : 11.5, cz + (football ? 15 : 19));
      camera.lookAt(cx, 0, cz);
    }
    const [x, , z] = v.spawn;
    const hit = world.castRay(new rapier.Ray({ x, y: 1, z }, { x: 0, y: -1, z: 0 }), 2, true);
    if (hit && Math.abs(hit.timeOfImpact - 1) < 0.1) document.body.dataset.ready = v.key;
  });
  return null;
}
function render(key: string, mode = "scene") {
  const v = SITES.find((s) => s.key === key);
  document.body.dataset.ready = "";
  if (v) {
    if (mode === "ticket") {
      const prev = SITES.find((s) => s.key === useVisit.getState().visit?.venue);
      if (prev) {
        recoverVisit();
        if (useGame.getState().pendingTeleport !== prev.returnPoint) throw new Error("Wrong exit");
      }
      useGame.setState({ playerPos: v.returnPoint, pendingTeleport: null, overlay: "none" });
      const gate = contextActions().find((a) => a.id === v.id);
      if (!gate) throw new Error("No interaction at " + key);
      gate.execute();
    } else if (mode === "scene") {
      arrive({ venue: v.key, visitId: key, courts: v.courts });
      if (useGame.getState().pendingTeleport !== v.spawn) throw new Error("Wrong spawn");
      useGame.setState({ playerPos: v.spawn, pendingTeleport: null });
    }
    const m = newMatch(v.key, 0, 2);
    m.phase = "playing";
    m.host = connectionId;
    m.players[0].id = connectionId;
    if (mode === "match") step(m, new Map());
    useSports.setState({ venue: v.key, matches: mode === "match" ? [m] : [] });
  }
  root.render(
    <div
      className="world-viewport game-ui"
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
              <hemisphereLight intensity={1.6} />
              <directionalLight position={[5, 10, -2]} intensity={1.4} />
              <Suspense fallback={null}>
                <Physics>
                  <VenueScene site={v} />
                  <PhysicsCheck v={v} />
                </Physics>
              </Suspense>
            </Canvas>
          )}
          <VenueHud />
        </>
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
  useChannels.setState({ lease });
  if (
    useVisit.getState().visit ||
    useSports.getState().matches.length ||
    useGame.getState().pendingTeleport !== place.returnPoint
  )
    throw new Error("Expired ticket must return to the gate");
}
function MonasCheck() {
  const { world, rapier } = useRapier();
  useFrame(({ camera, scene }) => {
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
      <Canvas camera={{ fov: 58 }}>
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
function showWorkshop() {
  const [x, , z] = WORKSHOPS[0].position;
  useGame.setState({ playerPos: [x, 0.83, z] });
  useMobility.setState({
    vehicles: [
      {
        id: "mine",
        mine: true,
        model: "car",
        pose: { x, y: 0, z, speed: 0, yaw: 0 },
        damage: { power: 0.95, at: 10, fee: 75000 },
        occupants: [],
      },
    ],
  });
  root.render(
    <div className="game-ui world-viewport" data-game-ui-root>
      <WorkshopHud />
    </div>,
  );
}
function TravelProbe() {
  useSceneTravel();
  return null;
}
async function travelCheck() {
  const waitFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));
  useMobility.setState({ vehicles: [] });
  root.render(<TravelProbe />);
  for (let i = 0; i < 20 && !useTravelScene.getState().mounted; i++) await waitFrame();
  if (useTravelScene.getState().mounted?.art !== "kota") throw Error("Expected Jakarta");
  for (const art of ["venue", "kota"]) {
    if (art === "venue") arrive({ venue: "ragunan", visitId: "fixture", courts: 0 });
    else recoverVisit();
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
}
Object.assign(window, {
  travelCheck,
  showMonas,
  expireVisit,
  approachMonas: () => useGame.setState({ playerPos: [MONAS.x, 0.83, MONAS.z + 34.5] }),
  openLift,
  showWorkshop,
  showVenue: render,
  showSpending,
  receiveTicket,
  closeGarage: () => root.render(null),
});
render("garage");
