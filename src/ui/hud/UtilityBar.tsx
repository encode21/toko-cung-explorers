import { useWarung } from "@/game/warung/store";
import { useModernHud } from "@/state/game-settings";
import { WeatherShortcut } from "./WeatherShortcut";
import { GameClockPill } from "./GameClockPill";
import { HudBalance } from "./HudBalance";
import { usePlayerMoney } from "./use-player-money";
import "./player-status.css";

export function UtilityBar() {
  const { kind, value } = usePlayerMoney();
  const inWarung = useWarung((s) => !!s.inside);
  const modern = useModernHud();
  if (inWarung || value == null) return null;
  return (
    <div data-utility-bar className="mmo-utilitybar">
      <HudBalance kind={kind} value={value} precise={modern} />
    </div>
  );
}

export function WeatherAndClock({
  withDate = false,
  clockOnDash = false,
}: {
  withDate?: boolean;
  clockOnDash?: boolean;
}) {
  return (
    <div className="hud-weather-clock">
      <WeatherShortcut minimal={!withDate} />
      <GameClockPill minimal withDate={withDate} calendarOnly={clockOnDash} />
    </div>
  );
}
