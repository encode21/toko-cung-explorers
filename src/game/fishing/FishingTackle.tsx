/** @jsxImportSource @/game/jsx */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as T from "three";
import { readParachuteGrip } from "../avatar/hand-grip";
import { waterAt, BEACH } from "../swimming/model";
import { emitSplash } from "../swimming/splash-pool";
import { castProgress, fishingNow, useFishing } from "./store";
import { rodFinish, fishingPhase, type FishTier } from "./model";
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
import { FishSparkles } from "./FishSparkles";
import { fishingSound } from "./sound";
import { FishModel } from "./FishModel";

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
// Layer a short reach on top of the carry clip for both character skeletons.
// Restore before the next mixer tick so input from the prior frame cannot accumulate.
function createGrip() {
  const saved = new Map<T.Object3D, T.Quaternion>();
  const origin = new T.Vector3(),
    direction = new T.Vector3(),
    goal = new T.Vector3();
  const world = new T.Quaternion(),
    rotate = new T.Quaternion();
  let posed = false;
  function restore() {
    if (!posed) return;
    posed = false;
    for (const [joint, rotation] of saved) joint.quaternion.copy(rotation);
  }
  function move(
    rig: T.Object3D,
    space: T.Object3D,
    side: "Left" | "Right",
    target: T.Vector3,
    palm: T.Vector3,
  ) {
    const forearm = rig.getObjectByName(side + "LowerArm") ?? rig.getObjectByName(side + "Elbow");
    const upper = rig.getObjectByName(side + "UpperArm") ?? rig.getObjectByName(side + "Arm");
    if (!forearm || !upper || !readParachuteGrip(rig, side, space, palm)) return;
    posed = true;
    const joints = [forearm, upper];
    for (const joint of joints) {
      if (!saved.has(joint)) saved.set(joint, new T.Quaternion());
      saved.get(joint)!.copy(joint.quaternion);
    }
    space.localToWorld(target);
    space.localToWorld(palm);
    for (let pass = 0; pass < 4; pass++)
      for (const joint of joints) {
        joint.getWorldPosition(origin);
        direction.copy(palm).sub(origin);
        goal.copy(target).sub(origin);
        rotate.setFromUnitVectors(direction.normalize(), goal.normalize());
        palm.sub(origin).applyQuaternion(rotate).add(origin);
        joint.getWorldQuaternion(world);
        rotate.multiply(world);
        joint.parent!.getWorldQuaternion(world).invert();
        joint.quaternion.copy(world.multiply(rotate));
      }
    space.worldToLocal(palm);
  }
  return { move, restore };
}
export function FishingTackle() {
  const data = useFishing((s) => s.data);
  const selected = useFishing((s) => s.rodId);
  const [shaft, lure] = rodFinish(selected);
  const tier = data?.cast?.shadow?.tier ?? "Basic";
  const map = useMemo(() => silhouette(tier), [tier]);
  const root = useRef<T.Group>(null),
    rod = useRef<T.Group>(null),
    spin = useRef<T.Group>(null),
    float = useRef<T.Group>(null),
    shadow = useRef<T.Group>(null),
    fish = useRef<T.Group>(null),
    ripples = useRef<T.Group>(null);
  const work = useMemo(
    () => ({
      point: new T.Vector3(),
      left: new T.Vector3(),
      right: new T.Vector3(),
      tip: new T.Vector3(),
      line: new T.Line(
        new T.BufferGeometry().setFromPoints(Array.from({ length: 16 }, () => new T.Vector3())),
        new T.LineBasicMaterial({ color: "#fffadc", transparent: true, opacity: 0.9 }),
      ),
      grip: createGrip(),
      cast: "",
      escapeOrigin: new T.Vector3(),
      escapeAngle: 0,
      escapeScale: 0,
      sfx: new Set<string>(),
      reduce: window.matchMedia("(prefers-reduced-motion: reduce)"),
    }),
    [],
  );
  useFrame(work.grip.restore, -2);
  useEffect(() => work.grip.restore, [work]);
  useEffect(() => () => map.dispose(), [map]);
  useEffect(
    () => () => {
      work.line.geometry.dispose();
      work.line.material.dispose();
    },
    [work],
  );
  useFrame(({ clock }) => {
    const g = root.current;
    if (
      !g ||
      !g.parent ||
      !rod.current ||
      !float.current ||
      !shadow.current ||
      !fish.current ||
      !ripples.current
    )
      return;
    const { left, right, point, line, tip } = work;
    const rig = g.parent.getObjectByName("CharacterVisual");
    if (!rig || !readParachuteGrip(rig, "Right", g, right)) right.set(-0.22, 0.94, 0.36);
    if (!rig || !readParachuteGrip(rig, "Left", g, left)) left.set(0.22, 0.94, 0.36);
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
    const wave = reduced ? 0 : Math.sin(time * (tension ? 21 : 3));
    const angle =
      1.29 -
      (tension ? 0.91 : recalling && !reduced ? Math.sin((escape * Math.PI) / 0.6) * 0.82 : 0) -
      (wet && !reduced ? Math.sin(Math.PI * Math.min(1, travel * 2)) * 1.52 : 0) +
      wave * (tension ? 0.065 : 0.012);
    const hand = rod.current;
    hand.visible = !hit || flight < 0.52;
    if (hand.visible && rig) {
      const winding = tension && !reduced ? time * 16 : 0;
      const side = right.x < left.x ? 1 : -1;
      const lift = (1.29 - angle) * 0.135;
      const centerX = (right.x + left.x) * 0.5;
      point.set(centerX - side * 0.074, right.y + lift, right.z * 0.82);
      work.grip.move(rig, g, "Right", point, right);
      // The support hand follows the knob around the axis of the reel.
      const y = -0.13 + 0.078 * Math.cos(winding),
        z = 0.094 + 0.078 * Math.sin(winding);
      point.set(
        right.x + side * 0.15,
        right.y + y * Math.cos(angle) - z * Math.sin(angle),
        right.z + y * Math.sin(angle) + z * Math.cos(angle),
      );
      work.grip.move(rig, g, "Left", point, left);
      if (spin.current) spin.current.position.x = 0.055 * side;
      if (spin.current) spin.current.scale.x = side;
    }
    hand.position.copy(right);
    hand.rotation.x = angle;
    if (spin.current) spin.current.rotation.x = tension && !reduced ? time * 16 : 0;
    g.getWorldPosition(point);
    const { yaw, distance } = fishingSite(point.x, point.z);
    const surface =
      (waterAt(point.x + Math.sin(yaw) * distance, point.z + Math.cos(yaw) * distance)?.surface ??
        BEACH.surface) - point.y;
    ripples.current.position.set(right.x, surface + 0.084, distance);
    const afloat = float.current;
    afloat.visible = wet || recalling;
    const launch = clamp01((travel - 0.18) / 0.82) * (recalling ? 1 - escape / 0.6 : 1);
    tip.set(0, 2.46, 0).applyQuaternion(hand.quaternion).add(hand.position);
    afloat.position.set(
      right.x,
      T.MathUtils.lerp(
        tip.y - 0.42,
        surface + (bite ? -0.19 : contact ? 0.035 : 0.14) + wave * 0.027,
        launch,
      ) +
        Math.sin(launch * Math.PI) * (reduced ? 0 : 1.4),
      T.MathUtils.lerp(tip.z, distance, launch),
    );
    if (wet) {
      cue("cast", "throw");
      if (travel === 1) cue("land", "land", 0.55);
      if (contact) cue("tap" + elapsed.pass, "tap", 0.14);
      if (bite) cue("strike" + cast?.step, "bite", 0.8);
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
    const v = line.geometry.getAttribute("position");
    for (let i = 0; i < v.count; i++) {
      const t = i / (v.count - 1);
      point.copy(tip).lerp(target, t);
      v.setXYZ(i, point.x, point.y - Math.sin(t * Math.PI) * (tension ? 0.02 : 0.15), point.z);
    }
    v.needsUpdate = true;
  });
  return (
    <group ref={root} name="FishingTackle" userData={{ ignoreCameraCollision: true }}>
      <group ref={rod} name="RodGrip">
        <mesh>
          <cylinderGeometry args={[0.036, 0.04, 0.52, 10]} />
          <meshStandardMaterial color="#35272b" />
        </mesh>
        <mesh position-y={1.33}>
          <cylinderGeometry args={[0.013, 0.034, 2.26, 10]} />
          <meshStandardMaterial color={shaft} />
        </mesh>
        {[0.2, 0.78, 1.35, 1.9, 2.43].map((y) => (
          <mesh key={y} position-y={y}>
            <cylinderGeometry args={[0.032, 0.033, 0.046, 10]} />
            <meshStandardMaterial color="#ffcc72" />
          </mesh>
        ))}
        <group ref={spin} position={[0.055, -0.13, 0.094]}>
          <mesh rotation-z={Math.PI / 2}>
            <cylinderGeometry args={[0.093, 0.093, 0.11, 16]} />
            <meshStandardMaterial color="#1e384d" />
          </mesh>
          <mesh position={[0.07, 0.05, 0]}>
            <boxGeometry args={[0.038, 0.16, 0.036]} />
            <meshStandardMaterial color="#ffb840" />
          </mesh>
        </group>
      </group>
      <primitive object={work.line} frustumCulled={false} />
      <group ref={float} name="Float" visible={false}>
        <mesh>
          <sphereGeometry args={[0.112, 14, 10]} />
          <meshBasicMaterial color={lure} />
        </mesh>
        <mesh position-y={-0.046}>
          <cylinderGeometry args={[0.115, 0.08, 0.08, 14]} />
          <meshBasicMaterial color="#fffad7" />
        </mesh>
        {selected === "duck" ? (
          <group position-y={0.12}>
            <mesh>
              <sphereGeometry args={[0.081, 12, 8]} />
              <meshBasicMaterial color={lure} />
            </mesh>
            <mesh position={[0, 0, 0.075]}>
              <boxGeometry args={[0.09, 0.045, 0.082]} />
              <meshBasicMaterial color="#ff8524" />
            </mesh>
            {[-1, 1].map((side) => (
              <mesh key={side} position={[side * 0.056, 0.02, 0.053]}>
                <sphereGeometry args={[0.013, 6, 4]} />
                <meshBasicMaterial color="#463336" />
              </mesh>
            ))}
          </group>
        ) : (
          <mesh position-y={0.12}>
            <cylinderGeometry args={[0.021, 0.016, 0.145, 8]} />
            <meshBasicMaterial color="#ffbd32" />
          </mesh>
        )}
      </group>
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
