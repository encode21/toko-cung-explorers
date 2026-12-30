import { MathUtils, Vector3, type Object3D } from "three";
import { readParachuteGrip } from "../avatar/hand-grip";
import { tankerSwordArm } from "./role-motion";
import { braceArm, fitSwordHand, reach, swordHand, shieldHand } from "./two-hands";

const { smoothstep, lerp, clamp } = MathUtils;

// Screen offsets from the middle of the stage. Keep the local player in the middle pair.
export function heroX(rank: number, count: number) {
  const step = count <= 2 ? 0.28 : count === 3 ? 0.24 : count === 4 ? 0.21 : 0.185;
  const seat =
    count % 2
      ? Math.floor(count / 2) + (rank % 2 ? -(rank + 1) / 2 : rank / 2)
      : count / 2 + (rank % 2 ? (rank - 1) / 2 : -1 - rank / 2);
  return (seat - (count - 1) / 2) * step;
}

const point = new Vector3();
const axis = new Vector3();

/** After the avatar's own idle clip, place each weapon in the animated palm. */
export function heroPose(
  scene: Object3D,
  blade: Object3D,
  offhand: Object3D | null,
  sheath: Object3D | null,
  role: string | null,
  time: number,
) {
  const body = blade.parent!;
  const breath = Math.sin(time * 2.2);
  const windup = smoothstep(time, 0.12, 0.54);
  const release = smoothstep(time, 0.54, 0.87);
  const settle = smoothstep(time, 0.87, 1.46);
  const lift = windup - settle;
  const brace = windup - release;
  if (role === "Mage" || role === "Support") {
    const tilt = role === "Mage" ? 0.17 : -0.48;
    blade.rotation.set(
      0.16 - lift * 0.23,
      0,
      0.42 + (role === "Mage" ? 0.24 : 0.12) * (1 - lift) - tilt * lift + breath * 0.03,
    );
    // Centre the staff between both shoulders so even the shortest rig reaches the lower grip.
    const shoulder = scene.getObjectByName(swordHand + "Arm")!;
    const other = scene.getObjectByName(shieldHand + "Arm")!;
    shoulder.getWorldPosition(blade.position);
    body.worldToLocal(blade.position.lerp(other.getWorldPosition(point), 0.5));
    blade.position.add(point.set(-0.015, -0.11 + lift * 0.16 + 0.012 * breath, 0.18 + 0.02 * lift));
    axis.set(0, blade.scale.y, 0).applyQuaternion(blade.quaternion);
    braceArm(scene, swordHand, body, point.copy(blade.position).addScaledVector(axis, 0.09));
    braceArm(scene, shieldHand, body, point.copy(blade.position).addScaledVector(axis, -0.11));
    fitSwordHand(scene, blade, 0.09);
    fitSwordHand(scene, blade, -0.11, shieldHand);
    return;
  }

  const dual = role === "Assassin";
  const tank = role === "Tanker";
  const draw = smoothstep(time, 0.28, 0.72);
  const sweep = smoothstep(time, 0.69, 1.08);
  const arm = (side: "Right" | "Left", x: number, y: number, z: number) => {
    const shoulder = scene.getObjectByName(side + "Arm")!;
    body.worldToLocal(shoulder.getWorldPosition(point));
    reach(scene, side, body, point.add(axis.set(x, y, z)));
  };

  if (dual) {
    const cross = 1 - release;
    const spread = 0.12 + 0.12 * lift - cross * 0.36;
    arm(swordHand, -spread, -0.27 + lift * 0.2 + breath * 0.012, 0.22 + cross * 0.1);
    arm(shieldHand, spread, -0.27 + lift * 0.1 - breath * 0.012, 0.22);
    const angle = 2.25 - 1.06 * lift + 1.75 * cross + breath * 0.05;
    blade.rotation.set(0.15, 0, angle);
    offhand!.rotation.set(0.15, 0, -angle);
  } else if (tank) {
    // Brace the shield, then plant the tip at the floor, including on shorter avatars.
    const [raise, yaw, spread, bend] = tankerSwordArm(breath * 0.02);
    scene
      .getObjectByName(swordHand + "Arm")!
      .rotation.set(-raise - 0.34 * brace, yaw - 0.26 * brace, -spread - 0.14 * brace, "YXZ");
    scene.getObjectByName(swordHand + "Elbow")!.rotation.set(-bend - 0.12 * brace, 0, 0);
    arm(shieldHand, 0.07 - 0.13 * lift, -0.23 + 0.21 * lift + 0.012 * breath, 0.27 + 0.1 * lift);
    offhand!.rotation.set(-0.12, 0.41 - lift * 0.35, -0.08 + lift * 0.16);
  } else {
    // Drop the elbow before turning the point out, keeping the pommel clear of the cuff.
    const lower = smoothstep(time, 0.66, 1.04);
    scene
      .getObjectByName(swordHand + "Arm")!
      .rotation.set(
        -0.56 - 0.18 * draw + (0.88 + 0.014 * breath) * lower,
        0.94 - 1.04 * draw + 0.24 * lower,
        -0.19 - 0.38 * draw - 0.04 * lower,
        "YXZ",
      );
    scene
      .getObjectByName(swordHand + "Elbow")!
      .rotation.set(-1.12 + 0.24 * draw + 0.65 * lower, 0, 0.51 * lower, "YXZ");
    const shoulder = scene.getObjectByName(shieldHand + "Arm")!;
    body.worldToLocal(shoulder.getWorldPosition(point));
    point.add(axis.set(-0.04 + 0.055 * sweep, -0.19 - 0.09 * sweep, 0.29 - 0.17 * sweep));
    braceArm(scene, shieldHand, body, point);
    readParachuteGrip(scene, swordHand, body, point);
    const low = Math.acos(clamp((0.06 - point.y) / (1.56 * blade.scale.y), -1, 0));
    blade.rotation.set(
      0,
      lerp(2.99, 0.84, sweep),
      lerp(1.9 - 0.28 * sweep, low + 0.014 * breath, settle),
      "YXZ",
    );
  }
  readParachuteGrip(scene, swordHand, body, blade.position);
  if (offhand) readParachuteGrip(scene, shieldHand, body, offhand.position);
  if (tank) {
    const planted = Math.acos(clamp((0.035 - blade.position.y) / (1.56 * blade.scale.y), -1, 0));
    blade.rotation.set(0, 0.86, planted - 0.52 * brace, "YXZ");
  }
  fitSwordHand(scene, blade, 0);
  if (offhand) fitSwordHand(scene, offhand, 0, shieldHand);
  if (sheath) {
    sheath.visible = time < 0.72;
    if (!sheath.visible) return;
    sheath.quaternion.copy(blade.quaternion);
    sheath.position
      .copy(blade.position)
      .addScaledVector(axis.set(0, 1, 0).applyQuaternion(blade.quaternion), 0.21 + 0.42 * draw);
    sheath.scale.y = (1 - 0.45 * draw) * (1 - smoothstep(time, 0.56, 0.72));
  }
}
