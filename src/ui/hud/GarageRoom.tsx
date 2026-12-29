import { Suspense, useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { Canvas } from "@react-three/fiber";
import { CarFront, ChevronsRight, Pencil, Bike } from "lucide-react";
import { useTouchControls } from "@/hooks/use-touch";
import { useGang } from "@/game/gang/store";
import { homeBay } from "@/game/garasi/home-bay";
import { useGarasi, loadGarageParking, saveGarageParking } from "@/game/garasi/store";
import { arrangeVehicles, bayNumber } from "@/game/garasi/collection";
import { parkingIds, parkingSlots } from "@/game/garasi/parking-layout";
import { canWalk, capacityFor, nearestDisplay, parkRow } from "@/game/garasi/garage-floor";
import { leaveOnFoot, returnToGang } from "@/game/garasi/garage-exit";
import { GarageArrival } from "@/game/garasi/GarageArrival";
import { GarageScene } from "@/game/garasi/GarageScene";
import { GarageSession, type Phase } from "@/game/garasi/garage-session";
import { isMotorcycle } from "@/game/vehicles/motorcycles";
import { GarageFleet } from "./GarageFleet";
import { VehicleCollectionScreen } from "./VehicleCollectionScreen";
import { VehicleViewBoundary } from "./VehicleViewBoundary";
import { useGame } from "@/state/game-store";
import { useHud } from "@/state/hud-store";
import { reportLovableError } from "@/lib/lovable-error-reporting";
import { useProfile } from "@/identity/profile-store";
import { finishTravelRequest, useLoader } from "./travel-loader";
import { PhoneBusinessArtwork } from "./PhoneBusinessArtwork";
import { HudMenuArtwork } from "./HudMenuArtwork";
import "./side-menus.css";
import "./warung-panel.css";
import "./warung-service.css";
import "./garage-room.css";

function GarageStick({ session }: { session: GarageSession }) {
  const handle = useRef<HTMLSpanElement>(null);
  function steer(e: PointerEvent<HTMLButtonElement>) {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const r = e.currentTarget.getBoundingClientRect();
    const dx = e.clientX - r.left - r.width / 2,
      dz = e.clientY - r.top - r.height / 2;
    const radius = r.width * 0.32,
      scale = Math.max(radius, Math.hypot(dx, dz));
    session.stick.x = dx / scale;
    session.stick.z = dz / scale;
    handle.current!.style.transform =
      "translate(" + (dx * radius) / scale + "px," + (dz * radius) / scale + "px)";
  }
  return (
    <button
      type="button"
      aria-label="Berjalan di garasi"
      className="garage-stick"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        steer(e);
      }}
      onPointerMove={steer}
      onLostPointerCapture={() => {
        session.stick.x = session.stick.z = 0;
        if (handle.current) handle.current.style.transform = "";
      }}
    >
      <span ref={handle} />
    </button>
  );
}

function garageFailed(error: Error) {
  // Several canvas effects can fail during a single mount.
  if (useHud.getState().sheet !== "home-garage") return;
  leaveOnFoot();
  useGame.getState().setToast("Garasi gagal dimuat. Coba masuk lagi.");
  console.error("[home-garage]", error);
  reportLovableError(error, { boundary: "home-garage" });
}

// Load the room code with the HUD. A new deployment can retire old asset URLs
// during a long session. The private canvas and models still mount only on entry.
export default function GarageRoom() {
  return (
    <VehicleViewBoundary onError={garageFailed}>
      <Suspense fallback={null}>
        <GarageInterior />
      </Suspense>
    </VehicleViewBoundary>
  );
}

function GarageInterior() {
  const touch = useTouchControls();
  const owner = useProfile(
    (s) => s.profile?.username?.trim() || s.profile?.displayName?.trim() || "Saya",
  );
  const title = `Garasi ${owner}`;
  const loading = useLoader((s) => s.loader);
  const [readDone, setReadDone] = useState(false);
  const level = useGang((s) =>
    s.data && s.inside === s.data.gang ? (homeBay(s.data)?.level ?? 0) : 0,
  );
  const capacity = capacityFor(level);
  const { data, featured, error, busy, parkingDraft, localParking } = useGarasi();
  const saving = parkingDraft !== null;
  const [initialFeature] = useState(featured);
  const [panel, setPanel] = useState<"collection" | number | null>(null);
  const fleet = panel !== null;
  const [{ phase, near, bay, error: notice }, update] = useState({
    phase: "walk" as Phase,
    near: -1,
    bay: -1,
    error: "",
  });
  const [session] = useState(() => new GarageSession(update));
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  // Ignore the phone's cached collection until the current parking row arrives.
  const slots = useMemo(
    () =>
      readDone && data
        ? parkingSlots(
            data,
            capacity,
            initialFeature,
            parkingDraft ?? (data.garasi.layout ? null : localParking),
          )
        : [],
    [readDone, data, capacity, initialFeature, parkingDraft, localParking],
  );
  const cars = useMemo(() => parkRow(slots, capacity), [slots, capacity]);
  const walking = phase === "walk";
  const interactive = walking && !loading;
  const car = cars[near];
  const rideLabel = car && isMotorcycle(car.model) ? "Naik motor" : "Masuk mobil";
  const canSkip = phase === "open" || phase === "drive";
  const targetBay = typeof panel === "number" ? panel : Math.max(0, bay);

  function choose(index: number) {
    if ((busy && !saving) || !interactive) return;
    const selected = slots[index];
    if (!selected) {
      setPanel(index);
      return;
    }
    // Tapping a parked vehicle in Koleksi focuses it without disturbing the saved order.
    const destination = panel === "collection" && index < capacity ? index : targetBay;
    if (destination >= capacity) return;
    const next = arrangeVehicles(slots, index, destination, "swap");
    const parked = parkRow(next, capacity);
    if (next !== slots) void saveGarageParking(parkingIds(next));
    useGarasi.setState({ featured: selected.id });
    session.focus(
      parked,
      parked.findIndex((v) => v.bay === destination),
    );
    setPanel(null);
  }

  function reorder(from: number, to: number) {
    if ((busy && !saving) || !interactive || panel !== "collection") return;
    const next = arrangeVehicles(slots, from, to, "move");
    if (next === slots) return;
    void saveGarageParking(parkingIds(next));
  }

  useEffect(() => {
    // A replacement or a remote layout refresh can put a larger car where the player stood.
    if (!walking) return;
    const { x, z } = session.pose.current;
    if (!canWalk(cars, capacity, x, z)) session.focus(cars, nearestDisplay(cars, x, z));
  }, [cars, capacity, session, walking]);

  useEffect(() => {
    if (capacity) void loadGarageParking(capacity).then(() => setReadDone(true));
  }, [capacity]);
  useEffect(() => {
    if (!capacity) leaveOnFoot();
  }, [capacity]);
  useEffect(() => {
    const clear = () => {
      drag.current = null;
      session.stop();
    };
    if (!interactive || fleet) return;
    const key = (e: KeyboardEvent) => {
      if (e.type === "keyup") {
        session.keys.delete(e.code);
        return;
      }
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      if (e.code === "KeyF") {
        e.preventDefault();
        if (!busy && !e.repeat) session.board(cars, capacity);
      }
      if (/^(Key[WASDQE]|Arrow(Up|Down|Left|Right))$/.test(e.code)) {
        e.preventDefault();
        session.keys.add(e.code);
      }
    };
    window.addEventListener("keydown", key);
    window.addEventListener("keyup", key);
    window.addEventListener("blur", clear);
    return () => {
      clear();
      window.removeEventListener("keydown", key);
      window.removeEventListener("keyup", key);
      window.removeEventListener("blur", clear);
    };
  }, [session, cars, capacity, interactive, fleet, busy]);

  if (!capacity) return null;
  return (
    <VehicleCollectionScreen
      title={title}
      className="home-garage-room"
      onClose={fleet ? () => setPanel(null) : leaveOnFoot}
      closeDisabled={!interactive || (saving && !fleet)}
      showCloseButton={false}
    >
      <div
        className="garage-viewport"
        data-phase={phase}
        onPointerDown={(e) => {
          if (!interactive) return;
          if (fleet) {
            setPanel(null);
            return;
          }
          if (drag.current) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
        }}
        onPointerMove={(e) => {
          const last = drag.current;
          if (!interactive || fleet || last?.id !== e.pointerId) return;
          session.orbit.drag(e.clientX - last.x, e.clientY - last.y);
          last.x = e.clientX;
          last.y = e.clientY;
        }}
        onLostPointerCapture={(e) => {
          if (drag.current?.id === e.pointerId) drag.current = null;
        }}
      >
        <Canvas
          gl={{ antialias: true, alpha: false }}
          dpr={[1, 1.5]}
          camera={{ position: [0, 3.45, 10.3], near: 0.06, far: 80, fov: 50 }}
        >
          <GarageArrival
            cars={cars}
            onReady={
              loading?.art === "garasi" && readDone && !busy
                ? () => finishTravelRequest(loading.id)
                : undefined
            }
          >
            <GarageScene
              cars={cars}
              capacity={capacity}
              session={session}
              owner={owner}
              showExit={interactive && !saving}
            />
          </GarageArrival>
        </Canvas>
      </div>
      {walking ? (
        <div className="game-ui garage-controls" inert={!interactive}>
          <div className="warung-counter-hud">
            <div className="warung-hud-top">
              <div className="warung-hud-bar warung-hud-bar--glass">
                <div className="warung-counter-identity garage-summary">
                  <span className="warung-hud-icon" aria-hidden>
                    <svg
                      className="mmo-menu-artwork"
                      viewBox="0 0 64 64"
                      fill="none"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <PhoneBusinessArtwork kind="garasi" />
                    </svg>
                  </span>
                  <div className="warung-hud-id">
                    <div className="warung-hud-title">
                      <strong title={title}>{title}</strong>
                    </div>
                    <div className="garage-capacity">
                      <b className="warung-counter-level">Lv. {level}</b>
                      <span>
                        {cars.length}/{capacity} terisi
                      </span>
                    </div>
                  </div>
                </div>
                <div className="warung-hud-pills" role="group" aria-label="Aksi garasi">
                  <button
                    className="mmo-side-button warung-toolbar-button garage-fleet-toggle"
                    type="button"
                    aria-expanded={fleet}
                    aria-controls={fleet ? "garage-fleet" : undefined}
                    disabled={busy}
                    onClick={() => setPanel(panel === "collection" ? null : "collection")}
                  >
                    <HudMenuArtwork kind="vehicle-collection" />
                    <span className="mmo-side-label">Koleksi</span>
                  </button>
                  <button
                    className="mmo-side-button warung-toolbar-button"
                    type="button"
                    aria-label="Keluar garasi"
                    disabled={saving}
                    data-game-close
                    onClick={leaveOnFoot}
                  >
                    <HudMenuArtwork kind="warung-exit" />
                    <span className="mmo-side-label">Keluar</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
          {panel !== null ? (
            <GarageFleet
              key={panel}
              slots={slots}
              capacity={capacity}
              editing={panel !== "collection"}
              targetBay={targetBay}
              error={error}
              saving={saving}
              onClose={() => setPanel(null)}
              onPick={choose}
              onMove={reorder}
            />
          ) : (
            <>
              <GarageStick session={session} />
              {bay >= 0 && !busy && (
                <div className="garage-board">
                  <span>
                    {!touch && car && (
                      <>
                        <kbd>F</kbd> {rideLabel} ·{" "}
                      </>
                    )}
                    {bayNumber(bay)} · {slots[bay]?.name ?? "Kosong"}
                  </span>
                  <button
                    type="button"
                    aria-label={`Edit kendaraan di parkir ${bayNumber(bay)}`}
                    title={`Pilih kendaraan untuk parkir ${bayNumber(bay)}`}
                    className="context-action-button garage-edit"
                    onClick={() => setPanel(bay)}
                  >
                    <Pencil aria-hidden />
                  </button>
                  {car && (
                    <button
                      type="button"
                      aria-label={rideLabel + " · " + car.name}
                      aria-keyshortcuts="F"
                      title={rideLabel + " (F)"}
                      className="context-action-button garage-ride"
                      onClick={() => session.board(cars, capacity)}
                    >
                      {isMotorcycle(car.model) ? <Bike /> : <CarFront />}
                    </button>
                  )}
                </div>
              )}
              {(saving || notice || error || (!cars.length && bay < 0)) && (
                <div className="garage-message" role="status">
                  {(saving && "Menyimpan susunan…") ||
                    error ||
                    notice ||
                    (busy || !data ? "Memuat koleksi…" : "Belum ada kendaraan di koleksi.")}
                  {error && !busy && (
                    <button type="button" onClick={() => void loadGarageParking(capacity)}>
                      Coba lagi
                    </button>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      ) : (
        <>
          <div className="garage-letterbox" aria-hidden />
          {phase === "wait" && (
            <div className="garage-message" role="status">
              Menyiapkan kendaraan…
            </div>
          )}
          {canSkip && (
            <button
              type="button"
              className="garage-skip"
              aria-label="Lewati sinematik"
              onClick={returnToGang}
            >
              <ChevronsRight />
            </button>
          )}
          {phase === "fade" && <div className="garage-fade" />}
        </>
      )}
    </VehicleCollectionScreen>
  );
}
