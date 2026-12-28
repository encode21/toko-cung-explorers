import { useEffect, useState } from "react";
import { useTollRoute } from "@/game/airport/model";
import { tollCar, tollLane } from "@/game/bromo/toll";
import { connectionId } from "@/net/channel-store";
import { ownVehicle, renderedVehicles } from "@/game/vehicles/runtime";
import { GameButton } from "../game-ui/GamePanel";
import "./bromo.css";

/** Shown to the driver approaching Gerbang Tol Cawang: the one lane goes to Bromo or the airport. */
export function TollRoutePicker() {
  const airport = useTollRoute((s) => s.airport);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const timer = setInterval(() => {
      const v = ownVehicle();
      const p = v && renderedVehicles.get(v.id);
      const driving = !!v?.occupants.some((s) => s.seat === 0 && s.connectionId === connectionId);
      const lane = p && tollLane(p);
      setNear(!!lane && driving && tollCar(v) && lane.id === "cawang" && lane.left > -1);
    }, 200);
    return () => clearInterval(timer);
  }, []);
  if (!near) return null;
  const pick = (to: boolean) => useTollRoute.setState({ airport: to });
  return (
    <div className="toll-route-picker" role="group" aria-label="Tujuan tol" data-hud-control>
      <GameButton aria-pressed={!airport} onClick={() => pick(false)}>
        {airport ? "" : "✓ "}Malang · Bromo
      </GameButton>
      <GameButton aria-pressed={airport} onClick={() => pick(true)}>
        {airport ? "✓ " : ""}Bandara Soekarno-Hatta
      </GameButton>
    </div>
  );
}
