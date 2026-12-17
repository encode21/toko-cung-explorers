import { DefaultLoadingManager } from "three";
import { Suspense, useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import { Canvas, useFrame } from "@react-three/fiber";
import { Physics } from "@react-three/rapier";
import { ClubScene } from "@/game/club/ClubScene";
import { useWorldEditor } from "@/game/editor/store";
import { DEFAULT_CLUB_TARGETS } from "@/game/club/defaults";
import { useGame } from "@/state/game-store";
import { useClub } from "@/game/club/store";
import { Player } from "@/game/player/Player";
import { useChannels, connectionId } from "@/net/channel-store";
import { useNet } from "@/net/net-store";
import { WORLD_GRAVITY } from "@/game/player/movement";
import { DrinkControl } from "@/ui/hud/DrinkControl";
import { useControls } from "@/game/player/control-state";
import { cancelSocialPoseOnMove } from "@/game/social/social-actions";
import { clubSeatById, VENUE_FLOOR } from "@/game/club/venue-layout";
import type { ClubSnapshot } from "@/game/club/model";
import { looks, useLook } from "./look";
import { CompanionLooksContext } from "@/game/club/companion-appearance";
import { useCustomization } from "./customization";
import { CustomizationPanel } from "./customization-panel";

// In a portable build, resolve only this preview's embedded GLBs. The normal
// development build uses the same public asset paths as the game.
const assets = document.getElementById("club-models");
if (assets) {
  const models: Record<string, string> = JSON.parse(assets.textContent!);
  assets.remove();
  const urls = new Map<string, string>();
  DefaultLoadingManager.setURLModifier((url) => {
    if (urls.has(url)) return urls.get(url)!;
    const encoded = models[url];
    if (!encoded) return url;
    const bytes = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0));
    const local = URL.createObjectURL(new Blob([bytes], { type: "model/gltf-binary" }));
    urls.set(url, local);
    delete models[url];
    return local;
  });
}
const scenes = { sofa: "Sofa", bar: "Bar", stage: "Panggung" };
type View = keyof typeof scenes;
const params = new URLSearchParams(location.search);
const initial: View = params.has("stage") ? "stage" : params.has("bar") ? "bar" : "sofa";
useControls.setState({ playerReady: true });
useNet.setState({ connected: true, name: "Kamu" });
useChannels.setState({
  lease: {
    channel: "CHANNEL-01",
    connectionId,
    playerId: "preview",
    expiresAt: new Date(Date.now() + 3600000).toISOString(),
    realtimeToken: "",
  },
  playing: true,
  sceneReady: true,
});
useWorldEditor.setState({ loaded: true, targets: DEFAULT_CLUB_TARGETS });

// The preview only seeds an isolated room. It does not access a real account or wallet.
function show(view: View) {
  cancelSocialPoseOnMove();
  const stamp = Date.now(),
    endsAt = stamp + 3600000;
  const seatId = view === "bar" ? "club-bar-1" : "club-seat-1-2";
  const members: ClubSnapshot["members"] = Object.fromEntries(
    (["luna", "nara", "kira"] as const).map((performer) => [
      performer,
      {
        name: performer,
        applied: false,
        expiresAt: endsAt,
        dance: null,
        booking: { performer, service: "dance" as const, startedAt: stamp - 1000, endsAt },
      },
    ]),
  );
  members[connectionId] = {
    name: "Kamu",
    applied: false,
    dance: null,
    expiresAt: endsAt,
    ...(view === "stage"
      ? {}
      : { booking: { performer: "mika", service: "cheers", seatId, startedAt: stamp, endsAt } }),
  };
  useClub.setState({
    inside: true,
    outdoor: false,
    data: {
      roomId: "CHANNEL-01",
      serverNow: stamp,
      lighting: "neon",
      members,
      queue: [],
      requests: [],
      waiting: [],
      playbackStatus: "stopped",
      mediaId: null,
      revision: 0,
      queueVersion: 0,
      provider: "mock",
      activeDjId: null,
      startedAt: null,
      positionSeconds: 0,
    },
  });
  const place: [number, number, number] =
    view === "bar" ? [1.8, 2.52 + VENUE_FLOOR, 14.24] : [8.85, 0.83 + VENUE_FLOOR, 1.61];
  useGame.setState({
    overlay: "none",
    sitting: false,
    sittingBenchId: null,
    nearby: null,
    playerPos: place,
    pendingTeleport: view === "stage" ? null : place,
  });
}
show(initial);

function StartSeated() {
  const pending = useRef(true);
  useFrame(() => {
    const game = useGame.getState();
    if (!pending.current || game.pendingTeleport || !clubSeatById(game.nearby?.id)) return;
    pending.current = false;
    if (!game.sitting) game.interact();
  });
  return <Player />;
}
export function App() {
  const [view, setView] = useState(initial);
  const look = useLook();
  const mika = useCustomization((s) => s.mika);
  const change = (v: View) => {
    if (v === view) return;
    show(v);
    setView(v);
  };
  const player = view !== "stage";
  return (
    <>
      <nav className="preview" aria-label="Area klub">
        <span>PRATINJAU KLUB</span>
        {(Object.keys(scenes) as View[]).map((v) => (
          <button key={v} aria-pressed={v === view} onClick={() => change(v)}>
            {scenes[v]}
          </button>
        ))}
      </nav>
      {player && (
        <>
          <nav className="preview compare" aria-label="Karakter utama">
            <span>PEMAIN</span>
            {Object.entries(looks).map(([id, label]) => (
              <a key={id} aria-current={look === id} href={`#${id}`}>
                {label}
              </a>
            ))}
          </nav>
          <CustomizationPanel look={look} />
          <DrinkControl />
          <button id="interact" onClick={() => useGame.getState().interact()}>
            Duduk / berdiri
          </button>
        </>
      )}
      <div className="preview-scene">
        <Canvas
          dpr={[1, 1.5]}
          camera={{ position: [0, VENUE_FLOOR + 1.8, 0], fov: 58, far: 260, near: 0.1 }}
          gl={{ antialias: true, stencil: false }}
        >
          <Suspense fallback={null}>
            <Physics key={view} gravity={[0, WORLD_GRAVITY, 0]} timeStep={1 / 30}>
              <CompanionLooksContext.Provider value={{ mika }}>
                <ClubScene />
              </CompanionLooksContext.Provider>
              {player ? <StartSeated /> : <StageCamera />}
            </Physics>
          </Suspense>
        </Canvas>
      </div>
    </>
  );
}
function StageCamera() {
  useFrame(({ camera }) => {
    camera.position.set(0, VENUE_FLOOR + 1.8, 0);
    camera.lookAt(0, VENUE_FLOOR + 1.9, -5);
  });
  return null;
}
createRoot(document.getElementById("root")!).render(<App />);
