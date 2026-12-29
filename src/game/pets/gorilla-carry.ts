import { Group, MathUtils } from "three";
import type { GroundGait } from "./gait";
import type { Pieces } from "./pieces";

const { sin, cos } = Math;
const palm = "#77616a",
  skin = "#897378";

// Local +X is the gorilla's left. The wrist stays at the forearm cuff,
// with the thumb behind the traveller and the four fingers wrapping in front.
const gripX = -0.15,
  gripZ = 0.186;
export function holdingHand(hand: Pieces) {
  hand.ball(palm, [0, 0, 0.035], [0.149, 0.158, 0.126]);
  hand.ball(skin, [0.042, 0, 0.174], [0.088, 0.155, 0.136], [0, -0.11, 0]);
  // Bent thumb and thenar pad.
  hand.ball(skin, [-0.151, 0.057, 0.026], [0.145, 0.083, 0.077], [0, 0.23, -0.25]);
  hand.ball(skin, [-0.252, 0.096, 0.085], [0.069, 0.064, 0.105], [0, -0.62, 0]);
  for (let j = 0; j < 4; j++) {
    const y = (1.5 - j) * 0.072;
    const reach = [0.197, 0.231, 0.215, 0.164][j]!;
    const r = j === 3 ? 0.036 : 0.041;
    const z = 0.327 - 0.012 * Math.abs(j - 1.5);
    hand.loft(
      skin,
      [
        [0.058, y, 0.145, 0.046, r],
        [0.059, y, 0.231, 0.071, r * 1.05],
        [0.025, y, 0.295, 0.067, r * 1.09],
        [-0.071, y, z, 0.052, r],
        [-reach * 0.73, y, z + 0.004, 0.046, r],
        [-reach, y - 0.009, z - 0.026, 0.041, r * 0.96],
        [-reach - 0.033, y - 0.014, z - 0.064, 0.035, r * 0.73],
        [-reach - 0.038, y - 0.014, z - 0.087, 0, 0],
      ],
      12,
    );
  }
}

/** Resolve the carrying wrist and the avatar anchor before elbow IK. */
export class GorillaCarry {
  readonly grip = new Group();
  private jump = 0;
  constructor() {
    this.grip.name = "GorillaGrip";
  }
  torso(body: Group, head: Group, gait: GroundGait, jumping: boolean, dt: number) {
    this.jump = MathUtils.damp(this.jump, jumping ? 1 : 0, jumping ? 10 : 13, dt);
    const support = gait.paw(true, -1);
    const drive = gait.moving * (1 - this.jump);
    const load = drive * (1 - support.lift);
    // Rock into the free knuckles, then lift the chest as the feet push off.
    body.position.x -= 0.065 * load;
    body.position.y += 0.061 + 0.047 * drive * support.lift + 0.127 * this.jump;
    body.position.z -= 0.083 * this.jump;
    body.rotation.x += -0.153 + 0.25 * load - 0.56 * this.jump;
    body.rotation.y += 0.079 * drive * sin(gait.wave - 0.54);
    body.rotation.z += 0.122 * load;
    head.rotation.x += 0.092 - 0.17 * load + 0.36 * this.jump;
  }
  hand(paw: Group, body: Group, gait: GroundGait, t: number) {
    const swing = gait.moving * sin(gait.wave - 0.48);
    const lift = gait.moving * cos(2 * gait.wave - 0.58);
    // Stabilise the wrist against the bounce and yaw of the shoulders.
    paw.position.set(
      0.786 + body.position.x * 0.51 + swing * 0.048 - 0.046 * this.jump,
      0.786 + (body.position.y - 0.689) * 0.52 + 0.024 * lift + 0.43 * this.jump,
      0.854 + 0.097 * gait.moving + 0.064 * swing - 0.22 * this.jump,
    );
    paw.rotation.set(
      -0.045 + 0.032 * lift,
      -0.12 + 0.05 * swing,
      0.023 * sin(t * 2.2) - 0.056 * swing,
    );
    this.grip.position.set(gripX, 0, gripZ).applyQuaternion(paw.quaternion).add(paw.position);
    this.grip.rotation.set(0.044 * lift + 0.087 * this.jump, paw.rotation.y, paw.rotation.z);
  }
  support(paw: Group, front: boolean, side: number, lift: number, fast: number) {
    const jump = this.jump;
    if (front) {
      paw.position.y += (0.081 + 0.064 * fast) * lift;
      paw.position.x -= 0.083 * lift;
      paw.position.x = MathUtils.lerp(paw.position.x, -0.808, jump);
      paw.position.y = MathUtils.lerp(paw.position.y, 1.29, jump);
      paw.position.z = MathUtils.lerp(paw.position.z, 0.676, jump);
      paw.rotation.x = MathUtils.lerp(paw.rotation.x, -1.82, jump);
      paw.rotation.z -= 0.37 * jump;
    } else {
      paw.position.y += (0.061 + 0.081 * fast) * lift + 0.172 * jump;
      paw.position.z -= 0.169 * lift * fast + (0.136 + 0.067 * side) * jump;
      paw.rotation.x += 0.49 * lift * fast + 0.39 * jump;
    }
  }
}
