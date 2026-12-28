/** @jsxImportSource @/game/jsx */
import { useEffect, type ReactNode } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { useGameSettings } from "@/state/game-settings";
import { useRenderBudget } from "./AdaptiveQuality";
import { frameLimiter, LOW_QUALITY, renderDpr, targetFps } from "./quality";
import { useSceneView, type ViewProps } from "./use-scene-view";

export const SKY = "#b9d8ef";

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

// Budget updates only resize the canvas and adjust lighting. Keep the same child
// elements so React does not rebuild the city, physics and vehicle trees mid-drive.
export function WorldCanvas({ children, ...props }: ViewProps & { children: ReactNode }) {
  const { tier, low, stableLighting, view } = useSceneView(props);
  const sharp = useRenderBudget((s) => s.sharp);
  return (
    <Canvas
      style={{ background: SKY }}
      frameloop="never"
      shadows={!low || stableLighting}
      dpr={props.runtime ? renderDpr(tier, sharp) : low ? 1 : [1, 1.5]}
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
      {children}
      <FrameCap />
    </Canvas>
  );
}
