/** @jsxImportSource @/game/jsx */
import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Vector3 } from "three";
import { addTouchLook, consumeTouchLook, resetTouchLook } from "@/game/player/touch-drive";
import { gameUiBlocked } from "@/state/game-ui-store";
import { busNow } from "./bus-service";
import { PANCORAN } from "./expansion-plan";
import { JAKARTA_BLOCKS } from "./jakarta";
import { LRT, lrtCars, lrtCentre, lrtPose, lrtSpread, lrtTrack, type LrtDirection } from "./lrt";
import { leaveLrt, useLrtRide } from "./lrt-ride";
import { LRT_SEATS, lrtPlace } from "./lrt-riders";
import { contains, rect } from "./outdoor-layout";

type V3 = [number, number, number];
// Tiled roofs and tanks rise up to 5 m over a block.
const clear = ([x, y, z]: V3) =>
  !JAKARTA_BLOCKS.some((b) => y < b.h + 5 && contains(rect(b.x, b.z, b.w, b.d), { x, z }, -2.5));

type Shot = { kind: string; eye?: V3; until: number };
const SHOTS = ["side", "chase", "aerial", "front", "side-far"] as const;

/** Seated or cinematic camera for the player's own trip; the train itself belongs to the fleet. */
export function LrtRide() {
  const trip = useLrtRide((s) => s.trip);
  const view = useLrtRide((s) => s.view);
  const seat = useLrtRide((s) => s.seat);
  const camera = useThree((s) => s.camera);
  const orbit = useRef({ yaw: 0, pitch: 0 });
  const shot = useRef<Shot>({ kind: "", until: 0 });
  const next = useRef(0);
  const aim = useRef({ kind: "", at: new Vector3() });
  useEffect(() => {
    orbit.current = { yaw: LRT_SEATS[seat]!.yaw, pitch: -0.04 };
  }, [trip, seat]);
  useEffect(() => {
    shot.current = { kind: "", until: 0 };
  }, [trip, view]);
  const riding = !!trip;
  useEffect(() => {
    resetTouchLook();
    if (!riding) return;
    let pointer: { id: number; x: number; y: number } | null = null;
    const down = (e: PointerEvent) => {
      if (
        e.pointerType === "mouse" &&
        !gameUiBlocked() &&
        !(e.target as HTMLElement)?.closest("button, input, [data-ui-panel]")
      )
        pointer = { id: e.pointerId, x: e.clientX, y: e.clientY };
    };
    const move = (e: PointerEvent) => {
      if (pointer?.id !== e.pointerId) return;
      if (!gameUiBlocked()) addTouchLook(e.clientX - pointer.x, e.clientY - pointer.y);
      pointer.x = e.clientX;
      pointer.y = e.clientY;
    };
    const reset = () => {
      pointer = null;
      resetTouchLook();
    };
    const events = [
      ["pointerdown", down],
      ["pointermove", move],
      ["pointerup", reset],
      ["pointercancel", reset],
      ["blur", reset],
    ] as [string, EventListener][];
    for (const [name, fn] of events) window.addEventListener(name, fn);
    return () => {
      for (const [name, fn] of events) window.removeEventListener(name, fn);
      reset();
    };
  }, [riding]);
  useFrame((_, dt) => {
    const state = useLrtRide.getState();
    if (state.fade > 0) useLrtRide.setState({ fade: Math.max(0, state.fade - dt / 0.6) });
    if (!state.trip) return;
    const now = busNow();
    if (now >= state.trip.arriveAt) return leaveLrt();
    const { direction, shift } = state.trip;
    const pose = lrtPose(direction, shift, now);
    const car = lrtCars(direction, pose.s)[1]!;
    const look = consumeTouchLook();
    if (state.view === "cabin") {
      if (!gameUiBlocked()) {
        orbit.current.yaw -= look.x * 0.0045;
        orbit.current.pitch = Math.max(-0.7, Math.min(0.6, orbit.current.pitch - look.y * 0.0035));
      }
      const { x, eye: y, z } = lrtPlace(state.seat, state.trip.slot);
      const sin = Math.sin(car.yaw),
        cos = Math.cos(car.yaw);
      // A barely visible sway keeps the cabin from feeling bolted to the world.
      const sway = Math.sin(now / 420) * 0.006 * Math.min(1, pose.speed / 8);
      camera.position.set(
        car.x + (x + sway) * cos + z * sin,
        car.y + y + Math.sin(now / 130) * 0.0015 * Math.min(1, pose.speed / 8),
        car.z - (x + sway) * sin + z * cos,
      );
      const yaw = car.yaw + orbit.current.yaw,
        flat = Math.cos(orbit.current.pitch);
      camera.lookAt(
        camera.position.x + Math.sin(yaw) * flat,
        camera.position.y + Math.sin(orbit.current.pitch),
        camera.position.z + Math.cos(yaw) * flat,
      );
      return;
    }
    const cut = film(shot.current, next, direction, pose, now);
    shot.current = cut;
    const eye = cut.eye ?? follow(cut.kind, direction, pose.s);
    const { at: target, kind: last } = aim.current;
    const to: V3 =
      cut.kind === "statue"
        ? [(car.x + PANCORAN.x * 2) / 3, 22, (car.z + PANCORAN.z * 2) / 3]
        : [car.x, car.y + 1.8, car.z];
    // Cuts are instant; the aim then eases so bends and stops stay smooth.
    if (cut.kind !== last) target.set(...to);
    else target.lerp(new Vector3(...to), 1 - Math.exp(-6 * Math.min(dt, 0.1)));
    aim.current.kind = cut.kind;
    camera.position.set(...eye);
    camera.lookAt(target);
  });
  return null;
}

/** A point beside the track: `ahead` metres along the trip, `off` metres to the outer side. */
function beside(direction: LrtDirection, s: number, ahead: number, off: number, up: number): V3 {
  const sign = direction ? -1 : 1;
  const c = lrtCentre(s + sign * ahead);
  const side = sign * (lrtSpread(s + sign * ahead) + off);
  return [c.x + Math.cos(c.yaw) * side, c.y + up, c.z - Math.sin(c.yaw) * side];
}
function follow(kind: string, direction: LrtDirection, s: number): V3 {
  if (kind === "aerial") return beside(direction, s, -34, 12, 30);
  if (kind === "front") return beside(direction, s, 52, 1.4, 4.2);
  return beside(direction, s, -58, 2, 8);
}
/** Pick the next cut. Fixed cameras wait ahead of the train and let it run past. */
function film(
  now: Shot,
  next: { current: number },
  direction: LrtDirection,
  pose: ReturnType<typeof lrtPose>,
  time: number,
): Shot {
  const at = lrtTrack(direction, pose.s);
  const statue = Math.hypot(at.x - PANCORAN.x, at.z - PANCORAN.z) < 62;
  if (statue) {
    if (now.kind === "statue") return now;
    return { kind: "statue", eye: [PANCORAN.x - 30, 22, PANCORAN.z - 46], until: 0 };
  }
  // Wait on the platform as the train pulls in, and stay while its doors are open.
  const sign = direction ? -1 : 1;
  const stop = pose.stopped ? pose.from : pose.to;
  const left = lrtTrack(direction, stop.s);
  const near = Math.hypot(left.x - at.x, left.z - at.z);
  if (pose.stopped || (near < 95 && pose.s !== stop.s)) {
    if (now.kind === "station" + stop.id) return now;
    const end = lrtCentre(stop.s + sign * 27);
    return {
      kind: "station" + stop.id,
      eye: [
        end.x + Math.cos(end.yaw) * sign * 1.3,
        LRT.platform + 2.5,
        end.z - Math.sin(end.yaw) * sign * 1.3,
      ],
      until: 0,
    };
  }
  if (now.until > time) return now;
  for (let i = 0; i < SHOTS.length; i++) {
    const kind = SHOTS[next.current++ % SHOTS.length]!;
    if (kind.startsWith("side")) {
      const ahead = Math.max(45, pose.speed * 4);
      const eye =
        kind === "side"
          ? beside(direction, pose.s, ahead, 13, 1.5)
          : beside(direction, pose.s, ahead, 30, -7);
      if (clear(eye)) return { kind: kind + time, eye, until: time + 7500 };
    } else if (clear(follow(kind, direction, pose.s))) return { kind: kind, until: time + 6500 };
  }
  return { kind: "chase", until: time + 3000 };
}
