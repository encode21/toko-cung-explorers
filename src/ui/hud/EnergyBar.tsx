import { useEffect, useRef, useState } from "react";
import { useEnergy } from "@/game/energy/store";
import { energyBand } from "@/game/energy/model";
import { Zap } from "lucide-react";
import { useModernHud } from "@/state/game-settings";
import "./tired-notice.css";

const COLOR = { ok: "#4fc36a", tired: "#f08a24", critical: "#e0443a" };
/** ⚡ energy line inside the player card, right under the EXP bar; hidden while energy is off. */
export function EnergyBar() {
  const e = useEnergy();
  const modern = useModernHud();
  const value = Math.round(e.value);
  const current = e.enabled ? value : null;
  const before = useRef(current);
  const [drop, setDrop] = useState({ id: 0, amount: 0 });
  useEffect(() => {
    const amount = (before.current ?? 0) - (current ?? 0);
    if (current !== null && amount > 0) setDrop((d) => ({ id: d.id + 1, amount }));
    before.current = current;
  }, [current]);
  if (!e.enabled) return null;
  return (
    <span
      className="mmo-energy"
      role="meter"
      aria-label={`Energi ${value} dari ${e.max}`}
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={e.max}
    >
      <span aria-hidden className="mmo-energy-icon">
        {modern ? <Zap size={14} fill="currentColor" /> : "⚡"}
      </span>
      <span className="mmo-energy-track">
        <span
          style={{
            width: `${Math.max(0, Math.min(100, (value / e.max) * 100))}%`,
            background: modern && energyBand(e) === "ok" ? "#54ddbc" : COLOR[energyBand(e)],
          }}
        />
      </span>
      <span className="mmo-energy-value">
        {value}
        {modern && <span>/{e.max}</span>}
      </span>
      {drop.id > 0 && (
        <b key={drop.id} aria-hidden className="energy-drop">
          −{drop.amount}
        </b>
      )}
    </span>
  );
}
