import type { Camera } from "three";
import { restAreas } from "./model";

// In the RestStop platform's local frame. Leave the travel lane out.
const parking = restAreas.slice(1, -1);
export function parkingAt(x: number, z: number) {
  if (z < 2300) return;
  return parking.find(({ center: [a, , b], yaw }) => {
    const side = (x - a) * Math.cos(yaw) - (z - b) * Math.sin(yaw);
    return (
      side >= 7.5 && side < 27 && Math.abs((x - a) * Math.sin(yaw) + (z - b) * Math.cos(yaw)) < 19.5
    );
  });
}

export function parkingCamera(
  camera: Camera,
  x: number,
  z: number,
  yaw: number,
  pitch: number,
  zoom: number,
) {
  const stop = parkingAt(x, z);
  if (!stop) return false;
  // The foreground holds the group. Leave room above it for the skyline.
  const angle = stop.yaw + 0.88 + yaw;
  const altitude = 13 + pitch * 12;
  const radius = 29 + pitch * 10;
  const y = stop.center[1];
  camera.position.set(x - radius * Math.sin(angle), y + altitude, z - radius * Math.cos(angle));
  camera.lookAt(x, y + (altitude * 0.68) / Math.max(1, zoom), z);
  return true;
}
