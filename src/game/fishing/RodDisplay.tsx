/** @jsxImportSource @/game/jsx */
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as T from "three";
import { BEACH, waterAt } from "../swimming/model";
import { castMs, clamp01, fishingSite } from "./float";
import type { RodPose } from "./display";
import { castFloat, stringLine } from "./rod-model";
import { useRodVisual } from "./use-rod-visual";
// Only the player's public action and selected rod are needed. Keep catch, timing
// challenge, shadow, sounds and haptics in the local FishingTackle.
export function RodDisplay({ rodId, mode }: RodPose) {
  const { rod, spin, float, line, grip, parts } = useRodVisual(rodId);
  const root = useRef<T.Group>(null);
  const ring = useRef<T.Mesh<T.RingGeometry, T.MeshBasicMaterial>>(null);
  const work = useMemo(
    () => ({
      tip: new T.Vector3(),
      point: new T.Vector3(),
      start: -Infinity,
      casting: false,
      x: Infinity,
      z: Infinity,
      distance: 0,
      surface: 0,
      reduce: window.matchMedia("(prefers-reduced-motion: reduce)"),
    }),
    [],
  );
  useFrame(({ clock }) => {
    const g = root.current,
      hand = rod.current,
      reel = spin.current,
      bob = float.current,
      ripple = ring.current;
    if (!g?.parent || !hand || !reel || !bob || !ripple) return;
    if (!g.parent.visible) return;
    const rig = g.parent.getObjectByName("CharacterVisual");
    g.visible = !!rig;
    if (!rig) return;
    const { tip, point } = work;
    const reduced = work.reduce.matches,
      time = clock.elapsedTime;
    if (mode === "cast" && !work.casting) work.start = time;
    work.casting = mode === "cast";
    line.visible = bob.visible = mode !== "ready";
    if (mode === "ready") {
      ripple.visible = false;
      grip.fish(rig, g, hand, reel, 1.29, 0);
      return;
    }

    if (mode === "carry") {
      g.visible = grip.carry(rig, g, hand, reel);
      if (!g.visible) return;
      ripple.visible = false;
      bob.scale.setScalar(0.62);
      // The short leader hangs from the guide next to the reel, clear of the pack.
      tip.set(reel.position.x, 0.51, 0).applyQuaternion(hand.quaternion).add(hand.position);
      bob.position.copy(tip);
      bob.position.y -= 0.32;
      if (!reduced) bob.position.z += Math.sin(time * 3.8) * 0.035;
      stringLine(line, tip, bob.position, 0);
      return;
    }

    // Fishing sites may scan a marina to find a clear strip. Only query after moving.
    g.getWorldPosition(point);
    if (Math.hypot(point.x - work.x, point.z - work.z) > 0.12) {
      work.x = point.x;
      work.z = point.z;
      const { yaw, distance } = fishingSite(point.x, point.z);
      work.distance = distance;
      work.surface =
        waterAt(point.x + Math.sin(yaw) * distance, point.z + Math.cos(yaw) * distance)?.surface ??
        BEACH.surface;
    }
    const tension = mode === "reel";
    const travel = reduced || tension ? 1 : clamp01(((time - work.start) * 1000) / castMs);
    const wave = reduced ? 0 : Math.sin(time * (tension ? 21 : 3));
    const angle =
      1.29 -
      (tension ? 0.91 : 0) -
      Math.sin(Math.PI * Math.min(1, travel * 2)) * 1.52 +
      wave * (tension ? 0.065 : 0.012);
    grip.fish(rig, g, hand, reel, angle, tension && !reduced ? time * 16 : 0);
    const surface = work.surface - point.y;
    bob.scale.setScalar(1);
    castFloat(
      hand,
      tip,
      bob.position,
      work.distance,
      surface + (tension ? 0.04 : 0.14) + wave * 0.027,
      clamp01((travel - 0.18) / 0.82),
      reduced,
    );
    stringLine(line, tip, bob.position, tension ? 0.02 : 0.15);
    ripple.visible = travel === 1;
    ripple.position.set(bob.position.x, surface + 0.084, bob.position.z);
    const cycle = reduced ? 0.42 : (time * (tension ? 1.9 : 0.66)) % 1;
    ripple.scale.setScalar(0.09 + cycle * (tension ? 0.74 : 0.41));
    ripple.material.opacity = (1 - cycle) * (tension ? 0.98 : 0.62);
  });
  return (
    <group ref={root} name="RodDisplay" userData={{ ignoreCameraCollision: true }}>
      {parts}
      <mesh
        ref={ring}
        visible={false}
        rotation-x={-Math.PI / 2}
        renderOrder={16}
        raycast={() => {}}
      >
        <ringGeometry args={[0.935, 1, 24]} />
        <meshBasicMaterial color="#efffff" transparent depthWrite={false} />
      </mesh>
    </group>
  );
}
