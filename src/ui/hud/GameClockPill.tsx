import { CalendarDays, Moon, Sun } from "lucide-react";
import { gameDateLabel, shortGameDateLabel } from "@/game/time/calendar";
import { useSceneTime } from "@/game/time/scene-time";
import { useHud } from "@/state/hud-store";

export function GameClockPill({
  minimal = false,
  calendarOnly = false,
  withDate = true,
}: { minimal?: boolean; withDate?: boolean; calendarOnly?: boolean } = {}) {
  const time = useSceneTime((s) => s.currentTime);
  const night = useSceneTime((s) => s.timeOfDay === "EVENING" || s.timeOfDay === "NIGHT");
  const now = Date.now();
  const Icon = night ? Moon : Sun;

  return (
    <button
      type="button"
      data-hud-control
      className={minimal ? "mmo-clock-shortcut" : "mmo-clock-pill"}
      aria-label={`Jam ${time}, ${gameDateLabel(now)}. Buka kalender`}
      aria-haspopup="dialog"
      onClick={() => useHud.getState().setSheet("calendar")}
    >
      {calendarOnly ? (
        <CalendarDays size={20} aria-hidden />
      ) : (
        <span className="mmo-clock-time">
          {!minimal && <Icon size={14} aria-hidden="true" />}
          {time.replace(":", ".")}
        </span>
      )}
      {withDate && <span className="mmo-clock-date">{shortGameDateLabel(now)}</span>}
    </button>
  );
}
