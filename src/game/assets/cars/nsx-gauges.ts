import type { Object3D } from "three";

// Drive the two original needles, leaving the printed Japanese cluster in place.
export function nsxGauges(body: Object3D) {
  const tach = body.getObjectByName("nsx-tach");
  const speedometer = body.getObjectByName("nsx-speed");
  if (!tach || !speedometer) return;
  // At 8,000 rpm the needle reaches the red stripe. The speed scale ends at 180 km/h.
  return (speed: number, rpm: number) => {
    tach.rotation.z = Math.min(1, Math.max(0, rpm)) * ((229 * Math.PI) / 180);
    speedometer.rotation.z = Math.min(1, (Math.abs(speed) * 3.6) / 180) * ((258 * Math.PI) / 180);
  };
}
