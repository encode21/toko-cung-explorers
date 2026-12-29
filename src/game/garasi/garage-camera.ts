import { MathUtils, type Camera } from "three";
import { ease, type CastPose } from "./garage-floor.ts";

export class GarageOrbit {
  angle = 0;
  tilt = 0;

  drag(dx: number, dy: number) {
    this.angle -= dx * 0.008;
    this.tilt -= dy * 0.0055;
  }

  apply(camera: Camera, p: Pick<CastPose, "x" | "z">, side: number) {
    const sin = Math.sin(this.angle),
      cos = Math.cos(this.angle);
    const x = MathUtils.clamp(p.x + sin * 5.3, -side, side);
    const z = MathUtils.clamp(p.z + cos * 5.3, -9.3, 11.7);
    const back = Math.hypot(x - p.x, z - p.z);
    camera.position.set(x, 3.45 + 0.65 * ease(5 - back), z);
    const targetX = p.x - 1.8 * sin,
      targetZ = p.z - 1.8 * cos;
    camera.lookAt(targetX, 1.16, targetZ);
    if (!this.tilt) return;

    // Walls shorten the boom. Clamp the actual viewing angle, not just the drag.
    const down = Math.atan2(camera.position.y - 1.16, Math.hypot(x - targetX, z - targetZ));
    const upLimit = down + 1.42;
    const downLimit = 1.18 - down;
    this.tilt = MathUtils.clamp(this.tilt, -downLimit, upLimit);
    camera.rotateX(this.tilt);

    // Look above the player or down at their feet, not at the floor behind them.
    if (back > 1) {
      const limit = this.tilt > 0 ? upLimit : downLimit;
      const slide = (1 - 1 / back) * MathUtils.smoothstep(Math.abs(this.tilt), 0, limit);
      camera.position.x = MathUtils.lerp(x, p.x, slide);
      camera.position.z = MathUtils.lerp(z, p.z, slide);
    }
  }
}
