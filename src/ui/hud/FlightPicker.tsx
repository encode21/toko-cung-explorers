import { PurchaseAmount } from "@/ui/game-ui/PurchaseAmount";
import { useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  PlaneLanding,
  Helicopter,
  Flag,
  MapPin,
  MountainSnow,
  Ship,
} from "lucide-react";
import { Speedometer } from "./VehicleHud";
import { GameButton, GameModal } from "../game-ui/GamePanel";
import { RENTAL_FEE, type Pilot } from "@/game/mountain/flights";
import { useMountain, bookFlight, chooseYacht, BROMO_FARE } from "@/game/mountain/store";
import { useMobility, mobilityNow } from "@/game/mobility/store";
import { useGame } from "@/state/game-store";
import { connectionId } from "@/net/channel-store";
import type { WorldLocation } from "@/game/mountain/model";
import "./flight-picker.css";

function clock(ms: number) {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
}

export function YachtPicker() {
  return (
    <GameModal
      title="Dermaga Cung"
      subtitle="Pilih tujuan yacht · Gratis"
      className="flight-picker"
      bodyClassName="flight-picker-body"
      onClose={() => useMountain.setState({ yachtPicker: false })}
    >
      <div className="flight-choices">
        <section>
          <Flag aria-hidden size={36} />
          <h3>Mandalika</h3>
          <p>Pacu kendaraanmu di sirkuit tepi pantai Lombok.</p>
          <GameButton data-yacht-to="mandalika" onClick={() => chooseYacht("mandalika")}>
            Ke Mandalika
          </GameButton>
        </section>
        <section>
          <MountainSnow aria-hidden size={36} />
          <h3>Gunung Cung</h3>
          <p>Mulai pendakian dari basecamp di tepi pantai.</p>
          <GameButton data-yacht-to="mountain" onClick={() => chooseYacht("mountain")}>
            Ke Gunung Cung
          </GameButton>
        </section>
      </div>
    </GameModal>
  );
}

export function FlightPicker({ from }: { from: WorldLocation }) {
  const order = useMountain((s) => s.boarding);
  const rental = useMobility((s) => s.helicopter);
  const [now, setNow] = useState(mobilityNow);
  useEffect(() => {
    const timer = setInterval(() => setNow(mobilityNow()), 500);
    return () => clearInterval(timer);
  }, []);
  if (!order) return null;
  const { busy, error } = order;
  const city = from === "city";
  const locked = rental && rental.expiresAt > now && rental.connectionId !== connectionId;
  const Destination = city ? MountainSnow : MapPin;
  return (
    <GameModal
      title="Cung Air"
      subtitle={city ? "Helipad Kota" : "Basecamp Gunung Cung"}
      className="flight-picker"
      bodyClassName="flight-picker-body"
      onClose={() => {
        if (!busy) useMountain.setState({ boarding: null });
      }}
    >
      {locked && (
        <p className="flight-warning" role="status">
          {rental.returnFrom ? "Pilot sedang kembali" : "Helikopter sedang disewa"} ·{" "}
          {clock(rental.expiresAt - now)}
        </p>
      )}
      <div className="flight-choices">
        <section>
          <Destination aria-hidden size={36} />
          <h3>{city ? "Gunung Cung" : "Helipad Kota"}</h3>
          <p>
            Langsung pindah ke{" "}
            {city ? "basecamp di pantai Gunung Cung" : "helipad di pusat Jakarta"}.
          </p>
          <GameButton
            data-flight-confirm
            disabled={busy || !!locked}
            onClick={() => void bookFlight("shuttle")}
          >
            Terbang gratis
          </GameButton>
        </section>
        <section>
          <Helicopter aria-hidden size={36} />
          <h3>Sewa EC 135</h3>
          <p>Terbang sendiri hingga 10 menit. Mendarat di tempat datar untuk mengakhiri sewa.</p>
          <GameButton
            data-flight-rent
            aria-label={`Sewa · Rp${RENTAL_FEE.toLocaleString("id-ID")}`}
            disabled={busy || !!locked}
            onClick={() => void bookFlight("rent")}
          >
            <PurchaseAmount amount={RENTAL_FEE} />
          </GameButton>
        </section>
        {city && (
          <section>
            <MountainSnow aria-hidden size={36} />
            <h3>Pos Jemplang, Bromo</h3>
            <p>Terbang langsung ke Pos Jemplang di kaki Bromo.</p>
            <GameButton
              data-flight-bromo
              aria-label={`Terbang · Rp${BROMO_FARE.toLocaleString("id-ID")}`}
              disabled={busy}
              onClick={() => void bookFlight("bromo")}
            >
              <PurchaseAmount amount={BROMO_FARE} />
            </GameButton>
          </section>
        )}
      </div>
      {busy && <p role="status">Menghubungi helipad…</p>}
      {error && (
        <p className="flight-warning" role="alert">
          {error}
        </p>
      )}
      <div className="flight-harbor">
        <Ship size={22} />
        <span>
          Yacht gratis tersedia di{" "}
          {city ? "Dermaga Cung, dekat tempat memancing." : "dermaga barat di pantai basecamp."}
        </span>
        {city && (
          <GameButton
            disabled={busy}
            onClick={() => {
              useMountain.setState({ boarding: null });
              const game = useGame.getState();
              game.setGuidanceMuted(false);
              game.setWaypoint("venue-yacht");
            }}
          >
            Petunjuk
          </GameButton>
        )}
      </div>
    </GameModal>
  );
}

export function PilotHud({ pilot }: { pilot: Pilot }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const reset = () => useMobility.setState({ vertical: 0 });
    const timer = setInterval(() => setNow(Date.now()), 200);
    window.addEventListener("blur", reset);
    return () => {
      clearInterval(timer);
      window.removeEventListener("blur", reset);
      reset();
    };
  }, []);
  return (
    <>
      <div className="drive-ui">
        <div className="drive-nav flight-instruments" role="timer">
          <Helicopter aria-hidden />
          <div>
            <strong>
              {clock(pilot.deadline - now)} · {Math.max(0, Math.round(pilot.y - pilot.ground))} m
            </strong>
            <span>
              {pilot.landing ? "Mendarat…" : pilot.canLand ? "Bisa mendarat" : "Cari area datar"}
            </span>
          </div>
        </div>
      </div>
      <div
        className="vehicle-drive-controls flight-controls"
        role="group"
        aria-label="Kontrol helikopter"
        data-hud-control
      >
        <Speedometer pilot={pilot} />
        <div className="vehicle-drive-buttons">
          {([1, -1] as const).map((direction) => {
            const label = direction === 1 ? "Naik (Spasi)" : "Turun (Ctrl)";
            return (
              <button
                key={direction}
                type="button"
                className="mobile-action-disc vehicle-drive-action"
                data-vehicle-drive-action="lift"
                data-lift={direction}
                title={label}
                aria-label={label}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  useMobility.setState({ vertical: direction });
                }}
                onLostPointerCapture={() => useMobility.setState({ vertical: 0 })}
              >
                {direction === 1 ? <ArrowUp /> : <ArrowDown />}
              </button>
            );
          })}
          <button
            type="button"
            className="mobile-action-disc vehicle-drive-action"
            data-vehicle-drive-action="land"
            disabled={!pilot.canLand || pilot.landing}
            title="Mendarat dan akhiri sewa"
            aria-label="Mendarat"
            onClick={() => {
              pilot.landing = true;
            }}
          >
            <PlaneLanding />
          </button>
        </div>
      </div>
    </>
  );
}
