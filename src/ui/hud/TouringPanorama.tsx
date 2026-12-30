import { useEffect } from "react";
import { Video, Square, Download, X } from "lucide-react";
import { useGame } from "@/state/game-store";
import { useHud } from "@/state/hud-store";
import { nearest } from "@/game/touring/model";
import {
  panoramaSpot,
  usePanorama,
  clearClip,
  endPanorama,
  startShot,
} from "@/game/touring/panorama";
import { renderedVehicles, useVehicleInput, vehicleEngineOn } from "@/game/vehicles/runtime";
import type { RideVehicle } from "@/game/vehicles/model";
import { GameButton, GameIconButton } from "../game-ui/GamePanel";
import "./touring-panorama.css";

export function TouringPanorama({ vehicle }: { vehicle: RideVehicle }) {
  const { shot, clip } = usePanorama();
  const spot = useGame(({ playerPos: [x, , z] }) => panoramaSpot(nearest(x, z)?.segment));
  const panel = useHud((s) => !!s.sheet);
  const cabin = useVehicleInput((s) => !!s.cabinVehicleId);
  useEffect(() => () => endPanorama(), [vehicle.id]);
  useEffect(() => {
    if (panel || cabin) endPanorama();
  }, [panel, cabin]);
  if (panel || cabin || (!shot && !clip && !spot)) return null;
  function begin() {
    const error = vehicleEngineOn(vehicle)
      ? startShot(vehicle.id, renderedVehicles.get(vehicle.id) ?? vehicle.pose)
      : "Nyalakan mesin dulu.";
    if (error) useGame.getState().setToast(error);
  }
  return (
    <div className="touring-panorama game-light" data-hud-control>
      {shot ? (
        <GameButton onClick={endPanorama}>
          <Square size={13} fill="currentColor" />
          Stop · Kemudi otomatis
        </GameButton>
      ) : clip ? (
        <>
          <a
            className="game-button"
            href={clip.url}
            download={"Touring-" + Date.now() + "." + clip.ext}
          >
            <Download size={16} />
            Simpan video
          </a>
          <GameIconButton label="Tutup rekaman" onClick={clearClip}>
            <X size={16} />
          </GameIconButton>
        </>
      ) : (
        <GameButton onClick={begin} title={spot + " · Kemudi otomatis 12 detik"}>
          <Video size={17} />
          Rekam panorama
        </GameButton>
      )}
    </div>
  );
}
