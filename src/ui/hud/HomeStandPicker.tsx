import { useEffect, useState } from "react";
import { CarFront, Check, Bike } from "lucide-react";
import { ownedVehicles, type GarageVehicle } from "@/game/garasi/collection";
import { garasiCommand, useGarasi } from "@/game/garasi/store";
import { homeItem, type Placement } from "@/game/home/design";
import { useHomeDesign } from "@/game/home/design-store";
import { fitsStand } from "@/game/home/stand-vehicles";
import { GameButton, GameModal } from "@/ui/game-ui/GamePanel";
import { VehicleThumbnail } from "./VehicleThumbnail";
import "./home-stand.css";

function VehicleChoices({
  moving,
  stand,
  close,
}: {
  moving: Placement;
  stand: string;
  close: () => void;
}) {
  const { data, busy, error } = useGarasi();
  const placements = useHomeDesign((s) => s.placements);
  const kind = stand === "motor" ? "motor" : "mobil";
  useEffect(() => {
    void garasiCommand("read");
  }, []);
  const vehicles = data ? ownedVehicles(data).filter((v) => fitsStand(stand, v)) : [];
  const used = new Set(placements.filter((p) => p.id !== moving.id).map((p) => p.vehicleId));
  function select(vehicle?: GarageVehicle) {
    const state = useHomeDesign.getState();
    if (state.busy || state.moving?.id !== moving.id || (vehicle && used.has(vehicle.id))) return;
    const piece = { ...state.moving };
    if (vehicle) piece.vehicleId = vehicle.id;
    else delete piece.vehicleId;
    // The draft keeps only a vehicle ID. Do not modify parking, ownership or the purchase price.
    useHomeDesign.setState({
      moving: piece,
      displayVehicles: vehicle
        ? { ...state.displayVehicles, [vehicle.id]: vehicle }
        : (state.displayVehicles ?? {}),
    });
    close();
  }
  return (
    <GameModal
      title={"Pilih " + kind}
      className="game-light house-dialog house-stand-dialog"
      onClose={close}
      footer={
        moving.vehicleId ? (
          <GameButton onClick={() => select()}>Kosongkan etalase</GameButton>
        ) : null
      }
    >
      {busy ? (
        <p role="status">Memuat koleksi…</p>
      ) : error ? (
        <div role="alert">
          <p>{error}</p>
          <GameButton onClick={() => void garasiCommand("read")}>Coba lagi</GameButton>
        </div>
      ) : !vehicles.length ? (
        <p>Belum ada {kind} di koleksi. Kamu tetap bisa memasang etalase kosong.</p>
      ) : (
        <div className="house-stand-list">
          {vehicles.map((v) => (
            <button
              type="button"
              key={v.id}
              disabled={used.has(v.id)}
              aria-pressed={moving.vehicleId === v.id}
              onClick={() => select(v)}
            >
              <VehicleThumbnail vehicle={v} src={v.image} alt="" />
              <span>{v.name}</span>
              {moving.vehicleId === v.id && <Check aria-hidden />}
              {used.has(v.id) && <small>Sudah dipajang</small>}
            </button>
          ))}
        </div>
      )}
    </GameModal>
  );
}

export function HomeStandPicker({ moving }: { moving: Placement }) {
  const [open, setOpen] = useState(false);
  const stand = homeItem(moving.itemId)?.stand;
  if (!stand) return null;
  const Icon = stand === "motor" ? Bike : CarFront;
  return (
    <>
      <GameButton
        className="house-stand-button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
      >
        <Icon size={18} aria-hidden />
        {(moving.vehicleId ? "Ganti " : "Pilih ") + (stand === "motor" ? "motor" : "mobil")}
      </GameButton>
      {open && <VehicleChoices moving={moving} stand={stand} close={() => setOpen(false)} />}
    </>
  );
}
