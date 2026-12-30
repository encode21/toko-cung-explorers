import { useEffect } from "react";
import { Camera, Video, Square, Download, X } from "lucide-react";
import { useGame } from "@/state/game-store";
import { useHud } from "@/state/hud-store";
import { parkingAt } from "@/game/touring/parking";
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

export function ParkingPanorama({ vehicle }: { vehicle?: RideVehicle }) {
  const stop = useGame(({ playerPos: [x, , z] }) => parkingAt(x, z));
  if (!stop) return null;
  function open() {
    const p = vehicle && (renderedVehicles.get(vehicle.id) ?? vehicle.pose);
    if (p && (Math.abs(p.speed) > 0.1 || !parkingAt(p.x, p.z))) {
      useGame.getState().setToast("Berhenti dulu di petak parkir.");
      return;
    }
    useHud.getState().setSheet("camera", "parking");
  }
  return (
    <div className="touring-panorama game-light" data-hud-control>
      <GameButton onClick={open} title={stop.label}>
        <Camera size={17} /> Panorama udara
      </GameButton>
    </div>
  );
}

export function TouringPanorama({ vehicle }: { vehicle: RideVehicle }) {
  const { shot, clip } = usePanorama();
  const spot = useGame(({ playerPos: [x, , z] }) => panoramaSpot(nearest(x, z)?.segment));
  const panel = useHud((s) => !!s.sheet);
  const cabin = useVehicleInput((s) => !!s.cabinVehicleId);
  useEffect(() => () => endPanorama(), [vehicle.id]);
  useEffect(() => {
    if (panel || cabin) endPanorama();
  }, [panel, cabin]);
  const parking = useGame(({ playerPos: [x, , z] }) => parkingAt(x, z));
  if (panel || cabin) return null;
  if (!shot && !clip && parking) return <ParkingPanorama vehicle={vehicle} />;
  if (!shot && !clip && !spot) return null;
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
