/* eslint-disable react-refresh/only-export-components -- Standalone QA fixture. */
// The real player, physics, HUD and Bromo scene on the Penanjakan 1 terrace.
import { Suspense } from "react";
import { createRoot } from "react-dom/client";
import { Canvas, useThree } from "@react-three/fiber";
import { Physics } from "@react-three/rapier";
import BromoScene from "@/game/bromo/BromoScene";
import { loadBromo } from "@/game/bromo/model";
import { PhotoCapture } from "@/game/photo/PhotoCapture";
import { usePhoto } from "@/game/photo/photo-store";
import { WORLD_GRAVITY } from "@/game/player/movement";
import { Player } from "@/game/player/Player";
import { useControls } from "@/game/player/control-state";
import { SceneEnvironment } from "@/game/time/SceneEnvironment";
import { SkyEnvironment } from "@/game/world/SkyEnvironment";
import { useWorldViewport } from "@/hooks/use-world-viewport";
import { avatarFromSeed } from "@/identity/avatar";
import { useProfile } from "@/identity/profile-store";
import { connectionId, useChannels } from "@/net/channel-store";
import { useNet } from "@/net/net-store";
import { useGame } from "@/state/game-store";
import { useHud } from "@/state/hud-store";
import { GameplayHudLayer } from "@/ui/hud/GameplayHudLayer";
import { Hud } from "@/ui/hud/Hud";
import { MobileControls } from "@/ui/hud/MobileControls";
import "@/styles.css";

const qa = window as Window & Record<string, unknown>;
Object.assign(qa, { game: useGame, hud: useHud, photo: usePhoto, controls: useControls });
useProfile.setState({
  profile: {
    id: "penanjakan-qa",
    displayName: "Wisatawan QA",
    username: "wisatawan-qa",
    bio: "",
    role: "pengunjung",
    avatar: avatarFromSeed("penanjakan-qa"),
    equippedCharacter: null,
    joinedAt: "2026-12-22",
    updatedAt: "2026-12-22",
  },
  owned: [],
});
useNet.setState({ name: "Wisatawan QA", connected: true });
useChannels.setState({ lease: { channel: "CHANNEL-01", connectionId }, playing: true });
const start: [number, number, number] = [-5600, 1260.83, -9632];
useGame.setState({ overlay: "none", playerPos: start, pendingTeleport: start });

function Probe() {
  qa["three"] = useThree();
  return null;
}
function Fixture() {
  const viewport = useWorldViewport();
  return (
    <main
      ref={viewport}
      className="world-viewport game-ui"
      data-game-ui-root
      style={{ height: "100dvh" }}
    >
      <Canvas camera={{ position: [-5600, 1264, -9640], fov: 55, far: 22000 }} dpr={1}>
        <fog attach="fog" args={["#b9d8ef", 800, 22000]} />
        <SceneEnvironment />
        <SkyEnvironment />
        <Suspense fallback={null}>
          <Physics gravity={[0, WORLD_GRAVITY, 0]} timeStep={1 / 60}>
            <BromoScene />
            <Player />
            <Probe />
          </Physics>
        </Suspense>
        <PhotoCapture />
      </Canvas>
      <GameplayHudLayer>
        <Hud />
        <MobileControls />
      </GameplayHudLayer>
    </main>
  );
}
void loadBromo().then(() => createRoot(document.getElementById("root")!).render(<Fixture />));
