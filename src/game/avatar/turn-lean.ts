import * as T from "three";

const MAX_LEAN = 0.15;

/** Roll the body into a turn, about the feet. Avatars face +Z, so a left turn leans to +X. */
export function createTurnLean() {
  let yaw: number | undefined;
  return (scene: T.Object3D, root: T.Object3D | null, speed: number, dt: number, on: boolean) => {
    if (!root || dt <= 0) return;
    // The caller has just refreshed the root's world matrix.
    const e = root.matrixWorld.elements;
    const next = Math.atan2(e[8]!, e[10]!);
    const turn = next - (yaw ?? next);
    yaw = next;
    const rate = Math.atan2(Math.sin(turn), Math.cos(turn)) / dt;
    const lean = on ? T.MathUtils.clamp(-rate * speed * 0.012, -MAX_LEAN, MAX_LEAN) : 0;
    scene.rotation.z = T.MathUtils.damp(scene.rotation.z, lean, 8, dt);
  };
}
