import { useCallback, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { MathUtils, Vector3, type Group } from "three";
import { knockedBody, knockedLimbs } from "../vehicles/bike-fall";
import { kickDust } from "../vehicles/dust";
import { fighterFeet, fighterPose, fightTarget } from "../social/fight";
import type { RiderAction } from "../avatar/body-pose";

const at = new Vector3();

/** ms since somebody was thrown to the ground. Outside the fall they are standing. */
export type Fall = { age: number; back?: boolean | undefined };
/**
 * Falling and fighting of somebody on foot. A vehicle or a kick throws them down like a rider coming
 * off a bike: this turns the visual inside the walking body, and returns the limbs to lay over the
 * avatar's clip.
 */
export function useBodyAction(
  id: string,
  visual: RefObject<Group | null>,
  fall: () => Fall,
  speed: RefObject<number>,
) {
  const last = useRef(NaN);
  const calm = useRef(0);
  const height = useRef(0);
  useFrame((_, dt) => {
    const g = visual.current;
    if (!g) return;
    // The guard is for somebody standing still, not for a jump.
    const y = g.parent!.matrixWorld.elements[13];
    const still = speed.current < 0.35 && Math.abs(y - height.current) < 0.6 * dt;
    height.current = y;
    calm.current = MathUtils.damp(calm.current, still ? 1 : 0, 9, dt);
    const { age, back } = fall();
    const body = knockedBody(age, g.parent!.rotation.y, back);
    if (!body && Number.isNaN(last.current)) return;
    // The body meets the ground.
    if (last.current < 430 && age >= 430) {
      g.parent!.getWorldPosition(at);
      for (let i = 0; i < 3; i++)
        kickDust(at.x + Math.random() - 0.5, at.y, at.z + Math.random() - 0.5, 0.75, 1.3);
    }
    last.current = body ? age : NaN;
    g.position.set(body?.x ?? 0, body?.y ?? 0, body?.z ?? 0);
    g.rotation.set(body?.rx ?? 0, body?.ry ?? 0, body?.rz ?? 0, "YXZ");
  });
  return useCallback((): RiderAction | undefined => {
    const feet = visual.current?.parent;
    if (!feet) return;
    const { age, back } = fall();
    feet.getWorldPosition(at);
    const ry = feet.rotation.y;
    return (
      knockedLimbs(age, ry, at.y, back) ??
      fighterPose(
        id,
        performance.now(),
        { x: at.x, y: at.y, z: at.z, ry },
        calm.current,
        fighterFeet(fightTarget(id)),
      )
    );
    // `fall` only reads refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visual, id]);
}
