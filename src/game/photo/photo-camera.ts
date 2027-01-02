export type PhotoMode = "selfie" | "rear";
export type SelfieAim = [number, number];
export function validSelfieAim(aim: unknown): aim is SelfieAim {
  return (
    Array.isArray(aim) &&
    aim.length === 2 &&
    aim.every(Number.isFinite) &&
    Math.abs(aim[0]) <= 1.15 &&
    aim[1] >= -0.5 &&
    aim[1] <= 0.6
  );
}
type Point = { x: number; y: number; z: number };
type Rect = { left: number; top: number; width: number; height: number };
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

/** Writes into reusable vectors; the rigid-body position stays canonical. */
export function photoCameraPose(
  player: Point,
  heading: number,
  mode: PhotoMode,
  yaw: number,
  pitch: number,
  position: Point,
  target: Point,
  passengerSide = 0,
  inCabin = false,
  driving = false,
) {
  const elevation = clamp(pitch, -0.5, 0.6);
  const feet = player.y - 0.83;
  if (mode === "selfie") {
    // Keep the lens inside the window and ahead of the passenger's face in a closed car.
    // On a bike or an open rear deck, look back from the side, clear of the driver.
    const angle =
      heading +
      (inCabin
        ? // A driver has the wheel in front, so the phone is held over the middle of the car.
          yaw * 0.42 - passengerSide * (driving ? 0.95 : 0.18)
        : yaw + passengerSide * 1.05);
    const distance = inCabin ? 0.75 : 2.35;
    const tilt = inCabin ? elevation * 0.45 : elevation;
    target.x = player.x;
    target.y = feet + (inCabin ? 1.04 : passengerSide ? 1.18 : 1.25);
    target.z = player.z;
    position.x = target.x + Math.sin(angle) * Math.cos(tilt) * distance;
    position.y = target.y + (inCabin ? (driving ? 0.16 : 0.05) : 0.12) + Math.sin(tilt) * distance;
    position.z = target.z + Math.cos(angle) * Math.cos(tilt) * distance;
  } else {
    const angle = heading + yaw;
    position.x = player.x + Math.cos(heading) * passengerSide * 1.1;
    position.y = feet + (passengerSide ? 1.28 : 1.55);
    position.z = player.z - Math.sin(heading) * passengerSide * 1.1;
    target.x = position.x + Math.sin(angle) * Math.cos(elevation);
    target.y = position.y + Math.sin(elevation);
    target.z = position.z + Math.cos(angle) * Math.cos(elevation);
  }
}

/** CSS viewfinder to drawing-buffer pixels, including DPR and scaled HUD roots. */
export function photoCrop(canvas: Rect, frame: Rect, width: number, height: number) {
  if (canvas.width <= 0 || canvas.height <= 0 || width <= 0 || height <= 0) return null;
  const x = clamp((frame.left - canvas.left) / canvas.width, 0, 1) * width;
  const y = clamp((frame.top - canvas.top) / canvas.height, 0, 1) * height;
  const right = clamp((frame.left + frame.width - canvas.left) / canvas.width, 0, 1) * width;
  const bottom = clamp((frame.top + frame.height - canvas.top) / canvas.height, 0, 1) * height;
  const w = right - x;
  const h = bottom - y;
  if (w < 1 || h < 1) return null;
  const scale = Math.min(1, 1920 / Math.max(w, h));
  return {
    x,
    y,
    width: w,
    height: h,
    outputWidth: Math.round(w * scale),
    outputHeight: Math.round(h * scale),
  };
}
