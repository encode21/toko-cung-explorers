import type { Object3D } from "three";

// The source needles start at zero. Its tach spans 270° for 9,000 rpm and
// the 180 km/h dial spans 258°. Keep the same 8,000 rpm scale as the HUD.
export function rx7Gauges(body: Object3D) {
  const tach = body.getObjectByName("vs-tach-pivot");
  const speedometer = body.getObjectByName("vs-speed-pivot");
  if (!tach || !speedometer) return;

  return (speed: number, rpm: number) => {
    tach.rotation.z = Math.min(1, Math.max(0, rpm)) * ((240 * Math.PI) / 180);
    const kmh = Math.min(180, Math.abs(speed) * 3.6);
    speedometer.rotation.z = (kmh / 180) * ((258 * Math.PI) / 180);
  };
}
