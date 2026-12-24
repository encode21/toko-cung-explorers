import { MathUtils, PerspectiveCamera, ShaderMaterial, Vector3 } from "three";
import { CRASH_CAMERA_MS } from "../vehicles/collision";
import type { impactCamera } from "../vehicles/runtime";
import type { RidePose } from "../vehicles/model";

type Clearance = (origin: Vector3, direction: Vector3, distance: number) => number;
const { lerp, smoothstep } = MathUtils;
const CLOSE_UP_MS = 700;

/** Render over the live chase pose, keeping the driver's own orbit intact for the return. */
export class CrashCamera {
  private readonly target = new Vector3();
  private readonly offset = new Vector3();
  private shotAt = -Infinity;
  private side = 1;
  private parallel = false;
  private lens: PerspectiveCamera | null = null;
  private zoom = 1;
  private readonly exposure = new Vector3();
  // A single transparent pass only during a cut. No scene copy or second render target.
  readonly matte = new ShaderMaterial({
    visible: false,
    depthWrite: false,
    depthTest: false,
    transparent: true,
    uniforms: { exposure: { value: this.exposure } },
    vertexShader: `varying vec2 screen;
      void main() { screen = position.xy; gl_Position = vec4(screen, 0.0, 1.0); }`,
    fragmentShader: `varying vec2 screen;
      uniform vec3 exposure;
      void main() {
        float radius = dot(screen, screen);
        float shade = smoothstep(0.16, 1.75, radius) * 0.53 * exposure.x;
        float light = exposure.y * exp(-1.7 * radius);
        float matte = smoothstep(0.996, 1.0, abs(screen.y) + exposure.z);
        vec4 film = vec4(mix(vec3(0.018,0.036,0.074), vec3(1.0,0.79,0.48),
                            light / max(shade + light, 0.001)), shade + light);
        gl_FragColor = mix(film, vec4(0.0,0.0,0.0,1.0), matte);
      }`,
  });

  reset() {
    if (!this.lens) return;
    this.matte.visible = false;
    this.lens.userData["crashShot"] = false;
    this.lens.zoom = this.zoom;
    this.lens.updateProjectionMatrix();
    this.lens = null;
  }

  apply(
    camera: PerspectiveCamera,
    chaseFocus: Vector3,
    car: Pick<RidePose, "x" | "y" | "z" | "yaw">,
    hit: typeof impactCamera,
    now: number,
    clearance: Clearance,
    rider?: Pick<Vector3, "x" | "y" | "z">,
    pillion?: [number, number, number],
  ) {
    const age = now - hit.at;
    if (age < 0 || age >= CRASH_CAMERA_MS) return;
    const { strength, depth } = hit;
    const low = age < CLOSE_UP_MS;
    // A low moving close-up of the crushed panel, then an opposite, rising wide shot.
    const cut = low ? hit.at : hit.at + CLOSE_UP_MS;
    const t = low ? age / CLOSE_UP_MS : (age - CLOSE_UP_MS) / (CRASH_CAMERA_MS - CLOSE_UP_MS);
    const back = low ? 0 : smoothstep(t, 0.24, 1);
    const along = depth * (low ? 0.8 - 0.16 * t : 0.36);
    const target = this.target.set(
      car.x + Math.sin(car.yaw) * along,
      car.y + (low ? 0.92 : 1.04),
      car.z + Math.cos(car.yaw) * along,
    );
    // On a bike the subjects separate. Keep the landing and the fallen bike in frame.
    if (rider)
      target.set(
        lerp(car.x, rider.x, 0.48),
        lerp(car.y + 0.9, rider.y + 0.2, 0.55),
        lerp(car.z, rider.z, 0.48),
      );
    if (pillion) {
      const weight = Math.min(1, age / 720) / 3;
      target.x = lerp(target.x, pillion[0], weight);
      target.z = lerp(target.z, pillion[2], weight);
    }
    target.lerp(chaseFocus, back);
    const offset = this.offset.copy(camera.position).sub(chaseFocus);
    const chaseYaw = Math.atan2(offset.x, offset.z);
    const chaseRadius = Math.hypot(offset.x, offset.z);
    const chaseHeight = offset.y;
    const framing = Math.max(1, Math.min(1.85, 1.35 / camera.aspect)) * (pillion ? 1.18 : 1);
    const close = rider ? 4.9 + 1.6 * t : 3.05 + 1.85 * t;
    const radius = lerp((low ? close : 5.4 + 1.7 * t) * framing, chaseRadius, back);
    const height = lerp(
      low ? (rider ? 1.65 - 0.55 * t : 0.64 - 0.94 * t) : 3.2 + 3.15 * t,
      chaseHeight,
      back,
    );
    const angle = low ? (rider ? 2.85 - 0.75 * t : 1.13 + 0.83 * t) : 2.02 + 0.84 * t;
    const view = (side: number) => {
      const safeAngle = this.parallel ? Math.max(angle, Math.PI / 2 + 0.05) : angle;
      const yaw = car.yaw + side * (depth < 0 && low ? Math.PI - safeAngle : safeAngle);
      const delta = chaseYaw - yaw;
      const theta = yaw + Math.atan2(Math.sin(delta), Math.cos(delta)) * back;
      offset.set(radius * Math.sin(theta), height, radius * Math.cos(theta));
      const distance = offset.length();
      offset.normalize();
      return clearance(target, offset, distance) / distance;
    };
    // Choose the clear shoulder once per cut. Re-evaluating both every frame causes flicker.
    if (this.shotAt !== cut) {
      this.shotAt = cut;
      this.parallel = false;
      this.side = low ? hit.side : -this.side;
      const space = view(this.side);
      if (space < 0.9) {
        const opposite = view(-this.side);
        if (opposite > space + 0.05) this.side *= -1;
        // Against a wall, track along the bumper instead of flying through the wall.
        this.parallel = low && Math.max(space, opposite) < 0.85;
      }
    }
    const room = view(this.side);
    if (room < 0.55 && back < 0.95) return; // In a narrow alley keep the swept chase view.
    camera.position.copy(target).addScaledVector(offset, room * Math.hypot(radius, height));
    camera.lookAt(target);
    const kick = Math.exp(-age / 155) * (0.65 + 0.35 * strength);
    const roll = low ? 0.14 - 0.19 * t : -0.082 * (1 - back);
    camera.rotateZ(this.side * (roll + kick * 0.065 * Math.sin(age * 0.065)));
    this.lens = camera;
    this.zoom = camera.zoom;
    camera.zoom *= lerp(low ? 1.24 - 0.21 * t + kick * 0.14 : 0.91, 1, back);
    camera.updateProjectionMatrix();
    camera.userData["crashShot"] = true;
    const fade = smoothstep(age, 0, 140) * (1 - back);
    this.exposure.set(fade, 0.38 * kick, fade * (camera.aspect > 1.2 ? 0.12 : 0.04));
    this.matte.visible = true;
  }
}
