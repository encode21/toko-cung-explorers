import { type Mesh } from "three";
import { createRoot } from "react-dom/client";
import { Suspense, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import ArenaScene from "@/game/arena/ArenaScene";
import { ArenaPanel } from "@/ui/hud/arena/ArenaHud";
import { arenaChat, arenaMessage, useArena, type Command } from "@/game/arena/store";
import { RelayChannel } from "@/net/relay";
import "@/styles.css";
import { configureTextBuilder } from "troika-three-text";

// Same local fonts as the game; the default CDN can refuse requests.
configureTextBuilder({ unicodeFontsURL: window.location.origin + "/assets/fonts/noto" });
const query = new URLSearchParams(location.search);
const gun = query.has("gun"),
  id = query.get("id") ?? "p0";
const channel = new RelayChannel(query.get("ws")!, "world:local", id, () => query.get("token"));
const send: Command = (action, args) =>
  void channel.send({ type: "broadcast", event: "arena", payload: { action, ...args } });
channel
  .on("broadcast", { event: "arena_state" }, ({ payload }) => arenaMessage(payload))
  .on("broadcast", { event: "arena_chat" }, ({ payload }) => arenaChat(payload))
  .subscribe();
const frames: number[] = [];
const metrics = { frames, draws: 0, triangles: 0, geometries: 0, field: () => false };
function Stats() {
  const scene = useThree((s) => s.scene);
  // Only the gun maps carry this attribute, and only a map that is in the scene counts.
  metrics.field = () => {
    let found = false;
    scene.traverseVisible((o) => {
      found ||= !!(o as Mesh).geometry?.getAttribute("surface");
    });
    return found;
  };
  useFrame(({ gl }, dt) => {
    if (frames.length < 1200) frames.push(dt * 1000);
    metrics.draws = gl.info.render.calls;
    metrics.triangles = gl.info.render.triangles;
    metrics.geometries = gl.info.memory.geometries;
  });
  return null;
}
export function App() {
  const [active, set] = useState(true);
  Object.assign(window, { arena: useArena, arenaMessage, metrics, scene: set, send });
  return (
    <main
      data-game-ui-root
      className="world-viewport game-ui"
      style={{ width: "100vw", height: "100vh" }}
    >
      <Canvas shadows dpr={1} gl={{ preserveDrawingBuffer: true }}>
        <Stats />
        {active && (
          <Suspense fallback={null}>
            <ArenaScene gun={gun} id={id} />
          </Suspense>
        )}
      </Canvas>
      {active && <ArenaPanel gun={gun} id={id} send={send} exit={() => set(false)} />}
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
