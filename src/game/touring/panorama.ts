import { create } from "zustand";
import type { Camera } from "three";
import type { VehiclePose } from "../traffic/traffic-math";
import type { RidePose } from "../vehicles/model";
import { rideCurvature } from "../vehicles/model";
import { bend, offset } from "./curve";
import { nearest, panoramaZones, segments, type Segment } from "./model";

export const shotDuration = 12000;
export function panoramaSpot(s?: Segment) {
  if (!s) return;
  return panoramaZones.find(
    ([route, from, to]) => route === s.route && s.i >= from && s.i <= to,
  )?.[3];
}
type Shot = { id: string; start: number; direction: number; side: number };
export const usePanorama = create(() => ({
  shot: null as Shot | null,
  clip: null as { url: string; ext: string } | null,
}));
export function endPanorama() {
  if (usePanorama.getState().shot) usePanorama.setState({ shot: null });
}
export function clearClip() {
  const { clip } = usePanorama.getState();
  if (clip) {
    URL.revokeObjectURL(clip.url);
    usePanorama.setState({ clip: null });
  }
}
export function startShot(id: string, p: RidePose) {
  const n = nearest(p.x, p.z);
  if (!n || n.distance > 4.85 || !panoramaSpot(n.segment))
    return "Posisikan kendaraan di lajur panorama.";
  const s = n.segment;
  const facing = (Math.sin(p.yaw) * s.dx + Math.cos(p.yaw) * s.dz) / s.len;
  if (Math.abs(facing) < 0.87 || p.speed < 0 || p.speed > 50 / 3.6)
    return "Luruskan kendaraan dan pelankan hingga 50 km/jam.";
  const direction = Math.sign(facing);
  const lane = (direction * ((p.x - s.a[0]) * s.dz - (p.z - s.a[2]) * s.dx)) / s.len;
  if (lane < 0 || lane > 4.25) return "Masuk lajur kiri untuk merekam panorama.";
  const side = s.route === "coast" || (s.route === "main" && s.i < 515) ? -1 : 1;
  usePanorama.setState({ shot: { id, start: performance.now(), direction, side } });
  return undefined;
}

// Pure pursuit in the driver's left lane. Normal steering, grip, braking,
// collision and server-side movement checks still apply.
const byRoute = new Map<Segment["route"], Segment[]>();
for (const s of segments) {
  if (!byRoute.has(s.route)) byRoute.set(s.route, []);
  byRoute.get(s.route)!.push(s);
}
export function followLane(
  p: RidePose,
  direction: number,
  bike: boolean,
  sport: boolean,
  traffic?: Iterable<RidePose>,
  npcs?: Iterable<VehiclePose>,
) {
  const n = nearest(p.x, p.z);
  if (!n || n.distance > 5.05) return;
  let s = n.segment;
  const line = byRoute.get(s.route)!;
  const look = 6 + Math.max(0, p.speed) * 0.54;
  let t = n.t + (direction * look) / s.len;
  while (t < 0 || t > 1) {
    const next = line[s.i + direction];
    if (!next) return;
    t = direction > 0 ? ((t - 1) * s.len) / next.len : 1 + (t * s.len) / next.len;
    s = next;
  }
  const [x, , z] = offset(bend(s.route, s.i, t), direction * 2.4);
  const dx = x - p.x,
    dz = z - p.z;
  if (dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw) <= 0) return;
  const curvature = (2 * (dz * Math.sin(p.yaw) - dx * Math.cos(p.yaw))) / (dx * dx + dz * dz);
  const steer = curvature / rideCurvature(1, p.speed, bike, sport);
  let speed = Math.max(5, Math.min(10, Math.sqrt(4 / (Math.abs(curvature) + 0.001))));
  function follow(v: RidePose | VehiclePose) {
    const a = v.x - p.x,
      b = v.z - p.z;
    const gap = a * Math.sin(p.yaw) + b * Math.cos(p.yaw);
    if (
      gap < 1 ||
      gap > 22 ||
      Math.abs((v.y ?? 0) - p.y) > 4 ||
      Math.abs(a * Math.cos(p.yaw) - b * Math.sin(p.yaw)) > 2.15
    )
      return;
    const yaw = "yaw" in v ? v.yaw : Math.atan2(v.dx, v.dz);
    speed = Math.min(speed, Math.max(0, v.speed * Math.cos(yaw - p.yaw) + (gap - 7) * 1.1));
  }
  if (traffic) for (const v of traffic) follow(v);
  if (npcs) for (const v of npcs) follow(v);
  return { steer: Math.max(-1, Math.min(1, steer * 1.26)), speed, brake: speed < p.speed - 3 };
}

export function panoramaCamera(
  camera: Camera,
  p: RidePose,
  shot: Shot,
  others: Iterable<RidePose>,
  reduced: boolean,
) {
  const t = Math.min(1, (performance.now() - shot.start) / shotDuration);
  const sweep = reduced ? 0.27 : 0.5 - 0.5 * Math.cos(t * Math.PI);
  const angle = shot.side * shot.direction * (0.36 + sweep * 2.35);
  let ahead = 0,
    behind = 0;
  for (const v of others) {
    const dx = v.x - p.x,
      dz = v.z - p.z;
    // Fade riders at the edge of the shot instead of jumping as one leaves.
    const weight = Math.min(
      1,
      (28 - Math.hypot(dx, dz)) / 8,
      (Math.cos(v.yaw - p.yaw) - 0.35) / 0.34,
      (6 - Math.abs(v.y - p.y)) / 2,
    );
    if (weight <= 0) continue;
    const along = (dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw)) * weight;
    ahead = Math.max(ahead, along);
    behind = Math.min(behind, along);
  }
  const focus = (ahead + behind) / 2;
  const span = Math.min(14, (ahead - behind) * 0.55);
  const x = p.x + Math.sin(p.yaw) * focus,
    z = p.z + Math.cos(p.yaw) * focus;
  camera.position.set(
    x + (13 + span) * Math.sin(p.yaw + angle),
    p.y + 6 + span * 0.56 + Math.sin(sweep * Math.PI) * 6,
    z + (13 + span) * Math.cos(p.yaw + angle),
  );
  camera.lookAt(x, p.y + 1.1, z);
}
