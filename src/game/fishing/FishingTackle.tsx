/** @jsxImportSource @/game/jsx */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as T from "three";
import { useRodVisual } from "./use-rod-visual";
import { castFloat, stringLine } from "./rod-model";
import { waterAt, BEACH } from "../swimming/model";
import { emitSplash } from "../swimming/splash-pool";
import { castProgress, fishingNow, useFishing } from "./store";
import { fishingPhase, type FishTier } from "./model";
import {
  approach,
  escapeProgress,
  clamp01,
  fightMs,
  fishingSite,
  flightMs,
  glow,
  shadowLength,
} from "./float";
import { reelTarget } from "./reel";
import { FishSparkles } from "./FishSparkles";
import { fishingSound } from "./sound";
import { FishModel } from "./FishModel";

const tugMs = 160;

// Soft-edged silhouette on the water. Keep the glow in the same draw call.
function silhouette(tier: FishTier) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 160;
  const c = canvas.getContext("2d")!;
  const color = glow[tier];
  if (color) {
    c.shadowBlur = 26;
    c.shadowColor = color;
  }
  c.fillStyle = "#122846";
  c.beginPath();
  c.moveTo(208, 80);
  c.bezierCurveTo(205, 48, 147, 37, 71, 75);
  c.quadraticCurveTo(53, 74, 40, 63);
  c.lineTo(48, 80);
  c.lineTo(40, 97);
  c.quadraticCurveTo(53, 86, 71, 85);
  c.bezierCurveTo(147, 123, 205, 112, 208, 80);
  c.fill();
  if (color) {
    c.fill();
    c.fill();
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}
export function FishingTackle() {
  const data = useFishing((s) => s.data);
  const selected = useFishing((s) => s.rodId);
  const { rod, spin, float, line, grip, parts } = useRodVisual(selected);
  const tier = data?.cast?.shadow?.tier ?? "Basic";
  const map = useMemo(() => silhouette(tier), [tier]);
  const root = useRef<T.Group>(null),
    shadow = useRef<T.Group>(null),
    fish = useRef<T.Group>(null),
    ripples = useRef<T.Group>(null);
  const work = useMemo(
    () => ({
      point: new T.Vector3(),
      tip: new T.Vector3(),
      cast: "",
      escapeOrigin: new T.Vector3(),
      escapeAngle: 0,
      escapeScale: 0,
      sfx: new Set<string>(),
      reduce: window.matchMedia("(prefers-reduced-motion: reduce)"),
    }),
    [],
  );
  useEffect(() => () => map.dispose(), [map]);
  useFrame(({ clock }) => {
    const g = root.current;
    if (
      !g ||
      !g.parent ||
      !rod.current ||
      !spin.current ||
      !float.current ||
      !shadow.current ||
      !fish.current ||
      !ripples.current
    )
      return;
    const { left, right } = grip;
    const { point, tip } = work;
    const rig = g.parent.getObjectByName("CharacterVisual");
    const state = useFishing.getState(),
      cast = state.data?.cast;
    const now = fishingNow(),
      time = clock.elapsedTime,
      reduced = work.reduce.matches;
    const phase = fishingPhase(cast ?? null, now);
    const hit = phase === "caught" && !!state.data?.catch;
    // Keep the line in the water while a timely pull is being confirmed.
    const awaiting =
      state.pending?.action === "reel" &&
      (state.pending.pull?.pulledAt ?? Infinity) <= (cast?.expiresAt ?? 0);
    const bite = phase === "bite" || (awaiting && phase === "missed");
    const missed = !!cast && phase === "missed" && !awaiting;
    const escape = missed ? escapeProgress(cast, state.data!.serverNow, now) : 1;
    const recalling = escape < 0.6;
    const wet = phase === "waiting" || bite;
    const id = cast?.id ?? "";
    if (work.cast !== id) {
      work.cast = id;
      work.sfx.clear();
    }
    const cue = (key: string, sound: Parameters<typeof fishingSound>[0], splash = 0) => {
      if (work.sfx.has(key)) return;
      work.sfx.add(key);
      fishingSound(sound);
      if (splash) {
        g.localToWorld(point.copy(ripples.current!.position));
        emitSplash(point.x, point.z, splash);
      }
    };
    const travel = castProgress(state.castStarted);
    const age = state.revealStarted === null ? 0 : performance.now() - state.revealStarted;
    const fight = fightMs(state.data?.catch?.tier ?? "Basic");
    const flight = clamp01((age - fight) / flightMs);
    const pulling = hit && flight === 0;
    const active = wet || pulling;
    const elapsed = cast?.shadow ? approach(cast, now) : null;
    const contact = wet && elapsed?.contact;
    const tension = pulling || bite;
    const taps = tension && cast?.shadow ? state.tapTimes.length : 0;
    const progress = taps && cast ? clamp01(taps / reelTarget(cast)) : 0;
    const tapAge = taps ? now - state.tapTimes[taps - 1]! : Infinity;
    const tug = reduced ? 0 : (1 - clamp01(tapAge / tugMs)) ** 2;
    const wave = reduced ? 0 : Math.sin(time * (tension ? 21 : 3));
    const angle =
      1.29 -
      tug * (0.19 + progress * 0.1) -
      (tension ? 0.91 : recalling && !reduced ? Math.sin((escape * Math.PI) / 0.6) * 0.82 : 0) -
      (wet && !reduced ? Math.sin(Math.PI * Math.min(1, travel * 2)) * 1.52 : 0) +
      wave * (tension ? 0.065 : 0.012);
    const hand = rod.current;
    hand.visible = !hit || flight < 0.52;
    grip.fish(rig, g, hand, spin.current, angle, tension && !reduced ? time * 16 : 0);
    g.getWorldPosition(point);
    const { yaw, distance } = fishingSite(point.x, point.z);
    const surface =
      (waterAt(point.x + Math.sin(yaw) * distance, point.z + Math.cos(yaw) * distance)?.surface ??
        BEACH.surface) - point.y;
    ripples.current.position.set(right.x, surface + 0.084, distance);
    const afloat = float.current;
    afloat.visible = wet || recalling;
    const launch = clamp01((travel - 0.18) / 0.82) * (recalling ? 1 - escape / 0.6 : 1);
    castFloat(
      hand,
      tip,
      afloat.position,
      distance,
      surface + (bite ? -0.19 + tug * 0.14 : contact ? 0.035 : 0.14) + wave * 0.027,
      launch,
      reduced,
    );
    if (wet) {
      cue("cast", "throw");
      if (travel === 1) cue("land", "land", 0.55);
      if (contact) cue("tap" + elapsed.pass, "tap", 0.14);
      if (bite) cue("strike" + cast?.step, "bite", 0.8);
      // The last tap and the confirmed catch share the first turn of the reel.
      if (bite && tapAge < tugMs)
        cue(progress === 1 ? "wind0" : "reel" + taps, "wind", reduced ? 0 : 0.25 + progress * 0.43);
    }
    if (missed && !work.sfx.has("miss")) {
      const s = shadow.current;
      work.escapeOrigin.copy(s.position);
      work.escapeAngle = s.rotation.y;
      work.escapeScale = s.visible ? s.scale.x : 0;
      cue("miss", "miss", travel === 1 ? 0.5 : 0);
      cue("recall", "wind");
    }
    if (pulling) cue("wind" + Math.floor(age / 340), "wind", 0.68);
    if (flight > 0) cue("lift", "lift", 1.25);
    if (flight === 1) cue("win", "catch");

    const s = shadow.current;
    s.visible = !!cast?.shadow && (pulling || bite || !!(wet && elapsed?.visible));
    if (s.visible && cast?.shadow && elapsed) {
      const length = shadowLength(tier, cast.shadow.sizeCm);
      const a = tension
        ? cast.shadow.sizeCm + cast.shadow.taps * 2.38 + 2.38 + (reduced ? 0 : age * 0.006)
        : elapsed.angle;
      const r =
        length * 0.47 +
        (tension ? (reduced ? 0 : 0.67 * Math.sin(age * 0.004) ** 2) : elapsed.distance);
      s.position.set(right.x + r * Math.cos(a), surface + 0.063, distance + r * Math.sin(a));
      s.rotation.y = Math.PI - a + (reduced ? 0 : Math.sin(time * 8) * 0.11);
      s.scale.setScalar(length * (pulling ? clamp01((fight - age) / 200) : elapsed.fade));
    }
    // Turn from the last visible position, then dart out into the water.
    if (escape < 1 && work.escapeScale > 0) {
      s.visible = true;
      const turn = clamp01(escape * 4);
      const run = reduced ? 0 : 3.4 * escape * escape;
      s.position.copy(work.escapeOrigin);
      s.position.x += run * 0.5;
      s.position.z += run;
      const delta = Math.atan2(-1, 0.5) - work.escapeAngle;
      s.rotation.y = work.escapeAngle + Math.atan2(Math.sin(delta), Math.cos(delta)) * turn;
      s.scale.setScalar(work.escapeScale * clamp01((1 - escape) * 2));
    }
    const rings = ripples.current;
    rings.visible = active && travel === 1;
    rings.children.forEach((child, i) => {
      const m = child as T.Mesh<T.RingGeometry, T.MeshBasicMaterial>;
      const cycle = reduced ? 0.42 : (time * (tension ? 1.9 : 0.66) + i / 3) % 1;
      m.scale.setScalar(0.09 + cycle * (tension ? 0.74 : contact ? 0.52 : 0.41));
      m.material.opacity = (1 - cycle) * (tension ? 0.98 : 0.62);
      m.position.x = tension && !reduced ? 0.18 * Math.sin(time * 3 + i * 4) : 0;
    });
    const prize = fish.current;
    prize.visible = hit && flight > 0;
    if (prize.visible) {
      point.copy(left).lerp(right, 0.5);
      point.y += 0.07 + Math.min(100, state.data!.catch!.sizeCm) * 0.001;
      point.z += 0.065;
      prize.position.set(
        T.MathUtils.lerp(right.x, point.x, flight),
        T.MathUtils.lerp(surface, point.y, flight) +
          Math.sin(flight * Math.PI) * (reduced ? 0 : 2.6),
        T.MathUtils.lerp(distance, point.z, flight),
      );
      prize.rotation.z = reduced ? 0 : Math.sin(flight * Math.PI) * 1.34;
    }
    line.visible = active || recalling || (flight > 0 && flight < 0.5);
    if (!line.visible) return;
    const target = wet || recalling ? afloat.position : pulling ? rings.position : prize.position;
    stringLine(line, tip, target, tension ? 0.02 : 0.15);
  });
  return (
    <group ref={root} name="FishingTackle" userData={{ ignoreCameraCollision: true }}>
      {parts}
      <group ref={shadow} name="FishShadow" visible={false}>
        <mesh rotation-x={-Math.PI / 2} renderOrder={15}>
          <planeGeometry args={[1.52, 0.95]} />
          <meshBasicMaterial
            map={map}
            transparent
            depthWrite={false}
            toneMapped={false}
            opacity={glow[tier] ? 0.92 : 0.75}
          />
        </mesh>
        <FishSparkles tier={tier} />
      </group>
      <group ref={ripples} visible={false}>
        {[0, 1, 2].map((i) => (
          <mesh key={i} rotation-x={-Math.PI / 2} renderOrder={16}>
            <ringGeometry args={[0.94, 1, 48]} />
            <meshBasicMaterial color="#efffff" transparent depthWrite={false} />
          </mesh>
        ))}
      </group>
      <group ref={fish} name="CaughtFish" visible={false}>
        {data?.catch && (
          <>
            <FishModel fishId={data.catch.fishId} sizeCm={data.catch.sizeCm} />
            <FishSparkles held tier={data.catch.tier} />
          </>
        )}
      </group>
    </group>
  );
}
