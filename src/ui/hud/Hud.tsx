import { endCinemaIntro, useCinemaIntro } from "@/game/entertainment/cinema-intro";
import { CommunityRuntime } from "./community/CommunityRuntime";
import { BromoHud } from "./BromoHud";
import { RoadsideHud } from "./RoadsideHud";
import { JetCharterPanel } from "./JetCharterPanel";
import { TollRoutePicker } from "./TollRoutePicker";
import { MonasLift } from "./MonasLift";
import { WorkshopHud } from "./WorkshopHud";
import { useWorkshop } from "@/game/vehicles/workshop";
import { SpendingNotice } from "./SpendingNotice";
import { GameUpdateNotice } from "./GameUpdateNotice";
import { VenueHud } from "./VenueHud";
import { useVisit } from "@/game/venues/store";
import { useDriving } from "@/game/navigation/drive-guide";
import { useModernHud } from "@/state/game-settings";
import "./modern-hud.css";
import { DrivingHud } from "./DrivingHud";
import { GangRuntime } from "@/game/gang/GangRuntime";
import { IncidentRuntime } from "@/game/incidents/IncidentRuntime";
import { useMountain } from "@/game/mountain/store";
import { MountainRuntime } from "@/game/mountain/MountainRuntime";
import { MountainHud } from "./MountainHud";
import { BusRideCaption } from "./BusRideCaption";
import { LrtHud } from "./LrtHud";
import { MinigamesHud } from "./MinigamesHud";
import { OjekBidCard } from "./OjekBidCard";
import { PhoneWorldNotices } from "./PhoneWorldNotices";
import { ParkingPanorama } from "./TouringPanorama";
import { VehicleHud } from "./VehicleHud";
import { VehicleVoiceRuntime, VoiceStatus } from "./VehicleVoice";
import { TruckHud } from "./TruckHud";
import { MissionNotifications } from "./MissionNotifications";
import { ContextActionButton } from "./ContextActionButton";
import { FlightControls, MobilityHud } from "./MobilityHud";
import { useFishing } from "@/game/fishing/store";
import { FishingHud } from "./FishingHud";
import { EasyJobsHud } from "./EasyJobsHud";
import { PasarHud } from "./PasarHud";
import { KebunHud } from "./KebunHud";
import { PetHud } from "./PetHud";
import { BarnHud } from "./BarnHud";
import { GardenShortcut, KebunRuntime } from "./GardenShortcut";
import { StaffRuntime } from "@/game/staff/StaffRuntime";
import { CourierAlert } from "./CourierAlert";
import { DisasterAlert } from "./DisasterAlert";
import { DailyRecapCard } from "./DailyRecapCard";
import { PrologRuntime } from "@/game/prolog/PrologRuntime";
import { JourneyRuntime } from "@/game/journey/JourneyRuntime";
import { RewardNotice } from "./RewardNotice";
import { RestInvite, TiredEffect } from "./TiredNotice";
import { useHudClear } from "./use-hud-clear";
import { NewcomerReward } from "@/ui/quests/NewcomerReward";
import { StoryRuntime } from "@/game/story/StoryRuntime";
import { DailyRuntime } from "@/game/daily/DailyRuntime";
import { GameToast } from "@/ui/game-ui/GamePrimitives";
import { PerformanceDiagnostics } from "./PerformanceDiagnostics";
import { ClubHud } from "./ClubHud";
import { WarungHud } from "./WarungHud";
import { DeliveryTracking } from "./DeliveryTracking";
import { NiagaDealerPanel } from "./NiagaDealerPanel";
import { useWarung } from "@/game/warung/store";
import { useHome } from "@/game/home/store";
import { isPetHouse } from "@/game/pets/layout";
import { isNiagaRoom, isShowroomRoom } from "@/game/showroom/layout";
import { UsahaHud } from "./UsahaHud";
import { WarungSfx } from "@/game/warung/WarungSfx";
import { ClubMusicControls } from "./ClubMusicControls";
import { useDungeon } from "@/game/dungeon/store";
import { useEffect } from "react";
import { useGame } from "@/state/game-store";
import { useHud } from "@/state/hud-store";
import { useProfile } from "@/identity/profile-store";
import { mapAnnouncementSeen } from "./announcements";
import { useNet } from "@/net/net-store";
import { useMobileHudLayout } from "@/hooks/use-mobile-hud";
import { AmbientMusic } from "@/game/audio/AmbientMusic";
import { EnergyRuntime } from "@/game/energy/EnergyRuntime";
import { PlayerStatus } from "./PlayerStatus";
import { UtilityBar, WeatherAndClock } from "@/ui/hud/UtilityBar";
import { WeatherShortcut } from "./WeatherShortcut";
import { HomeEditor, HomeEditShortcut } from "./HomeEditor";
import { HomeGameShortcut } from "./HomeGamePanel";
import { HomeLightShortcut } from "./HomeLightPanel";
import { StopGuidanceButton } from "./StopGuidanceButton";
import { ActionDock } from "@/ui/hud/ActionDock";
import { useFeedSources } from "@/ui/hud/EventFeed";
import { HudSheetHost } from "@/ui/hud/HudSheet";
import { ChatPreview } from "./ChatPreview";
import { Minimap } from "@/ui/minimap/Minimap";
import { useNpcConversation } from "@/hooks/use-npc-conversation";
import { DungeonHud } from "./DungeonHud";
import { ClipRecorder, RekamButton } from "./Rekam";

function Toast() {
  const toast = useGame((s) => s.toast);
  const setToast = useGame((s) => s.setToast);
  useEffect(() => {
    if (!toast) return;
    // Long enough to read a sentence; anything that must not be missed goes to the phone inbox.
    const t = setTimeout(() => setToast(null), 6500);
    return () => clearTimeout(t);
  }, [toast, setToast]);
  if (!toast) return null;
  return <GameToast>{toast}</GameToast>;
}

/** HUD kota virtual: header lokasi, utilitas, peta, feed, konteks, dock, sheet. */
export function Hud() {
  const modern = useModernHud();
  const visiting = useVisit((s) => !!s.visit);
  const inWarung = useWarung((s) => !!s.inside);
  const guest = useHome((s) => !!s.guest);
  const inHome = useHome((s) => s.inside);
  const inShowroom = useGame(
    (s) =>
      isPetHouse(s.playerPos[0], s.playerPos[2]) ||
      isShowroomRoom(s.playerPos[0], s.playerPos[2]) ||
      isNiagaRoom(s.playerPos[0], s.playerPos[2]),
  );
  const walkingMap = modern && !inHome && !inShowroom;
  const dungeon = useDungeon((s) => !!s.data?.instance);
  const piloting = useMountain((s) => !!s.flight?.pilot);
  const driving = useDriving() || piloting;
  const servicing = useWorkshop((s) => !!s.service);
  const { touch } = useMobileHudLayout();
  const overlay = useGame((s) => s.overlay);
  const talking = useNpcConversation();
  const sheet = useHud((s) => s.sheet);
  // Re-read on every sheet change: opening the world map marks it seen.
  const newMap = !mapAnnouncementSeen(useProfile((s) => s.profile?.id));
  const setSheet = useHud((s) => s.setSheet);
  const setChatOpen = useNet((s) => s.setChatOpen);
  useFeedSources();

  useEffect(() => setChatOpen(sheet === "chat"), [sheet, setChatOpen]);
  useEffect(() => {
    if (overlay !== "none" || talking) setSheet(null);
  }, [overlay, talking, setSheet]);

  const fishing = useFishing((s) => s.open);
  const clear = useHudClear();
  const preview = useCinemaIntro((s) => s.active);
  const playing = overlay === "none" && !talking;

  return (
    <>
      {/* Keep dungeon transitions and completion effects mounted independently of detail panels. */}
      <HomeEditor />
      <SpendingNotice />
      <DungeonHud />
      <MountainRuntime />
      <IncidentRuntime />
      <PhoneWorldNotices />
      {preview && (
        <button
          type="button"
          data-hud-control
          aria-label="Lewati pembuka bioskop"
          className="pointer-events-auto absolute inset-0 z-50 cursor-pointer bg-transparent"
          onClick={endCinemaIntro}
        />
      )}
      <div
        style={preview ? { display: "none" } : undefined}
        className="mmo-hud pointer-events-none absolute inset-0 z-20 select-none"
        data-angling={(fishing && !sheet && playing) || undefined}
        data-touch={touch}
        data-modern={modern || undefined}
        data-dungeon={dungeon || undefined}
      >
        <TiredEffect />
        {!visiting && !inWarung && <FishingHud />}
        <AmbientMusic />
        <VenueHud />
        <MonasLift />
        {playing && !visiting && !sheet && !inWarung && <WorkshopHud />}
        <PrologRuntime />
        <DailyRuntime />
        <StoryRuntime />
        <JourneyRuntime />
        <NewcomerReward visible={playing && !dungeon} />
        <StaffRuntime />
        <GangRuntime />
        <CommunityRuntime />
        <EnergyRuntime />
        <MissionNotifications />
        <ClubHud />
        <WarungHud />
        <DeliveryTracking />
        <NiagaDealerPanel />
        <UsahaHud />
        <WarungSfx />
        <DisasterAlert />
        <CourierAlert visible={playing && !sheet} />
        <DailyRecapCard visible={playing && !sheet} />
        <div
          className="mmo-topbar"
          data-phone-open={sheet === "phone" || undefined}
          style={{
            display:
              visiting ||
              driving ||
              sheet === "camera" ||
              sheet === "hotkeys" ||
              sheet === "bowling" ||
              sheet === "tackle-shop" ||
              inWarung
                ? "none"
                : undefined,
          }}
        >
          <div className="mmo-player-cluster">
            <PlayerStatus />
            <UtilityBar />
          </div>
          <div className="mmo-utilities">
            {playing && !sheet && !inWarung && (
              <>
                {!dungeon && <ClubMusicControls />}
                {!piloting && !servicing && !visiting && !dungeon && !driving && <FlightControls />}
                <div
                  className="mmo-map-controls"
                  data-home={inHome || undefined}
                  data-map-available={walkingMap || undefined}
                >
                  {inHome && !guest && !visiting && !dungeon && (
                    <>
                      <HomeEditShortcut />
                      <HomeLightShortcut />
                      <GardenShortcut />
                      <HomeGameShortcut />
                    </>
                  )}
                  {modern ? <WeatherAndClock withDate /> : <WeatherShortcut />}
                  {walkingMap && !driving && !visiting && !dungeon && (
                    <StopGuidanceButton walkingMap />
                  )}
                  {!modern && !inHome && !inShowroom && (
                    <span className="relative shrink-0">
                      <button
                        type="button"
                        data-hud-control
                        onClick={() => setSheet("map")}
                        aria-label="Perbesar peta"
                        aria-keyshortcuts="M"
                        className="mmo-minimap pointer-events-auto shrink-0"
                      >
                        <Minimap size={72} range={64} round />
                      </button>
                      {newMap && (
                        <span className="mmo-new-badge" aria-hidden="true">
                          Baru
                        </span>
                      )}
                    </span>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
        {/* Keep activity effects mounted, but the warung owns its interior HUD. */}
        <div
          data-world-activity-hud
          style={{ display: visiting || inWarung ? "none" : "contents" }}
          inert={inWarung}
          aria-hidden={inWarung || undefined}
        >
          <MountainHud />
          <EasyJobsHud />
          <PasarHud />
          <KebunRuntime />
          <KebunHud />
          <PetHud />
          <BarnHud />
          <TruckHud />
        </div>
        {/* The guide's dialogue portals out of the hidden gameplay layer. */}
        {overlay === "none" && !visiting && !inWarung && <BromoHud />}
        {overlay === "none" && !visiting && !inWarung && <JetCharterPanel />}
        <BusRideCaption />
        <LrtHud />
        {playing &&
          !servicing &&
          !sheet &&
          !inWarung &&
          !visiting &&
          (driving ? <DrivingHud touch={touch} /> : <ChatPreview />)}
        {playing && !piloting && !servicing && !sheet && !dungeon && !inWarung && !visiting && (
          <>
            <MobilityHud />
            <VehicleHud touch={touch} />
            <VoiceStatus />
            <OjekBidCard floating />
            <MinigamesHud />
            {!driving && <ParkingPanorama />}
            {!driving && <RekamButton />}
          </>
        )}

        <VehicleVoiceRuntime />
        {!inWarung && <ContextActionButton />}
        {!sheet && <ClipRecorder />}
        {sheet !== "camera" && (
          <div className="hud-notifications">
            {playing && driving && !servicing && !sheet && !visiting && !inWarung && (
              <TollRoutePicker />
            )}
            {overlay === "none" && !visiting && !inWarung && !sheet && <RoadsideHud />}
            <Toast />
            <RewardNotice visible={playing && !dungeon && !servicing} />
            <RestInvite
              visible={playing && clear && !inWarung && !sheet && !dungeon && !servicing}
            />
            <GameUpdateNotice visible={playing && !sheet && !servicing} />
          </div>
        )}
        {sheet !== "camera" && <PerformanceDiagnostics />}
        {playing && <HudSheetHost />}
        {playing &&
          sheet !== "tackle-shop" &&
          sheet !== "camera" &&
          sheet !== "hotkeys" &&
          !inWarung &&
          !visiting &&
          !driving && <ActionDock inHome={inHome} walkingMap={walkingMap} />}
      </div>
    </>
  );
}
