import { useEffect } from "react";
import { useHomeDesign } from "@/game/home/design-store";
import { roomLabels } from "@/game/home/finishes";
import { lightRooms, deviceOn, homeInteractions } from "@/game/home/interaction-layout";
import { setPower, useHome } from "@/game/home/store";
import { useHud } from "@/state/hud-store";
import { GameModal } from "@/ui/game-ui/GamePanel";
import { SettingsSwitch } from "@/ui/game-ui/GameSettingsPanel";
import "./home-game.css";

export function HomeLightShortcut() {
  return (
    <button
      type="button"
      data-home-lights
      data-hud-control
      aria-label="Lampu rumah"
      aria-haspopup="dialog"
      className="home-game-shortcut home-light-shortcut"
      onClick={() => useHud.getState().setSheet("home-lights")}
    >
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="33" r="30" fill="#5a4a9c" />
        <circle cx="32" cy="30" r="29" fill="#8b78dc" stroke="#f3edff" strokeWidth="2" />
        <circle cx="32" cy="27" r="20" fill="#ffe27a" opacity=".35" />
        <path
          d="M32 10a16 16 0 0 0-9 29q2 2 2 5h14q0-3 2-5a16 16 0 0 0-9-29Z"
          fill="#ffd23f"
          stroke="#8a5a22"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path
          d="M23 24q1-7 8-8"
          fill="none"
          stroke="#fff6cf"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M26 45h12v5q0 3-3 3h-6q-3 0-3-3Z"
          fill="#eef3f7"
          stroke="#6b5a50"
          strokeWidth="2.5"
        />
      </svg>
      <span>Lampu</span>
    </button>
  );
}

export function HomeLightPanel({ onCloseAutoFocus }: { onCloseAutoFocus: (event: Event) => void }) {
  const inside = useHome((s) => s.inside && !s.guest);
  const powered = useHome((s) => s.powered);
  const design = useHomeDesign();
  const rooms = lightRooms(design);
  const defaults = homeInteractions(design).normallyLit;
  useEffect(() => {
    if (!inside && useHud.getState().sheet === "home-lights") useHud.getState().setSheet(null);
  }, [inside]);
  if (!inside) return null;
  return (
    <GameModal
      title="Lampu rumah"
      className="game-settings-modal home-lights"
      bodyClassName="game-settings-body"
      closeLabel="Tutup Lampu rumah"
      onClose={() => useHud.getState().setSheet(null)}
      onCloseAutoFocus={onCloseAutoFocus}
    >
      <div className="settings-card">
        {rooms.map(({ id, lamps }) => {
          const on = lamps.filter((lamp) => deviceOn(powered, lamp, defaults.has(lamp))).length;
          const all = on === lamps.length;
          return (
            <SettingsSwitch
              key={id}
              label={`${roomLabels[id]} (${on} dari ${lamps.length} menyala)`}
              checked={all}
              onChange={() => setPower(lamps, !all)}
            />
          );
        })}
        {!rooms.length && <p>Belum ada lampu terpasang. Beli dan pasang lewat Atur rumah.</p>}
      </div>
    </GameModal>
  );
}
