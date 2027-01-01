import type { Camera, Vector3 } from "three";
import { largeAdult, type PetKind } from "../pets/model";
import { ZOOM_MAX, ZOOM_MIN } from "./camera-zoom";

// Keep both pinch limits. Fade the closer framing out towards either end
// without a sudden change in pinch sensitivity at the neutral zoom.
function framingWeight(zoom: number) {
  const t = Math.abs(1 - zoom) / (zoom < 1 ? 1 - ZOOM_MIN : ZOOM_MAX - 1);
  return 1 - t * t * (3 - 2 * t);
}

export function walkingDistance(zoom: number) {
  return 5.6 * (zoom - 0.25 * framingWeight(zoom));
}

/** Calibrate once per mount. Keep the long tails in frame and lower the
 * aim on short saddles so the pet's feet stay above the chat bar. */
export function mountCamera(kind: PetKind) {
  const large = largeAdult(kind, 3);
  const growth = (large?.scale ?? 1) - 1;
  const longTail = kind === "naga" || kind === "naga_merah";
  // The gorilla carries the player off-centre in its hand.
  const closer = kind === "gorila" ? 0 : longTail ? 0.13 : 0.2;
  const lower = kind === "gorila" ? 0 : longTail ? 0.43 : large && kind !== "feniks" ? 0.15 : 0.34;
  const ground = large?.camera ?? 5.7;
  const air = large ? ground + 0.65 : 7.3;
  return {
    distance(zoom: number, flying: boolean, wind: number) {
      const orbit = flying ? air + wind * 1.15 : ground;
      return orbit * (zoom - closer * framingWeight(zoom));
    },
    lift(zoom: number, flying: boolean) {
      return 1.17 + growth * (flying ? 1.25 : 0.25) - lower * framingWeight(zoom);
    },
  };
}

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
