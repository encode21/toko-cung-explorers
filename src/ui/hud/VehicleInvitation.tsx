import { useState } from "react";
import { Check, ChevronDown, UserRoundPlus } from "lucide-react";
import { mobilityCommand } from "@/game/mobility/store";
import { bikeModel, type RideVehicle } from "@/game/vehicles/model";
import { boardVehicle, renderedVehicles } from "@/game/vehicles/runtime";
import { connectionId } from "@/net/channel-store";
import type { RosterEntry } from "@/net/net-store";
import { remoteStates } from "@/net/useWorldChannel";
import { GameButton } from "@/ui/game-ui/GamePanel";
import { PlayerPortrait } from "@/ui/profile/PlayerPortrait";
import "./vehicle-invitation.css";

type Props = { vehicle: RideVehicle; busy: boolean };

function nearby(id: string, vehicle: RideVehicle) {
  const p = remoteStates.get(id);
  const pose = renderedVehicles.get(vehicle.id) ?? vehicle.pose;
  return (
    p &&
    (p.gangId ?? null) === (pose.gang ?? null) &&
    Math.abs(pose.speed) < 0.8 &&
    Math.hypot(p.x - pose.x, p.y - pose.y, p.z - pose.z) < 4
  );
}

export function InvitePassenger({
  vehicle,
  busy,
  vehicles,
  roster,
}: Props & { vehicles: RideVehicle[]; roster: RosterEntry[] }) {
  const [selected, setSelected] = useState("");
  const available = roster.filter(
    (r) =>
      r.id !== connectionId &&
      nearby(r.id, vehicle) &&
      !vehicles.some((v) => v.occupants.some((s) => s.connectionId === r.id)),
  );
  const target = available.find((r) => r.id === selected) ?? available[0];
  if (!target) return null;

  return (
    <div
      className="vehicle-invitation vehicle-invite-driver"
      role="group"
      aria-label="Ajak penumpang"
      data-hud-control
    >
      <PlayerPortrait person={target} />
      {available.length > 1 ? (
        <label className="vehicle-invite-select">
          <strong aria-hidden>{target.name}</strong>
          <ChevronDown size={15} aria-hidden />
          <select
            aria-label="Pilih penumpang"
            value={target.id}
            disabled={busy}
            onChange={(e) => setSelected(e.target.value)}
          >
            {available.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <strong title={target.name}>{target.name}</strong>
      )}
      <GameButton
        disabled={busy}
        onClick={() => {
          if (nearby(target.id, vehicle))
            void mobilityCommand("vehicle-invite", {
              vehicleId: vehicle.id,
              target: target.id,
            });
        }}
      >
        <UserRoundPlus size={17} aria-hidden />
        {bikeModel(vehicle.model) ? "Ajak bonceng" : "Ajak ikut"}
      </GameButton>
    </div>
  );
}

export function PassengerInvitation({
  vehicle,
  busy,
  driver,
  approachingDoor,
}: Props & { driver: RosterEntry | undefined; approachingDoor: boolean }) {
  return (
    <div
      className="vehicle-invitation vehicle-invite-rider"
      role="group"
      aria-label="Ajakan berkendara"
      data-hud-control
    >
      <PlayerPortrait person={driver} />
      <div className="vehicle-invite-info" role="status">
        <strong title={driver?.name}>{driver?.name ?? "Pemain"}</strong>
        <span>
          {approachingDoor
            ? "Menuju pintu…"
            : bikeModel(vehicle.model)
              ? "Bonceng?"
              : vehicle.model === "bromo-jeep"
                ? "Naik jip? Gratis"
                : "Naik mobil?"}
        </span>
      </div>
      <GameButton
        className="game-button-soft"
        disabled={busy}
        onClick={() => void mobilityCommand("vehicle-decline", { vehicleId: vehicle.id })}
      >
        Tolak
      </GameButton>
      {!approachingDoor && (
        <GameButton disabled={busy} onClick={() => void boardVehicle(vehicle, "vehicle-accept")}>
          <Check size={17} aria-hidden />
          Terima
        </GameButton>
      )}
    </div>
  );
}
