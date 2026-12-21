import type { ReactNode } from "react";
import { LoaderCircle, X } from "lucide-react";
import { performContextAction, type ContextAction } from "@/game/interactions/context-action";
import { putAwaySeed, useKebun } from "@/game/kebun/store";
import { KebunArt } from "./KebunArt";
import "./kebun.css";

export function SeedControls({
  action,
  busy,
  children,
}: {
  action: ContextAction;
  busy: boolean;
  children: ReactNode;
}) {
  const crop = useKebun((s) => s.equipped);
  const qty = useKebun((s) => crop && s.data?.seeds[crop]);
  if (!crop || !qty) return null;
  const label = action.label + " · " + action.title + " · Sisa " + qty + " benih";
  return (
    <div className="context-action kebun-hand" data-hud-control data-context-action>
      <button
        type="button"
        className="kebun-seed-button"
        aria-label={label}
        title={label}
        aria-keyshortcuts="F"
        disabled={busy}
        data-ready={!action.id.endsWith(":move")}
        onClick={() => void performContextAction(action.id)}
      >
        {busy ? <LoaderCircle aria-hidden className="animate-spin" /> : <KebunArt id={crop} seed />}
        {children}
        <strong aria-hidden>×{qty}</strong>
      </button>
      <button
        type="button"
        className="kebun-put-away"
        aria-label="Simpan benih"
        title="Simpan benih"
        onClick={putAwaySeed}
        disabled={busy}
      >
        <X aria-hidden strokeWidth={3.2} />
      </button>
    </div>
  );
}
