/** @jsxImportSource @/game/jsx */
import { MANDALIKA_VIEW } from "../mandalika/model";
import { TollGate } from "../bromo/TollGate";
import { loadBromo } from "../bromo/model";
import { ALL_SITES } from "@/game/venues/layout";
import { ServiceBays } from "@/game/vehicles/ServiceBays";
import { VenueFronts } from "@/game/venues/VenueFronts";
import { GangGate, GangScene } from "@/game/gang/GangScene";
import { PlayerVehicles } from "@/game/vehicles/PlayerVehicles";
import { HalteJpo } from "@/game/world/HalteJpo";
import { WorldEntryMarkers } from "@/game/world/WorldEntryMarkers";
import { BusRide } from "@/game/world/BusRide";
import { LrtRide } from "@/game/world/LrtRide";
import { BusCollider } from "@/game/world/BusCollider";
import { CityBusFleet } from "@/game/world/CityBusFleet";
import { Rain } from "@/game/weather/Rain";
import { Rainbow } from "@/game/weather/Rainbow";
import { useGang } from "@/game/gang/store";
import { HomeScene } from "@/game/home/HomeScene";
import { OutdoorLocations } from "./OutdoorLocations";
import { VehicleWarmup } from "@/game/assets/cars/VehicleWarmup";
import { TravelFilm } from "@/game/mountain/TravelFilm";
import { cityVehiclesWarm, useVehicleWarmup } from "@/game/assets/cars/vehicle-warmup";
import { failWorldEntry, useSceneTravel } from "./use-scene-travel";
import {
  markLocationReady,
  sceneReleased,
  sceneRendered,
  sceneFailed,
  useLoader,
} from "@/ui/hud/travel-loader";
import { useGame } from "@/state/game-store";
import { inMonasMuseum } from "@/game/world/expansion-plan";
import { CityHelipad } from "@/game/mountain/CityHelipad";
import { SwimmingBeach } from "@/game/swimming/SwimmingBeach";
import { FishingSpot } from "@/game/fishing/FishingSpot";
import { EasyJobsScene } from "@/game/easyjobs/EasyJobsScene";
import { WORLD_GRAVITY } from "@/game/player/movement";
import { ClubScene } from "@/game/club/ClubScene";
import { WarungScene } from "@/game/warung/WarungScene";
import { OjekPassenger } from "@/game/ojek/OjekPassenger";
import { WarungLots } from "@/game/warung/WarungLots";
import { UsahaScene } from "@/game/usaha/UsahaScene";
import { UsahaLots } from "@/game/usaha/UsahaLots";
import { WarungDebtors } from "@/game/warung/WarungDebtors";
import { WarungThief } from "@/game/warung/WarungThief";
import { HiddenIndoors } from "@/game/world/HiddenIndoors";
import { StoreInteriorVisibility } from "@/game/world/StoreInteriorVisibility";
import { LeaderboardBoard } from "@/game/warung/LeaderboardBoard";
import { AuthoredNpcs } from "@/game/editor/AuthoredNpcs";
import { EditorLayer } from "@/game/editor/EditorLayer";
import { EditorPanel } from "@/game/editor/EditorPanel";
import { useWorldEditor } from "@/game/editor/store";
import { DungeonScene, PrincipalBuilding } from "@/game/dungeon/DungeonScene";
import { ClubFacade } from "@/game/club/ClubFacade";
import { ShowroomFacade } from "@/game/showroom/ShowroomFacade";
import { ShowroomDoor } from "@/game/showroom/ShowroomDoor";
import { MOTOR_VENUE, NIAGA_VENUE } from "@/game/showroom/layout";
import { useChannels } from "@/net/channel-store";
import { QuestMarkers } from "@/game/core/QuestMarkers";
import { TownEventMarkers } from "@/game/town-events/TownEventMarkers";
import { DailyObjectiveMarker } from "@/game/daily/DailyObjectiveMarker";
import { QuestGuidance } from "@/game/core/QuestGuidance";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { PhotoCapture } from "@/game/photo/PhotoCapture";
import { ClipCapture } from "@/game/sosmed/ClipCapture";
import { Environment, Lightformer } from "@react-three/drei";
import { Physics, useAfterPhysicsStep } from "@react-three/rapier";
import { Component, useEffect, useRef, Suspense, lazy, type ReactNode } from "react";
import { OutdoorNeighborhood } from "@/game/world/OutdoorNeighborhood";
import { WorldZones } from "@/game/world/WorldZones";
import { TokoCung } from "@/game/world/TokoCung";
import { ActivityProps } from "@/game/world/props/ActivityProps";
import { SupplierTempPost } from "@/game/world/props/SupplierTempPost";
import { WarehouseReceiveDock } from "@/game/world/props/WarehouseReceiveDock";
import { Npcs } from "@/game/npc/Npc";
import { NakamaOps } from "@/game/simulation/NakamaOps";
import { Player } from "@/game/player/Player";
import { Waypoint } from "@/game/navigation/Waypoint";
import { PlayerTap } from "@/game/net/PlayerTap";
import { ActionProjection } from "@/game/interactions/ActionProjection";
import { RemotePlayers } from "@/game/net/RemotePlayers";
import { LOW_QUALITY, renderDpr, outdoorViewDistance } from "@/game/engine/quality";
import { AdaptiveQuality, selectBudgetTier, useRenderBudget } from "./AdaptiveQuality";

import { VehicleExhaust } from "@/game/traffic/VehicleExhaust";
import { SceneTimeDebug } from "@/game/time/SceneTimeDebug";
import { SceneEnvironment } from "@/game/time/SceneEnvironment";
import { SkyEnvironment } from "@/game/world/SkyEnvironment";
const DungeonDebug =
  import.meta.env.DEV && import.meta.env["VITE_DUNGEON_DEBUG"] === "true"
    ? lazy(() => import("@/game/dungeon/DungeonDebug").then((m) => ({ default: m.DungeonDebug })))
    : null;
// Mountain scenery is only needed after the helicopter ride: separate chunk, fetched on first visit.
const MountainScene = lazy(() =>
  import("@/game/mountain/MountainScene").then((m) => ({ default: m.MountainScene })),
);
const ShowroomInterior = lazy(() =>
  import("@/game/showroom/ShowroomInterior").then((m) => ({ default: m.ShowroomInterior })),
);
const SKY = "#b9d8ef";

/** Phones: a steady 30 FPS feels smoother and runs cooler than an uneven 35–60 (needs frameloop="never": with "demand" it still rendered ~100 FPS, something keeps invalidating). */
function FrameCap() {
  const advance = useThree((s) => s.advance);
  useEffect(() => {
    const start = performance.now();
    let last = 0;
    let id = requestAnimationFrame(function tick(now) {
      // 4 ms slack so 60/90/120 Hz screens render every 2nd/3rd/4th vsync, not one later.
      if (now - last >= 1000 / 30 - 4) {
        last = now;
        advance((now - start) / 1000); // "never" loop wants seconds from 0: clock.elapsedTime starts at 0
      }
      id = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(id);
  }, [advance]);
  return null;
}

class LocationBoundary extends Component<
  { sceneKey: string; children: ReactNode },
  { failed: boolean }
> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch() {
    if (useLoader.getState().loader?.mode === "scene") sceneFailed(this.props.sceneKey);
    else failWorldEntry();
  }
  override render() {
    return this.state.failed ? null : this.props.children;
  }
}
function ReleasedLocation() {
  const id = useLoader((s) => (s.loader?.phase === "releasing" ? s.loader.id : 0));
  useEffect(() => {
    if (id) sceneReleased(id);
  }, [id]);
  return null;
}
/** A slow download must not lock players out: the cars then load on the road as before. */
const WARMUP_LIMIT_MS = 20_000;
function LocationReady({ sceneKey, city }: { sceneKey: string; city: boolean }) {
  const stepped = useRef(false);
  const readyAt = useRef(0);
  useAfterPhysicsStep(() => {
    stepped.current = true;
  });
  useFrame(() => {
    if (!stepped.current || !markLocationReady(sceneKey)) return;
    if (city && !useVehicleWarmup.getState().scene) useVehicleWarmup.setState({ scene: true });
    if (!useChannels.getState().sceneReady) {
      readyAt.current ||= performance.now();
      if (!city || cityVehiclesWarm() || performance.now() - readyAt.current > WARMUP_LIMIT_MS)
        useChannels.setState({ sceneReady: true });
    }
    const loader = useLoader.getState().loader;
    if (loader?.mode === "scene")
      sceneRendered(loader.id, sceneKey, Boolean(useGame.getState().pendingTeleport));
  });
  return null;
}

const AirportScene = lazy(() => import("../airport/AirportScene"));
const MandalikaScene = lazy(() => import("../mandalika/MandalikaScene"));
const BromoScene = lazy(async () => {
  const [scene] = await Promise.all([import("../bromo/BromoScene"), loadBromo()]);
  return scene;
});
const VenueScene = lazy(() => import("@/game/venues/VenueScene"));
export function GameCanvas() {
  const place = useSceneTravel();
  useEffect(() => () => useChannels.setState({ sceneReady: false }), []);
  const mountain = place?.art === "gunung";
  const mandalika = place?.art === "mandalika";
  const bromo = place?.art === "bromo";
  const airport = place?.art === "bandara";
  const gang = place?.art === "gang";
  const gangData = useGang((s) => s.data);
  const home = place?.art === "rumah";
  const editor = useWorldEditor();
  const club = place?.art === "klub";
  const showroom = place?.art === "showroom";
  const showroomVenue = place?.key.endsWith("/niaga") ? NIAGA_VENUE : MOTOR_VENUE;
  // Inside a warung only the room renders: the city is skipped entirely (cheap on phones).
  const warung = place?.art === "warung";
  const usaha = place?.art === "usaha";
  const city = place?.art === "kota";
  const site =
    place?.art === "venue"
      ? ALL_SITES.find((s) => s.key === place.key.split("/").pop())
      : undefined;
  const museum = useGame((s) => inMonasMuseum(s.playerPos));
  const hall = site?.sport === "basketball";
  const outdoors =
    (city && !museum) ||
    mountain ||
    bromo ||
    mandalika ||
    airport ||
    gang ||
    (!!site && !site.indoor);
  const runtime = editor.mode === "PLAYER";
  const tier = useRenderBudget(selectBudgetTier);
  const sharp = useRenderBudget((s) => s.sharp);
  const low = runtime ? tier === "LOW" : LOW_QUALITY;
  const highView = useGame((s) => s.playerPos[1] > 110);
  const view = mandalika
    ? MANDALIKA_VIEW
    : bromo
      ? { far: 28500, fogNear: 1000, fogFar: 21200 }
      : outdoorViewDistance(mountain || (city && highView), low);
  const dungeon = place?.art === "misi";

  return (
    <>
      <Canvas
        style={{ background: SKY }}
        frameloop={LOW_QUALITY ? "never" : "always"}
        shadows={!low}
        dpr={runtime ? renderDpr(tier, sharp) : low ? 1 : [1, 1.5]}
        performance={{ min: 0.4 }}
        camera={{ position: [0, 4, 20], fov: 58, near: 0.1, far: view.far }}
        gl={{
          antialias: !LOW_QUALITY,
          // Default on phones avoids pinning the GPU clocks while the outdoor scene is heavy.
          powerPreference: LOW_QUALITY ? "default" : "high-performance",
          stencil: false,
          depth: true,
        }}
      >
        <color attach="background" args={[SKY]} />
        <fog attach="fog" args={[SKY, view.fogNear, view.fogFar]} />

        {place && !dungeon && !club && (
          // Keep the world clock running while the hall uses its own fixed floodlights.
          <group visible={!hall}>
            <SceneEnvironment outdoor={outdoors} />
          </group>
        )}
        {outdoors && (
          <>
            <Rain />
            <Rainbow />
          </>
        )}
        {!low && !hall && (
          <Environment>
            <Lightformer
              intensity={1.6}
              position={[0, 12, 0]}
              scale={[24, 24, 1]}
              color="#ffffff"
            />
            <Lightformer
              intensity={0.9}
              color="#bcdcf5"
              position={[-14, 4, -6]}
              rotation-y={Math.PI / 2}
              scale={[30, 6, 1]}
            />
          </Environment>
        )}

        {outdoors && <SkyEnvironment />}
        <Suspense fallback={null}>
          {place ? (
            <LocationBoundary key={place.key} sceneKey={place.key}>
              <Suspense fallback={null}>
                <Physics
                  debug={editor.canEdit && editor.mode !== "PLAYER" && !!editor.show["colliders"]}
                  gravity={[0, WORLD_GRAVITY, 0]}
                  timeStep={LOW_QUALITY ? 1 / 30 : 1 / 60}
                >
                  <group name={"TravelLocation-" + place.key}>
                    {mandalika ? (
                      <>
                        <MandalikaScene />
                        <PlayerVehicles />
                      </>
                    ) : airport ? (
                      <>
                        <AirportScene />
                        <PlayerVehicles airport />
                      </>
                    ) : bromo ? (
                      <>
                        <BromoScene />
                        <PlayerVehicles bromo />
                      </>
                    ) : site ? (
                      <VenueScene site={site} />
                    ) : dungeon ? (
                      <DungeonScene />
                    ) : club ? (
                      <ClubScene />
                    ) : showroom ? (
                      <>
                        <ShowroomInterior venue={showroomVenue} />
                        <ShowroomDoor exit venue={showroomVenue} />
                      </>
                    ) : warung ? (
                      <WarungScene />
                    ) : usaha ? (
                      <UsahaScene />
                    ) : home ? (
                      <HomeScene />
                    ) : gang ? (
                      <>
                        <GangScene />
                        {/* A ride driven through Gerbang Kampung lives on here (the city copy unmounts). */}
                        <PlayerVehicles />
                        <WarungThief />
                      </>
                    ) : (
                      <OutdoorLocations
                        location={mountain ? "mountain" : "city"}
                        mountain={<MountainScene />}
                        city={
                          <>
                            {/* Inside Toko Cung only the store draws; the city keeps simulating. */}
                            <StoreInteriorVisibility outside name="CityOutdoors">
                              <OutdoorNeighborhood />
                              <HalteJpo />
                              <GangGate />
                              <TollGate booth="cawang" />
                              <HiddenIndoors>
                                <ClubScene />
                                <WarungLots />
                                <UsahaLots />
                                <WarungDebtors />
                                <WarungThief />
                                <OjekPassenger />
                                <LeaderboardBoard />
                                <CityHelipad />
                                <FishingSpot />
                                <EasyJobsScene />
                                <SwimmingBeach />
                                <PrincipalBuilding />
                                <ClubFacade />
                                <ShowroomFacade />
                                <ShowroomDoor />
                                <ShowroomFacade venue={NIAGA_VENUE} />
                                <ShowroomDoor venue={NIAGA_VENUE} />
                              </HiddenIndoors>
                              <SupplierTempPost />
                            </StoreInteriorVisibility>
                            <TokoCung />
                            <WorldZones />
                            <QuestMarkers />
                            <WarehouseReceiveDock />
                            <Npcs />
                            <AuthoredNpcs />
                            <ActivityProps />
                            <NakamaOps />
                          </>
                        }
                      />
                    )}
                    {city && runtime && <VenueFronts />}
                    {city && runtime && <ServiceBays />}
                    {runtime && !site && !bromo && !mandalika && !airport && (
                      <StoreInteriorVisibility outside name="EntryMarkers">
                        <WorldEntryMarkers
                          area={
                            dungeon || home || warung || usaha || showroom
                              ? "none"
                              : club
                                ? "club"
                                : gang
                                  ? "gang"
                                  : mountain
                                    ? "mountain"
                                    : "city"
                          }
                        />
                      </StoreInteriorVisibility>
                    )}
                    {(city || gang) && (
                      <StoreInteriorVisibility outside name="TownEventMarkers">
                        <TownEventMarkers />
                      </StoreInteriorVisibility>
                    )}
                    <LocationReady sceneKey={place.key} city={city} />
                  </group>
                  <Player />
                  {(city || gang) && <BusCollider />}
                  {city && runtime && (
                    <StoreInteriorVisibility outside name="CityBusFleet">
                      <CityBusFleet />
                    </StoreInteriorVisibility>
                  )}
                  <RemotePlayers />
                </Physics>
              </Suspense>
            </LocationBoundary>
          ) : (
            <ReleasedLocation />
          )}
          {runtime && (city || gang || home) && (
            <>
              {/* Gang guidance includes ojek pickup/drop-off and town-event points. */}
              <QuestGuidance />
              {city && (
                <StoreInteriorVisibility outside name="DailyObjectiveMarker">
                  <DailyObjectiveMarker />
                </StoreInteriorVisibility>
              )}
            </>
          )}
          {city && (
            <>
              <Waypoint />
              {!LOW_QUALITY && <VehicleExhaust />}
            </>
          )}
        </Suspense>
        <VehicleWarmup />
        <TravelFilm />
        {city && <LrtRide />}
        <BusRide
          service={
            !runtime || !(city || gang)
              ? null
              : gang
                ? gangData
                  ? {
                      origin: gangData.layout.origin,
                      gang: gangData.gang,
                      end:
                        Math.ceil(gangData.houses.length / 2) * gangData.layout.house_spacing + 10,
                    }
                  : null
                : "city"
          }
        />
        {(city || club) && <EditorLayer />}
        {runtime && <AdaptiveQuality />}
        {LOW_QUALITY && <FrameCap />}
        {runtime && <PlayerTap />}
        {runtime && <ActionProjection />}
        {runtime && <PhotoCapture />}
        {runtime && <ClipCapture />}
      </Canvas>
      <EditorPanel dungeon={dungeon} />
      {DungeonDebug && (
        <Suspense fallback={null}>
          <DungeonDebug />
        </Suspense>
      )}
      {import.meta.env.DEV && <SceneTimeDebug />}
    </>
  );
}
