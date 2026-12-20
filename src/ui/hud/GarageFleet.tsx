import { ArrowLeftRight, CarFront, Check, GripVertical, Plus } from "lucide-react";
import { bayNumber, type GarageSlot } from "@/game/garasi/collection";
import { GameButton } from "@/ui/game-ui/GamePanel";
import { VehicleThumbnail } from "./VehicleThumbnail";
import { useFleetSort } from "./use-fleet-sort";
import "./garage-fleet.css";

interface Props {
  slots: GarageSlot[];
  capacity: number;
  editing: boolean;
  targetBay: number;
  error: string | null;
  saving: boolean;
  onClose: () => void;
  onPick: (index: number) => void;
  onMove: (from: number, to: number) => void;
}

export function GarageFleet({
  slots,
  capacity,
  editing,
  targetBay,
  error,
  saving,
  onClose,
  onPick,
  onMove,
}: Props) {
  const { list, row, preview, position } = useFleetSort(slots.length, onMove);
  const empty = !slots.some(Boolean);
  const title = editing ? `Parkir ${bayNumber(targetBay)}` : "Urutan parkir";
  const hint = editing
    ? "Pilih kendaraan"
    : preview
      ? preview.to < capacity
        ? `Lepas di parkir ${bayNumber(preview.to)}`
        : "Lepas di cadangan"
      : "Tahan lalu geser kartu";

  return (
    <section
      id="garage-fleet"
      className="garage-fleet"
      aria-label={editing ? title : "Koleksi kendaraan"}
    >
      <header>
        <div>
          <strong>{title}</strong>
          {!empty && (
            <small aria-live="polite">
              {preview ? hint : saving ? "Menyimpan susunan…" : error || hint}
            </small>
          )}
        </div>
        <GameButton className={editing ? "game-button-soft" : ""} onClick={onClose}>
          {editing ? "Batal" : "Selesai"}
        </GameButton>
      </header>
      <div ref={list} className="garage-fleet-list" data-sorting={!!preview || undefined}>
        {empty ? (
          <p>{error || "Belum ada kendaraan di koleksi."}</p>
        ) : (
          slots.map((car, index) => {
            if (editing && !car) return null;
            const slot = position(index);
            const parked = slot < capacity;
            const here = editing && index === targetBay;
            const selected = !!car && (editing ? here : parked);
            const draggable = !editing && !!car;
            const description = !car
              ? "Pilih kendaraan"
              : editing
                ? here
                  ? "Terpasang di sini"
                  : parked
                    ? `Parkir ${bayNumber(index)}`
                    : "Cadangan"
                : parked
                  ? car.category
                  : preview
                    ? "Cadangan"
                    : `Cadangan · Pasang di ${bayNumber(targetBay)}`;
            return (
              <button
                type="button"
                key={car?.id ?? `empty-${index}`}
                className="garage-fleet-item"
                data-dragging={preview?.from === index || undefined}
                data-empty={!car || undefined}
                aria-pressed={selected}
                {...row(index, () => onPick(index), draggable)}
              >
                {!editing && (
                  <span className="garage-fleet-grip" aria-hidden="true">
                    {car && <GripVertical size={20} />}
                  </span>
                )}
                <span className="garage-fleet-photo" aria-hidden="true">
                  {car?.image ? (
                    <VehicleThumbnail vehicle={car} alt="" draggable={false} src={car.image} />
                  ) : car ? (
                    <CarFront />
                  ) : (
                    <Plus />
                  )}
                </span>
                <span className="garage-fleet-info">
                  <strong>{car?.name ?? `Parkir ${bayNumber(slot)} kosong`}</strong>
                  <small>{description}</small>
                </span>
                {!editing && parked ? (
                  <span className="garage-fleet-number" aria-label={`Parkir ${bayNumber(slot)}`}>
                    {car && <Check size={14} strokeWidth={3} aria-hidden />}
                    {bayNumber(slot)}
                  </span>
                ) : here ? (
                  <Check size={20} strokeWidth={3} aria-hidden />
                ) : parked && slots[targetBay] ? (
                  <ArrowLeftRight size={19} aria-hidden />
                ) : (
                  <Plus size={19} aria-hidden />
                )}
              </button>
            );
          })
        )}
      </div>
    </section>
  );
}
