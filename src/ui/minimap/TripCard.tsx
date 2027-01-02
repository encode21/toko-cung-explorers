import { useEffect } from "react";
import { Check, Circle } from "lucide-react";
import { readRoadside, useRoadside } from "@/game/touring/roadside/store";
import {
  BROMO_PAY,
  CONVOY_PAY,
  FULL_PAY,
  STOP_PAY,
  tripBoxes,
  tripDay,
} from "@/game/touring/trip-stops";
import { restAreas } from "@/game/touring/model";

const rupiah = (n: number) => `Rp${n.toLocaleString("id-ID")}`;
const label = (id: string) => restAreas.find((s) => s.id === id)?.label ?? "Bromo";

/** Today's touring card: which stops are in, and what the rest still pays. */
export function TripCard() {
  const trip = useRoadside((s) => s.trip);
  useEffect(readRoadside, []);
  if (!trip) return null;
  const stops = trip.day === tripDay() ? trip.stops : [];
  const rows = [...tripBoxes.map((box) => [...box] as string[]), ["bromo"]];
  return (
    <section className="trip-card" aria-label="Kartu touring hari ini">
      <h4>Kartu touring hari ini</h4>
      <ul>
        {rows.map((box) => {
          const done = box.some((id) => stops.includes(id));
          return (
            <li key={box[0]} data-done={done || undefined}>
              {done ? (
                <Check size={16} aria-label="Sudah" />
              ) : (
                <Circle size={16} aria-label="Belum" />
              )}
              <span>{box.map(label).join(" atau ")}</span>
              <b>{rupiah(box[0] === "bromo" ? BROMO_PAY : STOP_PAY)}</b>
            </li>
          );
        })}
      </ul>
      <p>
        Lima titik sampai Malang memberi bonus {rupiah(FULL_PAY)}. Kalau teman serombongan ada di
        titik yang sama, tambah {rupiah(CONVOY_PAY)} per titik. Bromo dibayar setelah singgah di
        satu titik. Kartu baru tiap hari.
      </p>
    </section>
  );
}
