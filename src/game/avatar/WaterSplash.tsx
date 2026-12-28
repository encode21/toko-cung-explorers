/** @jsxImportSource @/game/jsx */
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Group, Vector3 } from "three";
import { waterAt } from "@/game/swimming/model";
import { emitSurfaceSplash, MIN_SPLASH_DEPTH } from "@/game/swimming/splash-pool";
import { floodSurfaceAt } from "@/game/weather/flood-surface";
import { currentWeather } from "@/game/weather/store";
import type { AvatarAnimation } from "./avatar-source";
import { isSwimAnimation, SWIM_CYCLE } from "./swim-clips";
/** Local and remote avatars only emit contacts; one world pool renders them all. */
export function WaterSplash({
  animation,
}: {
  animation?: AvatarAnimation | { current: AvatarAnimation | undefined } | undefined;
}) {
  const root = useRef<Group>(null);
  const s = useMemo(
    () => ({
      world: new Vector3(),
      previous: new Vector3(),
      wetPoint: new Vector3(),
      contact: new Vector3(),
      left: false,
      trail: 0,
      ready: false,
      wet: false,
      flooded: false,
      elapsed: 0,
      travel: 0,
      stroking: false,
      airborne: false,
      fallSpeed: 0,
    }),
    [],
  );
  useFrame(({ camera }, dt) => {
    if (!root.current) return;
    root.current.getWorldPosition(s.world);
    const water = waterAt(s.world.x, s.world.z);
    const flood = floodSurfaceAt(s.world.x, s.world.z, currentWeather().flood);
    const flooded = flood !== null && (!water || flood > water.surface);
    const surface = flooded ? flood : (water?.surface ?? -Infinity);
    const depth = flooded ? flood - s.world.y : (water?.depth ?? 0);
    const distance = s.ready ? s.world.distanceTo(s.previous) : 0;
    const travel = Math.hypot(s.world.x - s.previous.x, s.world.z - s.previous.z);
    const speed = distance / Math.max(dt, 0.001);
    const fallSpeed = (s.previous.y - s.world.y) / Math.max(dt, 0.001);
    const pose = typeof animation === "object" ? animation.current : animation;
    const airborne = pose === "Jump" || pose === "JumpFall";
    const wet = depth >= MIN_SPLASH_DEPTH && s.world.y < surface + 0.025 && (!flooded || !airborne);
    if (pose === "Swim" && !s.stroking) s.elapsed = 0;
    s.stroking = pose === "Swim";
    s.elapsed += dt;
    s.travel += travel;
    if (s.ready && distance < 3 && camera.position.distanceToSquared(s.world) < 1024) {
      if (wet !== s.wet) {
        s.trail = 0;
        if ((!flooded && !s.flooded) || speed > 0.25 || (wet && s.airborne)) {
          const p = wet ? s.world : s.wetPoint;
          // The swim pose can replace the jump on the very frame the feet cross the surface.
          const impact = Math.max(fallSpeed, s.fallSpeed);
          const kind = wet
            ? impact > 2.5 && (airborne || s.airborne || (!flooded && depth > 1))
              ? "plunge"
              : "entry"
            : "ripple";
          emitSurfaceSplash(
            p.x,
            wet ? surface : p.y,
            p.z,
            kind === "plunge"
              ? Math.min(1.5, 0.65 + impact * 0.1)
              : Math.min(0.82, 0.39 + speed * 0.075),
            kind,
          );
        }
        s.elapsed = s.travel = 0;
      } else if (wet && isSwimAnimation(pose) && surface - s.world.y > 1.4) {
        // Stay wet below the surface without emitting wakes or accumulating a burst on return.
        s.elapsed = s.travel = s.trail = 0;
      } else if (wet && isSwimAnimation(pose)) {
        // A smaller, silent disturbance fills the glide between strokes.
        s.trail += travel;
        if (pose === "Swim" && s.trail > 0.62) {
          emitSurfaceSplash(s.world.x, surface, s.world.z, 0.38, "wake");
          s.trail = 0;
        }
        // Breaststroke moves both hands together. Give the pair a single sound.
        if (pose === "Swim" && s.elapsed >= SWIM_CYCLE && (s.travel > 0.15 || speed > 0.35)) {
          for (const side of ["Left", "Right"]) {
            const rig = root.current.parent!;
            const hand = rig.getObjectByName(side + "Wrist") ?? rig.getObjectByName(side + "Hand");
            const p = hand?.getWorldPosition(s.contact) ?? s.world;
            emitSurfaceSplash(p.x, surface, p.z, 0.6, side === "Left" ? "stroke" : "wake");
          }
          s.elapsed %= SWIM_CYCLE;
          s.travel = 0;
        } else if (pose === "SwimIdle" && s.elapsed >= 1.1) {
          emitSurfaceSplash(s.world.x, surface, s.world.z, 0.4, "wake");
          s.elapsed = s.travel = 0;
        }
      } else if (
        wet &&
        !airborne &&
        travel > 0 &&
        s.elapsed >= 0.19 &&
        (s.travel >= (pose === "Run" ? 1.8 : 1.45) || (s.travel > 0.32 && s.elapsed >= 0.43))
      ) {
        s.left = !s.left;
        const foot = root.current.parent?.getObjectByName(s.left ? "LeftFoot" : "RightFoot");
        const p = foot?.getWorldPosition(s.contact) ?? s.world;
        const strength = Math.min(0.82, 0.22 + 0.06 * speed + 0.25 * Math.min(depth, 0.5));
        if (flooded || waterAt(p.x, p.z)) emitSurfaceSplash(p.x, surface, p.z, strength, "step");
        s.elapsed = s.travel = 0;
      }
    }
    if (wet) s.wetPoint.set(s.world.x, surface, s.world.z);
    if (distance >= 3) s.elapsed = s.travel = s.trail = 0;
    s.fallSpeed = s.ready && distance < 3 && !wet ? Math.max(0, fallSpeed) : 0;
    s.wet = wet;
    s.flooded = flooded;
    s.airborne = airborne;
    s.ready = true;
    s.previous.copy(s.world);
  });
  return <group ref={root} />;
}
