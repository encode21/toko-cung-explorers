import type { Camera, Vector3 } from "three";

// Stop before the vertical pole so a full turn never flips the view.
export const PITCH_MIN = -1.42;

/** Tilt in place after the collision sweep, so looking up never pushes the camera into the floor. */
export function aimIndoorCamera(camera: Camera, focus: Vector3, pitch: number) {
  camera.lookAt(focus);
  if (pitch >= 0) return;

  // A wall, shelf or stair can lift the boom. Blend out that downward angle as
  // the player looks up, reaching the same elevation even in a narrow aisle.
  const p = camera.position;
  const down = Math.atan2(p.y - focus.y, Math.hypot(p.x - focus.x, p.z - focus.z));
  camera.rotateX(-pitch + down * (pitch / PITCH_MIN));
}
