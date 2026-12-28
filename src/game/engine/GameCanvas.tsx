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
import { Snowfall } from "@/game/weather/Snowfall";
import { Rainbow } from "@/game/weather/Rainbow";
import { useGang } from "@/game/gang/store";
import { ArrivalContext, createArrivalAssets } from "./arrival-assets";
import { useHomeDesign } from "@/game/home/design-store";
import { HomeScene } from "@/game/home/HomeScene";
import { OutdoorLocations } from "./OutdoorLocations";
import { VehicleWarmup } from "@/game/assets/cars/VehicleWarmup";
import { TravelFilm } from "@/game/mountain/TravelFilm";
import { canEnterVehicleScene, useVehicleWarmup } from "@/game/assets/cars/vehicle-warmup";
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
import { BoatRide } from "@/game/fleet/BoatRide";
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
import { Component, useContext, useEffect, useRef, Suspense, lazy, type ReactNode } from "react";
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
import { Pets } from "@/game/pets/Pets";
import { BarnFind } from "@/game/barn/BarnFind";
import {
  FAST_TABLET,
  LOW_POWER,
  frameLimiter,
  LOW_QUALITY,
  renderDpr,
  outdoorViewDistance,
  targetFps,
} from "@/game/engine/quality";
import { useGameSettings } from "@/state/game-settings";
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

/** A single continuous clock even when the player switches FPS in Settings. */
function FrameCap() {
  const advance = useThree((s) => s.advance);
  useEffect(() => {
    const start = performance.now();
    const shouldRender = frameLimiter();
    let id = requestAnimationFrame(function tick(now) {
      id = requestAnimationFrame(tick); // First, so one failed frame cannot stop the game.
      if (shouldRender(now, targetFps(useGameSettings.getState().frameRate))) {
        advance((now - start) / 1000); // "never" loop wants seconds from 0: clock.elapsedTime starts at 0
      }
    });
    return () => cancelAnimationFrame(id);
  }, [advance]);
  return null;
}

class LocationBoundary extends Component<
  { sceneKey: string; waitForAssets: boolean; children: ReactNode },
  { failed: boolean }
> {
  private readonly assets = this.props.waitForAssets ? createArrivalAssets() : null;
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch() {
    if (useLoader.getState().loader?.mode === "scene") sceneFailed(this.props.sceneKey);
    else failWorldEntry();
  }
  override render() {
    return this.state.failed ? null : (
      <ArrivalContext.Provider value={this.assets}>{this.props.children}</ArrivalContext.Provider>
    );
  }
}
function ReleasedLocation() {
  const id = useLoader((s) => (s.loader?.phase === "releasing" ? s.loader.id : 0));
  useEffect(() => {
    if (id) sceneReleased(id);
  }, [id]);
  return null;
}
function LocationReady({ sceneKey, vehicles }: { sceneKey: string; vehicles: boolean }) {
  const assets = useContext(ArrivalContext);
  const stepped = useRef(false);
  useAfterPhysicsStep(() => {
    stepped.current = true;
  });
  useFrame(() => {
    if (!stepped.current || !markLocationReady(sceneKey)) return;
    const warmup = useVehicleWarmup.getState();
    if (vehicles && !warmup.scene) useVehicleWarmup.setState({ scene: true });
    const loader = useLoader.getState().loader;
    const entering = !useChannels.getState().sceneReady;
    if (!entering && loader?.mode !== "scene") return;
    const teleport = Boolean(useGame.getState().pendingTeleport);
    const ready = !assets || assets.ready(!teleport);
    if (entering && ready && (!vehicles || canEnterVehicleScene()))
      useChannels.setState({ sceneReady: true });
    if (loader?.mode === "scene") sceneRendered(loader.id, sceneKey, teleport, !ready);
  });
  return null;
}

const AirportScene = lazy(() => import("../airport/AirportScene"));
const SeribuScene = lazy(() => import("../seribu/SeribuScene"));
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
  const seribu = place?.art === "seribu";
  const mandalika = place?.art === "mandalika";
  const bromo = place?.art === "bromo";
  const airport = place?.art === "bandara";
  const gang = place?.art === "gang";
  const gangData = useGang((s) => s.data);
  const home = place?.art === "rumah";
  const loadingHome = useHomeDesign((s) => home && s.busy && !s.ready && !s.editing);
  const editor = useWorldEditor();
  const club = place?.art === "klub";
  const showroom = place?.art === "showroom";
  const showroomVenue = place?.key.endsWith("/niaga") ? NIAGA_VENUE : MOTOR_VENUE;
  // Inside a warung only the room renders: the city is skipped entirely (cheap on phones).
  const warung = place?.art === "warung";
  const usaha = place?.art === "usaha";
  const city = place?.art === "kota";
  const vehicles = city || gang || airport || bromo || mandalika;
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
    seribu ||
    mandalika ||
    airport ||
    gang ||
    (!!site && !site.indoor);
  const runtime = editor.mode === "PLAYER";
  const tier = useRenderBudget(selectBudgetTier);
  const sharp = useRenderBudget((s) => s.sharp);
  const low = runtime ? tier === "LOW" : LOW_QUALITY;
  // Removing the environment or the sun shadow recompiles the whole fleet mid-drive.
  const stableLighting = useGameSettings((s) => FAST_TABLET && s.graphics === "AUTO") && runtime;
  const highView = useGame((s) => s.playerPos[1] > 110);
  const view = seribu
    ? { far: 700, fogNear: 150, fogFar: 420 }
    : mandalika
      ? MANDALIKA_VIEW
      : bromo
        ? { far: 28500, fogNear: 1000, fogFar: 21200 }
        : outdoorViewDistance(airport || mountain || (city && highView), low);
  const dungeon = place?.art === "misi";

  return (
    <>
      <Canvas
        style={{ background: SKY }}
        frameloop="never"
        shadows={!low || stableLighting}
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
            <SceneEnvironment
              outdoor={outdoors}
              view={view}
              area={place.art}
              stableLighting={stableLighting}
            />
          </group>
        )}
        {outdoors && (
          <>
            <Rain />
            <Rainbow />
            {(city || gang) && <Snowfall />}
          </>
        )}
        {(!low || stableLighting) && !hall && (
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
          {place && !loadingHome ? (
            <LocationBoundary key={place.key} sceneKey={place.key} waitForAssets={home || gang}>
              <Suspense fallback={null}>
                <Physics
                  debug={editor.canEdit && editor.mode !== "PLAYER" && !!editor.show["colliders"]}
                  gravity={[0, WORLD_GRAVITY, 0]}
                  timeStep={LOW_POWER ? 1 / 30 : 1 / 60}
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
                    ) : seribu ? (
                      <SeribuScene />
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
                    {runtime && !site && !bromo && !seribu && !mandalika && !airport && (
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
                    <LocationReady sceneKey={place.key} vehicles={vehicles} />
                  </group>
                  <Player />
                  {(city || gang) && <BusCollider />}
                  {city && runtime && (
                    <StoreInteriorVisibility outside name="CityBusFleet">
                      <CityBusFleet />
                    </StoreInteriorVisibility>
                  )}
                  <RemotePlayers />
                  {(city || gang || home) && <Pets />}
                  {(city || bromo) && <BarnFind bromo={bromo} />}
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
        <VehicleWarmup vehicles={vehicles} />
        <TravelFilm />
        {city && runtime && <BoatRide />}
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
        <FrameCap />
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
