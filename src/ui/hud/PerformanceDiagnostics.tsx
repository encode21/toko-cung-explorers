import { useGameSettings } from "@/state/game-settings";
import { useRenderBudget } from "@/game/engine/AdaptiveQuality";
import { targetFps } from "@/game/engine/quality";
export function PerformanceDiagnostics() {
  const show = useGameSettings((s) => s.diagnostics);
  const target = useGameSettings((s) => targetFps(s.frameRate));
  const { tier, fps, calls, triangles, breakdown, sharp } = useRenderBudget();
  if (!show) return null;
  return (
    <output className="game-performance">
      {fps || "…"} / {target} FPS · {tier}
      {!sharp && " · Detail jauh dikurangi"} · {calls} draw calls · {Math.round(triangles / 1000)}k
      tris
      {breakdown.length > 0 && (
        <>
          <br />
          {breakdown.map((g) => `${g.name} ${g.calls}`).join(" · ")}
        </>
      )}
    </output>
  );
}
