import { Feather } from "lucide-react";
import { usePetRide, hasWings } from "@/game/pets/ride";
import { decodePet } from "@/game/pets/model";
import { useCinemaIntro } from "@/game/entertainment/cinema-intro";
import { useJetSki } from "@/game/seribu/jet-ski-ride";
import { talk } from "@/game/voice/vehicle-voice";
import { useSports, playingSport } from "@/game/venues/sports";
import { useMountain } from "@/game/mountain/store";
import { createCarGestures } from "./car-gestures";
import { bikeModel, vehicleFor } from "@/game/vehicles/model";
import { useMissions } from "@/game/missions/store";
import { playerId } from "@/net/useWorldChannel";
import { useContextAction } from "@/hooks/use-context-action";
import { useMobility, releaseCarry } from "@/game/mobility/store";
import { connectionId } from "@/net/channel-store";
import { fishingAction, useFishing } from "@/game/fishing/store";
import { useFishingPhase } from "@/game/fishing/use-fishing-phase";
import { useCameraZoom } from "@/game/player/camera-zoom";
import { RUN_AT } from "@/game/player/analog-run";
import { doorWalkActive, useGameUi } from "@/state/game-ui-store";
import { useGameSettings } from "@/state/game-settings";
import { useEffect, useRef, useState } from "react";
import { ArrowBigUp, HandFist } from "lucide-react";
import { FishingActionIcon } from "./FishingActionIcon";
import {
  addTouchLook,
  resetTouchDrive,
  resetTouchMove,
  setTouchMove,
  useTouchDrive,
} from "@/game/player/touch-drive";
import { useControls } from "@/game/player/control-state";
import { useGame } from "@/state/game-store";
import { useHud } from "@/state/hud-store";
import { useTouchControls } from "@/hooks/use-touch";
import { useWarung } from "@/game/warung/store";
import "./mobile-controls.css";

const RADIUS = 44;
const LOOK_GAIN = 1;

function inRect(x: number, y: number, r: DOMRect | undefined, pad = 0) {
  if (!r) return false;
  return x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad;
}

function touchById(list: TouchList, id: number) {
  for (let i = 0; i < list.length; i++) {
    const t = list.item(i);
    if (t && t.identifier === id) return t;
  }
  return null;
}

/**
 * PWA (iOS/Android standalone): all gameplay fingers must land on ONE element.
 * Window-level listeners often drop the 2nd finger; a fullscreen surface keeps both.
 */
export function MobileControls() {
  const sport = useSports(playingSport);
  const piloting = useMountain((s) => !!s.flight?.pilot);
  const travelling = useMountain((s) => !!s.flight && !s.flight.pilot);
  const riding = useMobility((s) => vehicleFor(s.vehicles ?? [], connectionId));
  const bike = !!riding && bikeModel(riding.model);
  const steering = useGameSettings((s) => (bike ? s.bikeSteering : s.carSteering));
  const modern = useGameSettings((s) => s.hudStyle === "modern");
  const seat = riding?.occupants.find((s) => s.connectionId === connectionId);
  const ridingJetSki = useJetSki((s) => !!s.ride);
  const drivingRide = piloting || ridingJetSki || seat?.seat === 0;
  const driverId =
    seat?.seat === 0 && (!seat.transition || seat.transition.phase === "seated")
      ? riding?.id
      : undefined;
  const vehicleStick = !!driverId && steering === "analog";
  const drivingTruck = useMissions((s) => s.session.active?.truck?.driver === playerId);
  const brakeControl = drivingTruck || ridingJetSki;
  const flying = useMobility((s) => s.flying);
  const carried = useMobility((s) =>
    s.carries.some((p) => p.status === "active" && p.passenger === connectionId),
  );
  const fishing = useFishing((s) => s.open);
  const fishingError = useFishing((s) => s.error);
  const { phase, pull, label: fishingLabel, disabled: fishingDisabled } = useFishingPhase();
  const landed = useFishing((s) => s.revealStarted !== null);
  const surface = useRef<HTMLDivElement>(null);
  const moveZone = useRef<HTMLDivElement>(null);
  const petRide = usePetRide();
  const wingedPet = petRide.look && hasWings(decodePet(petRide.look).kind);
  const petJump = wingedPet ? (petRide.target === null ? "Terbang" : "Naik") : null;
  const jumpBtn = useRef<HTMLDivElement>(null);
  const punchBtn = useRef<HTMLButtonElement>(null);
  const lookZone = useRef<HTMLDivElement>(null);
  const base = useRef<HTMLDivElement>(null);
  const knobEl = useRef<HTMLDivElement>(null);
  const [origin, setOrigin] = useState<{ x: number; y: number } | null>(null);
  const stickCenter = useRef<{ x: number; y: number } | null>(null);
  const moveId = useRef<number | null>(null);
  const lookId = useRef<number | null>(null);
  const flyId = useRef<number | null>(null);
  const talkId = useRef<number | null>(null);
  const brakeId = useRef<number | null>(null);
  const pinchId = useRef<number | null>(null);
  const pinchLast = useRef(0);
  const lookStart = useRef({ x: 0, y: 0, distance: 0 });
  const lookLast = useRef({ x: 0, y: 0 });
  const [moving, setMoving] = useState(false);
  const moveActive = useTouchDrive((s) => s.active);
  const running = useTouchDrive((s) => s.running);
  const overlay = useGame((state) => state.overlay);
  const nearby = useGame((state) => state.nearby);
  const sheet = useHud((state) => state.sheet);
  const principalPanel = useHud((s) => s.principalPanel);
  const playerReady = useControls((state) => state.playerReady);
  const touch = useTouchControls();
  const contextAction = useContextAction();
  const blocked = useGameUi(
    (s) => s.portrait || s.panels > 0 || s.storeIntro || s.showroomIntro || doorWalkActive(s),
  );
  const servingWarung = useWarung((s) => !!s.inside && s.serviceView);
  const jumpDisabled = fishing && fishingDisabled;
  const actionRef = useRef({
    brakeControl,
    riding,
    flying,
    carried,
    fishing,
    jumpDisabled,
    nearby,
  });
  actionRef.current = { brakeControl, riding, flying, carried, fishing, jumpDisabled, nearby };

  const cinemaIntro = useCinemaIntro((s) => s.active);
  const gameplayReady =
    touch &&
    !cinemaIntro &&
    !blocked &&
    !landed &&
    !servingWarung &&
    !travelling &&
    playerReady &&
    overlay === "none" &&
    sheet === null &&
    principalPanel === null;

  useEffect(() => {
    useCameraZoom.setState({ distance: 1 });
  }, []);

  useEffect(() => {
    if (gameplayReady) return;
    moveId.current = null;
    lookId.current = null;
    pinchId.current = null;
    flyId.current = null;
    brakeId.current = null;
    useControls.getState().setBrakeHeld(false);
    stickCenter.current = null;
    setMoving(false);
    setOrigin(null);
    if (knobEl.current) knobEl.current.style.transform = "translate(-50%, -50%)";
    resetTouchDrive();
  }, [gameplayReady]);

  useEffect(
    () => () => {
      resetTouchDrive();
      useControls.getState().setBrakeHeld(false);
    },
    [],
  );
  useEffect(() => {
    if (brakeControl) return;
    brakeId.current = null;
    useControls.getState().setBrakeHeld(false);
    if (jumpBtn.current) delete jumpBtn.current.dataset["pressed"];
  }, [brakeControl]);

  useEffect(() => {
    moveId.current = null;
    stickCenter.current = null;
    setMoving(false);
    setOrigin(null);
    if (knobEl.current) knobEl.current.style.transform = "translate(-50%, -50%)";
    resetTouchMove();
  }, [drivingRide, driverId, steering]);

  useEffect(() => {
    if (!gameplayReady) return;
    const el = surface.current;
    if (!el) return;

    const viewport = el.closest(".world-viewport");
    const pedals = driverId ? createCarGestures(bike) : null;
    const applyStick = (clientX: number, clientY: number) => {
      const center = stickCenter.current;
      if (!center) return;
      const rawX = clientX - center.x;
      const rawY = vehicleStick ? 0 : clientY - center.y;
      const length = Math.hypot(rawX, rawY) || 1;
      const scale = length > RADIUS ? RADIUS / length : 1;
      const x = rawX * scale;
      const y = rawY * scale;
      if (knobEl.current)
        knobEl.current.style.transform = `translate(calc(-50% + ${x}px), calc(-50% + ${y}px))`;
      setTouchMove(x / RADIUS, y / RADIUS);
    };

    const clearStick = () => {
      moveId.current = null;
      stickCenter.current = null;
      setMoving(false);
      setOrigin(null);
      if (knobEl.current) knobEl.current.style.transform = "translate(-50%, -50%)";
      resetTouchMove();
    };

    const startStick = (t: Touch) => {
      const zone = moveZone.current;
      if (!zone || moveId.current !== null) return;
      const rect = zone.getBoundingClientRect();
      const restingBounds = base.current?.getBoundingClientRect();
      const margin = Math.max(RADIUS + 4, (base.current?.offsetWidth ?? 108) * 0.75);
      const leftInset = restingBounds
        ? restingBounds.left + restingBounds.width / 2 - rect.left
        : margin;
      const place = (point: number, extent: number) =>
        extent < margin * 2 ? extent / 2 : Math.max(margin, Math.min(extent - margin, point));
      const next = {
        x: Math.max(leftInset, place(t.clientX - rect.left, rect.width)),
        y: place(t.clientY - rect.top, rect.height),
      };
      moveId.current = t.identifier;
      stickCenter.current = { x: rect.left + next.x, y: rect.top + next.y };
      setOrigin(next);
      setMoving(true);
      applyStick(t.clientX, t.clientY);
    };

    const fireJump = () => {
      const a = actionRef.current;
      if (a.jumpDisabled) return;
      if (a.carried) {
        releaseCarry();
        return;
      }
      if (a.flying) return;
      if (a.fishing) {
        void fishingAction();
        return;
      }
      useControls.getState().queueJump();
    };

    const onStart = (event: TouchEvent) => {
      // Always preventDefault on the surface so iOS PWA keeps delivering multitouch.
      event.preventDefault();
      for (let i = 0; i < event.changedTouches.length; i++) {
        const t = event.changedTouches.item(i);
        if (!t) continue;
        if (
          t.identifier === moveId.current ||
          t.identifier === lookId.current ||
          t.identifier === pinchId.current ||
          t.identifier === flyId.current ||
          t.identifier === talkId.current ||
          t.identifier === brakeId.current
        )
          continue;

        const jumpRect = jumpBtn.current?.getBoundingClientRect();
        const punchRect = punchBtn.current?.getBoundingClientRect();
        const moveRect = moveZone.current?.getBoundingClientRect();
        const lookRect = lookZone.current?.getBoundingClientRect();

        if ((actionRef.current.riding || useMountain.getState().flight?.pilot) && viewport) {
          // Route the HUD touch through the same target as the analog so a second
          // finger can honk, boost, or exit without interrupting steering.
          const buttons = viewport.querySelectorAll<HTMLButtonElement>(
            "[data-vehicle-drive-action]",
          );
          const button = Array.from(buttons).find((item) =>
            inRect(t.clientX, t.clientY, item.getBoundingClientRect()),
          );
          if (button) {
            if (!button.disabled) {
              if (pedals?.start(button, t.identifier, t.clientX, t.clientY)) continue;
              if ("voiceTalk" in button.dataset) {
                talkId.current = t.identifier;
                talk(true);
                continue;
              }
              button.dataset["pressed"] = "true";
              const lift = button.dataset["lift"];
              if (lift) {
                flyId.current = t.identifier;
                useMobility.setState({ vertical: Number(lift) });
              } else button.click();
              window.setTimeout(() => delete button.dataset["pressed"], 140);
            }
            continue;
          }
        }

        if (!actionRef.current.riding && inRect(t.clientX, t.clientY, jumpRect, 16)) {
          const button = jumpBtn.current;
          if (button) {
            button.dataset["pressed"] = "true";
            if (!actionRef.current.brakeControl)
              window.setTimeout(() => delete button.dataset["pressed"], 140);
          }
          if (actionRef.current.brakeControl) {
            brakeId.current = t.identifier;
            useControls.getState().setBrakeHeld(true);
            useControls.getState().queueJump();
          } else if (actionRef.current.flying) {
            flyId.current = t.identifier;
            useMobility.setState({ vertical: 1 });
          } else {
            fireJump();
          }
          continue;
        }

        if (!actionRef.current.riding && inRect(t.clientX, t.clientY, punchRect, 8)) {
          if (actionRef.current.nearby?.kind === "player") useGame.getState().socialAct("punch");
          continue;
        }

        if (inRect(t.clientX, t.clientY, moveRect, 0)) {
          startStick(t);
          continue;
        }

        // Right-side look, or any free area that isn't left stick.
        const lookArea =
          inRect(t.clientX, t.clientY, lookRect, 0) ||
          (moveRect ? t.clientX > moveRect.right : t.clientX > window.innerWidth * 0.45);
        if (!lookArea) continue;
        if (lookId.current === null) {
          lookId.current = t.identifier;
          lookStart.current = { x: t.clientX, y: t.clientY, distance: 0 };
          lookLast.current = { x: t.clientX, y: t.clientY };
        } else if (pinchId.current === null) {
          // Second right-side finger turns the look gesture into pinch zoom.
          pinchId.current = t.identifier;
          pinchLast.current = Math.hypot(
            t.clientX - lookLast.current.x,
            t.clientY - lookLast.current.y,
          );
          lookStart.current.distance = Infinity;
          useTouchDrive.getState().resetLook();
        }
      }
    };

    const onMove = (event: TouchEvent) => {
      event.preventDefault();
      if (pedals) {
        for (const t of event.changedTouches) pedals.move(t.identifier, t.clientX, t.clientY);
      }
      if (moveId.current !== null) {
        const t = touchById(event.touches, moveId.current);
        if (t) applyStick(t.clientX, t.clientY);
      }
      if (lookId.current !== null && pinchId.current !== null) {
        const a = touchById(event.touches, lookId.current);
        const b = touchById(event.touches, pinchId.current);
        if (a && b) {
          const distance = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
          // Fingers apart = closer camera (smaller distance multiplier).
          if (pinchLast.current > 8 && distance > 8)
            useCameraZoom.getState().adjust(pinchLast.current / distance);
          pinchLast.current = distance;
          lookLast.current = { x: a.clientX, y: a.clientY };
        }
      } else if (lookId.current !== null) {
        const t = touchById(event.touches, lookId.current);
        if (t) {
          lookStart.current.distance +=
            Math.abs(t.clientX - lookLast.current.x) + Math.abs(t.clientY - lookLast.current.y);
          const dx = (t.clientX - lookLast.current.x) * LOOK_GAIN;
          const dy = (t.clientY - lookLast.current.y) * LOOK_GAIN;
          lookLast.current = { x: t.clientX, y: t.clientY };
          if (dx !== 0 || dy !== 0) addTouchLook(dx, dy);
        }
      }
    };

    const onEnd = (event: TouchEvent) => {
      for (let i = 0; i < event.changedTouches.length; i++) {
        const t = event.changedTouches.item(i);
        if (!t) continue;
        pedals?.end(t.identifier);
        if (brakeId.current === t.identifier) {
          brakeId.current = null;
          useControls.getState().setBrakeHeld(false);
          if (jumpBtn.current) delete jumpBtn.current.dataset["pressed"];
        }
        if (talkId.current === t.identifier) {
          talkId.current = null;
          talk(false);
        }
        if (flyId.current === t.identifier) {
          flyId.current = null;
          useMobility.setState({ vertical: 0 });
        }
        if (moveId.current === t.identifier) clearStick();
        if (pinchId.current === t.identifier) {
          // Remaining look finger continues as a drag from its current point.
          pinchId.current = null;
          const look = lookId.current === null ? null : touchById(event.touches, lookId.current);
          if (look) lookLast.current = { x: look.clientX, y: look.clientY };
        } else if (lookId.current === t.identifier && pinchId.current !== null) {
          // Promote the pinch finger to look so the gesture never gets stuck.
          lookId.current = pinchId.current;
          pinchId.current = null;
          const look = touchById(event.touches, lookId.current);
          if (look) lookLast.current = { x: look.clientX, y: look.clientY };
          continue;
        }
        if (lookId.current === t.identifier) {
          if (event.type === "touchend" && lookStart.current.distance < 8)
            window.dispatchEvent(
              new CustomEvent("game-player-tap", { detail: { x: t.clientX, y: t.clientY } }),
            );
          lookId.current = null;
          useTouchDrive.getState().resetLook();
        }
      }
    };

    // Reserve Safari pinch gestures for the world only when they start on its touch surface.
    const blockGesture = (event: Event) => event.preventDefault();
    const gestures = ["gesturestart", "gesturechange", "gestureend"];
    const opts: AddEventListenerOptions = { passive: false };
    for (const name of gestures) el.addEventListener(name, blockGesture, opts);
    el.addEventListener("touchstart", onStart, opts);
    el.addEventListener("touchmove", onMove, opts);
    el.addEventListener("touchend", onEnd, opts);
    el.addEventListener("touchcancel", onEnd, opts);

    const onBlur = () => {
      pedals?.reset();
      clearStick();
      lookId.current = null;
      pinchId.current = null;
      flyId.current = null;
      talkId.current = null;
      brakeId.current = null;
      useControls.getState().setBrakeHeld(false);
      if (jumpBtn.current) delete jumpBtn.current.dataset["pressed"];
      useMobility.setState({ vertical: 0 });
      resetTouchDrive();
    };
    window.addEventListener("blur", onBlur);
    document.addEventListener("visibilitychange", onBlur);

    return () => {
      pedals?.reset();
      for (const name of gestures) el.removeEventListener(name, blockGesture);
      el.removeEventListener("touchstart", onStart);
      el.removeEventListener("touchmove", onMove);
      el.removeEventListener("touchend", onEnd);
      el.removeEventListener("touchcancel", onEnd);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("visibilitychange", onBlur);
    };
  }, [gameplayReady, driverId, bike, steering, vehicleStick]);

  if (!gameplayReady) return null;

  return (
    <>
      {/* Single multitouch target for iOS/Android PWA — must stay under HUD menus (z≥32). */}
      <div ref={surface} className="mmo-touch-surface" data-mobile-touch-surface aria-hidden />

      <div
        ref={lookZone}
        className="mmo-touch-look pointer-events-none absolute top-[calc(env(safe-area-inset-top)+3.75rem)] right-0 z-[15] w-[55%] touch-none"
        aria-label="Geser untuk melihat sekeliling"
        data-mobile-look
      />

      <div
        className="mmo-touch-controls pointer-events-none absolute inset-0 z-[30]"
        data-modern={modern || undefined}
        data-angling={fishing || undefined}
        data-driving={drivingRide || undefined}
        data-vehicle-stick={vehicleStick ? (bike ? "bike" : "car") : undefined}
        aria-label="Kontrol sentuh"
      >
        {(!riding || vehicleStick) && (
          <div
            ref={moveZone}
            data-mobile-move-zone
            className="pointer-events-none absolute left-0 w-[44%] touch-none"
            aria-label={vehicleStick ? "Area kemudi analog" : "Area analog gerak"}
          >
            <div
              ref={base}
              data-mobile-joystick
              data-active={moving}
              data-moving={moving && moveActive}
              data-running={(!drivingRide && moving && moveActive && running) || undefined}
              className="pointer-events-none absolute size-[6.75rem] touch-none rounded-full mmo-joystick"
              style={
                origin
                  ? { left: origin.x, top: origin.y, transform: "translate(-50%, -50%)" }
                  : {
                      left: vehicleStick
                        ? "50%"
                        : "max(calc(36.36% - 12px), calc(env(safe-area-inset-left, 0px) + var(--mobile-joystick-rest-left, 140px)))",
                      top: "50%",
                      transform: "translate(-50%, -50%)",
                    }
              }
              aria-label={
                vehicleStick
                  ? "Analog belok kiri dan kanan"
                  : drivingRide
                    ? "Analog gas dan setir"
                    : "Analog gerak"
              }
            >
              <div className="mmo-joystick-disc" aria-hidden>
                <svg className="mmo-joystick-ring" viewBox="0 0 120 120" aria-hidden>
                  <circle className="mmo-joystick-rim" cx="60" cy="60" r="52" />
                  <g className="mmo-joystick-cardinals">
                    {!vehicleStick && <path d="M60 16 52 27 68 27Z" />}
                    <path d="M104 60 93 52 93 68Z" />
                    {!vehicleStick && <path d="M60 104 52 93 68 93Z" />}
                    <path d="M16 60 27 52 27 68Z" />
                  </g>
                </svg>
              </div>
              {!drivingRide && (
                <>
                  {/* Push past the ring to run; stay inside to walk. */}
                  <div
                    className="mmo-joystick-run-ring"
                    style={{ width: RADIUS * RUN_AT * 2, height: RADIUS * RUN_AT * 2 }}
                    aria-hidden
                  />
                  <span className="sr-only" aria-live="polite">
                    {moving && moveActive ? (running ? "Berlari" : "Berjalan") : ""}
                  </span>
                </>
              )}
              <div
                ref={knobEl}
                className="mmo-joystick-knob"
                style={{ transform: "translate(-50%, -50%)" }}
                aria-hidden
              />
            </div>
          </div>
        )}

        {!riding && nearby?.kind === "player" && (!contextAction || !!contextAction.anchor) && (
          <button
            ref={punchBtn}
            type="button"
            className="punch-trigger pointer-events-none"
            data-mobile-interact
            data-mobile-punch
            data-hud-control
            data-active="true"
            aria-label={`Pukul ${nearby.label}`}
            tabIndex={-1}
          >
            <HandFist className="punch-trigger-icon" aria-hidden />
          </button>
        )}
        <div
          ref={jumpBtn}
          role="button"
          tabIndex={-1}
          aria-disabled={jumpDisabled || undefined}
          data-mobile-interact
          data-mobile-jump-btn
          data-mobile-primary-action
          data-mobile-jump={
            (!brakeControl && !riding && !fishing && !flying && !carried) || undefined
          }
          data-mobile-fishing={fishing || undefined}
          data-fishing-bite={(fishing && phase === "bite" && pull && !fishingDisabled) || undefined}
          aria-label={
            brakeControl
              ? "Rem kendaraan"
              : carried
                ? "Turun dari gendongan"
                : flying
                  ? "Terbang naik"
                  : fishing
                    ? fishingLabel
                    : (petJump ?? "Loncat")
          }
          className="mobile-action-disc pointer-events-none absolute z-40 inline-flex items-center justify-center touch-none"
          style={{
            opacity: jumpDisabled ? 0.5 : 1,
            display: riding || sport || piloting ? "none" : undefined,
          }}
        >
          {brakeControl ? (
            <span style={{ fontWeight: 800 }}>REM</span>
          ) : carried ? (
            <span>Turun</span>
          ) : fishing ? (
            <>
              <FishingActionIcon pull={pull} />
              {fishingError ? <span>Coba lagi</span> : pull && <span>Tarik</span>}
            </>
          ) : petJump ? (
            <span
              style={{ display: "grid", justifyItems: "center", fontSize: 12, fontWeight: 800 }}
            >
              <Feather aria-hidden size={22} />
              {petJump}
            </span>
          ) : (
            <ArrowBigUp fill="currentColor" strokeWidth={1} aria-hidden />
          )}
        </div>
      </div>
    </>
  );
}
