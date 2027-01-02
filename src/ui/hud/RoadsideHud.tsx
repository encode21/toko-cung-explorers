import { useEffect, useState } from "react";
import { Camera, Flag, Ship, MoveUp, Package, Wrench, X } from "lucide-react";
import { PATCH_PRICE, nearestWorkshop, stallById } from "@/game/touring/roadside/places";
import {
  PATCH_ROUNDS,
  dropParcel,
  payPatch,
  pressPatch,
  repeatPatch,
  startPatch,
  stopPatch,
  useRoadside,
  visitTripStop,
} from "@/game/touring/roadside/store";
import { isBerthSeat, isLaunchSeat } from "@/game/touring/launch";
import { launchClock, nextLaunch } from "@/game/touring/patenggang";
import { waveSeconds } from "@/game/swimming/wave-contact";
import { connectionId } from "@/net/channel-store";
import { mobilityNow, useMobility } from "@/game/mobility/store";
import { vehicleFor } from "@/game/vehicles/model";
import { renderedVehicles } from "@/game/vehicles/runtime";
import { useGame } from "@/state/game-store";
import { useHud } from "@/state/hud-store";
import { GameButton, GameIconButton } from "@/ui/game-ui/GamePanel";
import { TimingRing } from "./TimingRing";
import "./roadside.css";

const far = (m: number) =>
  m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1).replace(".", ",")} km`;
const rupiah = (n: number) => `Rp${n.toLocaleString("id-ID")}`;

function Way({ to }: { to: readonly number[] }) {
  const [x, , z] = useGame((s) => s.playerPos);
  const facing = useGame((s) => s.playerYaw);
  const turn = facing - Math.atan2(to[0]! - x, to[2]! - z);
  return <MoveUp size={18} aria-hidden style={{ transform: `rotate(${turn}rad)` }} />;
}

/** Flat tyre, emergency patch and the parcel in hand on the touring road. */
export function RoadsideHud() {
  useEffect(() => {
    const timer = setInterval(() => void visitTripStop(), 1000);
    return () => clearInterval(timer);
  }, []);
  const aboard = useGame((s) => s.sitting && isLaunchSeat(s.sittingBenchId));
  const shown = useRoadside((s) => !!(s.flat || s.patch || s.parcel || s.arrival));
  return shown || aboard ? <Cards /> : null;
}

const clock = (s: number) =>
  s < 60
    ? `${Math.ceil(s)} dtk`
    : `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** When the lake boat under the player leaves, and when it is back. */
function BoatCard({ seat }: { seat: string }) {
  const seconds = waveSeconds(mobilityNow());
  const moored = isBerthSeat(seat);
  const { docked, left } = launchClock(seconds, Number(seat.split("-")[1]) || 0);
  let title = docked ? `Berangkat dalam ${clock(left)}` : "Keliling pulau";
  let note = docked
    ? "Tetap duduk · tekan lompat untuk turun"
    : `Sampai di dermaga ${clock(left)} lagi · lompat untuk kembali`;
  if (moored) {
    title = "Perahu ini tidak berangkat";
    note = `Ke ujung dermaga tengah · berangkat ${clock(nextLaunch(seconds))} lagi`;
  }
  return (
    <div className="roadside-card roadside-boat" role="status">
      <Ship size={20} aria-hidden />
      <span>
        <b>{title}</b>
        <small>{note}</small>
      </span>
    </div>
  );
}

function Cards() {
  const { flat, tyres, patch, wheel, parcel, busy, helping, arrival } = useRoadside();
  const ride = useMobility((s) => vehicleFor(s.vehicles ?? [], connectionId));
  const [x, , z] = useGame((s) => s.playerPos);
  const seat = useGame((s) => (s.sitting ? s.sittingBenchId : null));
  const [, tick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => {
      repeatPatch();
      tick((n) => n + 1);
    }, 250);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (!patch) return;
    const key = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement | null)?.closest?.("input, textarea, [contenteditable]")) return;
      if (e.repeat || (e.code !== "KeyE" && e.code !== "Space" && e.code !== "Escape")) return;
      e.preventDefault();
      e.stopPropagation();
      if (e.code === "Escape") stopPatch();
      else pressPatch();
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [patch]);
  // Selling or swapping the vehicle also ends its puncture.
  const gone = useMobility((s) => !!flat && !!s.vehicles && !s.vehicles.some((v) => v.id === flat));
  useEffect(() => {
    if (!gone) return;
    stopPatch();
    useRoadside.setState({ flat: null, tyres: [] });
  }, [gone]);
  const speed = ride ? Math.abs(renderedVehicles.get(ride.id)?.speed ?? 0) : 0;
  const shop = nearestWorkshop(x, z);
  // The card stays while the driver stands next to the vehicle.
  const parked = useMobility((s) => s.vehicles?.find((v) => v.id === flat));
  const spot = parked && (renderedVehicles.get(parked.id) ?? parked.pose);
  const beside = ride ? ride.id === flat : !!spot && Math.hypot(spot.x - x, spot.z - z) < 9;
  // Walking off ends the repair, so its keys go back to the player.
  const left =
    !!patch &&
    (helping ? Math.hypot(helping.site.p[0] - x, helping.site.p[2] - z) > 14 : !!ride || !beside);
  useEffect(() => {
    if (left) stopPatch();
  }, [left]);
  const target = parcel && stallById.get(parcel.to);
  const atShop = !!shop && shop.distance < 15;
  if (patch)
    return (
      <div className="roadside-patch" role="dialog" aria-label="Tambal ban">
        <TimingRing
          key={patch.start}
          target={patch.target}
          start={patch.start}
          clock={Date.now}
          title={`${wheel} · ${patch.round + 1}/${PATCH_ROUNDS}`}
          action={["Cabut", "Tambal", "Pompa"][patch.round]!}
        />
        <div>
          <GameButton className="roadside-press" onPointerDown={() => pressPatch()}>
            Tekan saat hijau
          </GameButton>
          <GameIconButton className="roadside-cancel" label="Batal menambal" onClick={stopPatch}>
            <X size={18} aria-hidden />
          </GameIconButton>
        </div>
      </div>
    );
  const closeTrip = () => useRoadside.setState({ arrival: null });
  return (
    <div className="roadside-hud">
      {seat && isLaunchSeat(seat) && <BoatCard seat={seat} />}
      {arrival && (
        <div className="roadside-card" role="status">
          <Flag size={18} aria-hidden />
          <span>
            <b>{arrival.title}</b>
            <small>{arrival.note}</small>
          </span>
          <GameButton
            disabled={speed > 1}
            onClick={() => {
              closeTrip();
              useHud.getState().setSheet("camera");
            }}
          >
            <Camera size={16} aria-hidden /> Foto bareng
          </GameButton>
          <GameIconButton label="Tutup" onClick={closeTrip}>
            <X size={16} aria-hidden />
          </GameIconButton>
        </div>
      )}
      {flat && beside && !wheel && (
        <div className="roadside-card" data-alert role="status">
          <Wrench size={18} aria-hidden />
          <span>
            <b>{tyres.length > 1 ? `${tyres.length} ban bocor` : "Ban bocor"}</b>
            {shop && !atShop ? (
              <small>
                Tambal ban {far(shop.distance)} <Way to={shop.item.p} />
              </small>
            ) : (
              <small>{speed > 1 ? "Berhenti di tambal ban" : "Bang Jali siap menambal"}</small>
            )}
          </span>
          {atShop ? (
            <GameButton disabled={busy || speed > 1} onClick={() => void payPatch(shop.item)}>
              Tambal {rupiah(PATCH_PRICE)}
            </GameButton>
          ) : (
            <GameButton disabled={speed > 1} onClick={() => void startPatch()}>
              {speed > 1 ? "Berhenti dulu" : "Tambal sendiri"}
            </GameButton>
          )}
        </div>
      )}
      {parcel && target && (
        <div className="roadside-card" role="status">
          <Package size={18} aria-hidden />
          <span>
            <b>Titipan · {rupiah(parcel.pay)}</b>
            <small>
              {target.title} {far(Math.hypot(target.p[0] - x, target.p[2] - z))}{" "}
              <Way to={target.p} /> · {Math.max(0, Math.ceil((parcel.until - Date.now()) / 60000))}{" "}
              menit
            </small>
          </span>
          <GameIconButton
            label="Batalkan titipan"
            disabled={busy}
            onClick={() => void dropParcel()}
          >
            <X size={16} aria-hidden />
          </GameIconButton>
        </div>
      )}
    </div>
  );
}
