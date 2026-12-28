import { MathUtils, Mesh, type Object3D, type PerspectiveCamera } from "three";
import { VEHICLE_DEFINITIONS } from "../vehicles/definitions";
import type { RideModel } from "../vehicles/model";

// Relative to the actual driver cushion, in vehicle space (+Z forward). Keep
// the signed X of seat zero so left- and right-hand-drive cars share one rig.
type Eye = [height: number, back: number, downwardPitch: number];
const standard: Eye = [0.772, 0.192, 0.2];
const eyes: Partial<Record<RideModel, Eye>> = {
  // The rider looks past the bars. The Panigale's low clip-ons require a tuck.
  // The Vespa grips sit lower relative to the saddle than the PCX grips.
  motorcycle: [0.6, 0.22, 0.28],
  scooter: [0.72, 0.22, 0.28],
  "sport-bike": [0.68, 0.22, 0.28],
  "cung-eclipse": [0.57, 0.225, 0.27],
  "city-car": [0.856, 0.16, 0.24],
  "family-mpv": [0.82, 0.12, 0.18],
  "luxury-van": [0.76, 0.124, 0.19],
  sedan: [0.86, 0.1, 0.18],
  sport: [0.77, 0.245, 0.212],
  "baja-ev": [0.85, 0.14, 0.18],
  "cung-velocity": [0.665, 0.1, 0.18],
  "cung-raptor": [0.88, -0.04, 0.18],
  "cung-m4-csl": [0.91, -0.04, 0.17],
  "cung-supra": [0.84, 0.12, 0.18],
  "cung-nsx": [0.786, 0.245, 0.179],
  "cung-eclipse-gsx": [0.796, 0.231, 0.166],
  "cung-rx7": [0.78, 0.24, 0.12],
  "cung-taycan": [0.81, 0.13, 0.2],
  "cung-mini": [0.79, 0.16, 0.19],
  "cung-imperial": [0.91, 0.06, 0.2],
  "bromo-jeep": [0.835, 0.09, 0.17],
  truck: [0.7, 0.12, 0.18],
};

// Track the rendered shell (including suspension, body roll and workshop lift).
// During a scene handoff an old shell can unmount after its replacement mounts.
const cabins = new Map<string, Object3D>();
export function bindCabin(id: string, shell: Object3D) {
  cabins.set(id, shell);
  return () => {
    if (cabins.get(id) === shell) cabins.delete(id);
  };
}

export function cabinBody(id: string) {
  return cabins.get(id);
}

/** Hide panes on this clone only. Keep the original materials, lamps and mirrors. */
export function clearCabinGlass(body: Object3D) {
  const panes: Mesh[] = [];
  body.traverse((part) => {
    if (
      part instanceof Mesh &&
      part.visible &&
      ["glass", "privacy", "univ-glass"].includes(part.material.name)
    ) {
      panes.push(part);
      part.visible = false;
    }
  });
  return () => {
    for (const pane of panes) pane.visible = true;
  };
}

export class CabinCamera {
  private yaw = 0;
  private pitch = 0;
  private lastLook = -Infinity;
  private body: Object3D | null = null;

  reset() {
    this.body = null;
    this.yaw = this.pitch = 0;
    this.lastLook = -Infinity;
  }

  apply(
    camera: PerspectiveCamera,
    body: Object3D,
    model: RideModel,
    turn: number,
    tilt: number,
    now: number,
    dt: number,
  ) {
    if (this.body !== body) {
      this.reset();
      this.body = body;
    }
    if (turn || tilt) {
      this.yaw = MathUtils.clamp(this.yaw + turn, -1.42, 1.42);
      this.pitch = MathUtils.clamp(this.pitch + tilt, -0.55, 0.4);
      this.lastLook = now;
    } else if (now - this.lastLook > 1400) {
      const decay = Math.exp(-5 * dt);
      this.yaw *= decay;
      this.pitch *= decay;
    }

    const [x, y, z] = VEHICLE_DEFINITIONS[model].seats[0]!.cushion;
    const [height, back, pitch] = eyes[model] ?? standard;
    body.localToWorld(camera.position.set(x, y + height, z - back));
    body.getWorldQuaternion(camera.quaternion);
    camera.rotateY(Math.PI + this.yaw);
    camera.rotateX(this.pitch - pitch);
    // Keep roughly 60 degrees of horizontal view in portrait so both grips fit.
    const portrait = 2 * MathUtils.radToDeg(Math.atan(0.58 / camera.aspect));
    const fov = MathUtils.clamp(Math.max(64 + (1.7 - camera.aspect) * 14, portrait), 58, 108);
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
  }
}
