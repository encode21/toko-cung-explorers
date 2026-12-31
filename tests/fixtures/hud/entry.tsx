import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { OjekCollisionPreview } from "./ojek-collision";
import { useOjek, ojekCommand, ojekTick, setOnBid } from "@/game/ojek/store";
import { takeEnergy } from "@/game/energy/store";
import { useWarung, receiveOfflineSales } from "@/game/warung/store";
import { useMobility } from "@/game/mobility/store";
import { TollPreview } from "../TollPreview";
import { renderedVehicles } from "@/game/vehicles/runtime";
import { useFishing } from "@/game/fishing/store";
import { currentContextAction, performContextAction } from "@/game/interactions/context-action";
import { dailyFixture } from "./daily";
import { seedStaffFixture } from "./staff";
import { StaffFarewellPreview } from "./staff-farewell";
import {
  useDailyLogin,
  loadDailyLogin,
  claimDailyLogin,
  clearDailyLogin,
} from "@/game/daily/login";
import { useDaily, dailyCommand, openDailyNpc } from "@/game/daily/store";
import { useCameraZoom } from "@/game/player/camera-zoom";
import { useGameplayZoom } from "@/game/player/useGameplayZoom";
import { useState } from "react";
import { GuidancePreview } from "./guidance";
import {
  useTownEvents,
  loadTownEvents,
  acceptTownEvent,
  progressTownEvent,
  claimTownEvent,
} from "@/game/town-events/store";
import { useEasyJobs, startKuli, pickupKarung, dropKarung } from "@/game/easyjobs/store";
import { ActionCameraFixture } from "./action-camera";
import { useKeyboard } from "@/game/player/useKeyboard";
import { DialogueOverlay } from "@/ui/dialogue/DialogueOverlay";
import { PlayerInteractionMenu } from "@/ui/profile/PlayerInteractionMenu";
import React, { useEffect } from "react";
import { LandscapeOrientationGuard } from "@/ui/game-ui/LandscapeOrientationGuard";
import { useWorldViewport } from "@/hooks/use-world-viewport";
import { KioskOverlay } from "@/ui/kiosk/KioskOverlay";
import { SecretDiscoveryCard } from "@/ui/secret/SecretDiscoveryCard";
import { DungeonDialogueOverlay } from "@/ui/dialogue/DungeonDialogueOverlay";
import { QuestGiverDialogueOverlay } from "@/ui/dialogue/QuestGiverDialogueOverlay";
import { QuestCompleteOverlay } from "@/ui/quests/QuestCompleteOverlay";
import { useSecretQuest } from "@/game/secret/store";
import { useDungeonDialogue } from "@/game/dungeon/dialogue-store";
import { useQuestCompletion } from "@/game/core/completion-store";
import { useProfile } from "@/identity/profile-store";
import { avatarFromSeed } from "@/identity/avatar";
import { useTouchDrive } from "@/game/player/touch-drive";
import { useClub } from "@/game/club/store";
import { useWorldEditor } from "@/game/editor/store";
import { connectionId } from "@/net/channel-store";
import { createRoot } from "react-dom/client";
import { Hud } from "@/ui/hud/Hud";
import { useTravelScene } from "@/ui/hud/travel-loader";
import { GameplayHudLayer } from "@/ui/hud/GameplayHudLayer";
import { MobileControls } from "@/ui/hud/MobileControls";
import { useGame } from "@/state/game-store";
import { useHud } from "@/state/hud-store";
import { useNet } from "@/net/net-store";
import { useGameCore } from "@/game/core/store";
import { useControls } from "@/game/player/control-state";
import { useDungeon } from "@/game/dungeon/store";
import { useMissions } from "@/game/missions/store";
import { useChannels } from "@/net/channel-store";
import { getActiveChatEmote, registerChatEmoteGuard } from "@/game/social/social-actions";
import "@/styles.css";

registerChatEmoteGuard(() => null);
window.getActiveChatEmote = getActiveChatEmote;
useNet.setState({
  name: "Cung Explorer",
  connected: true,
  roster: [{ id: "bob", name: "Budi", avatar: avatarFromSeed("bob"), level: 2 }],
});
useControls.setState({ playerReady: true });
useChannels.setState({ playing: true });
takeEnergy({ energy: { value: 78, max: 100, tired: false } });
const boatPreview = new URLSearchParams(location.search).has("boat");
useGame.setState({
  overlay: "none",
  inside: !boatPreview,
  playerPos: boatPreview ? [-564, 1.03, -66] : [0, 0.83, 0],
  nearby: boatPreview ? null : { id: "quest-board", kind: "kiosk", label: "Quest Board" },
});
if (boatPreview) {
  const city = { key: "0/city", art: "kota", title: "Menuju kota", revision: 0 } as const;
  useTravelScene.setState({ mounted: city, target: city, ready: true });
}
const objective = {
  type: "FIND",
  target: "clue",
  label: "Temukan catatan di gudang",
  required: 1,
  position: [12, 0, 12],
  radius: 2,
};
useGameCore.setState({
  snapshot: {
    profile: { player_id: "test", xp: 180, level: 1, title: "Pendatang", missions_completed: 0 },
    wallet: { current_balance: 1250, earned_today: 0 },
    levels: [
      { level: 1, xp: 0, title: "Pendatang" },
      { level: 2, xp: 500, title: "Penjelajah" },
    ],
    quests: [
      {
        id: "test",
        title: "Jejak kiriman yang hilang",
        category: "WORLD",
        available: true,
        cancellable: true,
        repeat_policy: "ONCE",
        description: "Temukan jejak kiriman. ".repeat(20),
        location: "Gudang",
        rewards: { xp: 100, point: 50 },
        prerequisites: { level: 1 },
        objectives: [objective],
      },
    ],
    active: { id: "run", quest_id: "test", status: "ACTIVE", progress: [0] },
    history: [],
    ledger: [],
  },
});
window.channels = useChannels;
window.zoom = useCameraZoom;
window.net = useNet;
window.hud = useHud;
window.fishing = useFishing;
window.contextAction = currentContextAction;
window.performContextAction = performContextAction;
window.daily = useDaily;
Object.assign(window, {
  login: useDailyLogin,
  loadDailyLogin,
  claimDailyLogin,
  clearDailyLogin,
});
window.createDailyFixture = dailyFixture;
Object.assign(window, { seedStaffFixture });
window.dailyCommand = dailyCommand;
window.openDailyNpc = openDailyNpc;
window.game = useGame;
window.receiveOfflineSales = receiveOfflineSales;
Object.assign(window, {
  townEvents: useTownEvents,
  easyJobs: useEasyJobs,
  loadTownEvents,
  acceptTownEvent,
  progressTownEvent,
  claimTownEvent,
  startKuli,
  pickupKarung,
  dropKarung,
});
window.core = useGameCore;
window.dungeon = useDungeon;
window.missions = useMissions;
window.objective = objective;
window.profile = useProfile;
window.secret = useSecretQuest;
window.dialogue = useDungeonDialogue;
window.completion = useQuestCompletion;
window.touchDrive = useTouchDrive;
window.controls = useControls;
window.club = useClub;
window.editor = useWorldEditor;
window.connectionId = connectionId;
window.mounts = 0;
Object.assign(window, {
  ojek: useOjek,
  ojekCommand,
  ojekTick,
  setOnBid,
  warung: useWarung,
  mobility: useMobility,
  renderedVehicles,
});
useProfile.setState({
  profile: {
    id: "test",
    displayName: "Cung Explorer",
    username: "explorer",
    bio: "Penjelajah dunia",
    role: "pengunjung",
    avatar: avatarFromSeed("test"),
    wardrobePresets: { active: 1, slots: {} },
    equippedCharacter: null,
    joinedAt: "2026-01-01",
    updatedAt: "2026-01-01",
  },
  owned: [],
});
// Test-only server persistence across reloads.
const savedQaProfile = sessionStorage.getItem("qa-profile");
if (savedQaProfile) useProfile.setState({ profile: JSON.parse(savedQaProfile) });
const MandalikaPreview = React.lazy(() => import("./mandalika"));
const BoatPreview = React.lazy(() => import("./boat"));
const HomeScenePreview = React.lazy(() =>
  import("./house-scene").then((m) => ({ default: m.HomeScenePreview })),
);
function Fixture() {
  useKeyboard();
  const [zoomCanvas, setZoomCanvas] = useState<HTMLCanvasElement | null>(null);
  useGameplayZoom(zoomCanvas);
  const ref = useWorldViewport();
  const overlay = useGame((s) => s.overlay);
  useEffect(() => {
    window.mounts++;
  }, []);
  if (boatPreview)
    return (
      <main ref={ref} className="world-viewport">
        <LandscapeOrientationGuard>
          <React.Suspense fallback={null}>
            <BoatPreview />
          </React.Suspense>
          <GameplayHudLayer>
            <Hud />
            <MobileControls />
          </GameplayHudLayer>
        </LandscapeOrientationGuard>
      </main>
    );
  return (
    <main
      ref={ref}
      className="world-viewport"
      style={{ background: "linear-gradient(150deg, #738e89, #344e58 60%, #192936)" }}
    >
      <LandscapeOrientationGuard>
        {new URLSearchParams(location.search).has("toll") && <TollPreview />}
        {!new URLSearchParams(location.search).has("guidance") && <ActionCameraFixture />}
        {new URLSearchParams(location.search).has("ojek-collision") && <OjekCollisionPreview />}
        <canvas ref={setZoomCanvas} data-zoom-canvas className="absolute inset-0 h-full w-full" />
        {new URLSearchParams(location.search).has("guidance") && <GuidancePreview />}
        {new URLSearchParams(location.search).has("staff-farewell") && <StaffFarewellPreview />}
        {new URLSearchParams(location.search).has("mandalika") && (
          <React.Suspense fallback={null}>
            <MandalikaPreview />
          </React.Suspense>
        )}
        {new URLSearchParams(location.search).has("house") && (
          <React.Suspense fallback={null}>
            <HomeScenePreview />
          </React.Suspense>
        )}
        <GameplayHudLayer
          panels={
            <>
              <SecretDiscoveryCard />
              <QuestCompleteOverlay />
              <PlayerInteractionMenu />
            </>
          }
        >
          <Hud />
          <MobileControls />
        </GameplayHudLayer>
        {overlay === "kiosk" && <KioskOverlay />}
        {overlay === "dialogue" && <DialogueOverlay />}
        <DungeonDialogueOverlay />
        <QuestGiverDialogueOverlay />
      </LandscapeOrientationGuard>
    </main>
  );
}
createRoot(document.getElementById("root")).render(
  <QueryClientProvider client={new QueryClient()}>
    <Fixture />
  </QueryClientProvider>,
);
