import { Group, type Object3D } from "three";
import type { CatPose } from "./cat-rig";
import { CAT_WORLD_SCALE, isCat } from "./catCoats";
import { eggShell } from "./egg";
import { largeAdult, type PetKind } from "./model";
import { Pieces, disposeParts } from "./pieces";
// Peak visible height at unit scale in the idle cycle. Ignore the hover
// offset and reaction effects. A hatchling is one fifth of a 1.554 m avatar.
const babyHeight: Record<PetKind, number> = {
  oyen: 0.976,
  persia: 0.958,
  kucing: 0.976,
  shiba: 1.016,
  husky: 1.179,
  panda: 0.917,
  gorila: 1.117,
  naga: 1.397,
  celestial: 1.387,
  pegasus: 1.3,
  feniks: 1.355,
  naga_merah: 1.48,
  raptor: 1.28,
  kirana: 1.29,
  nila: 1.329,
  naga_mecha: 1.247,
  doberman: 0.939,
  poodle: 0.968,
  samoyed: 0.878,
};
export function petScale(stage: number, kind: PetKind = "oyen") {
  if (stage === 0) return 1.554 / 5 / babyHeight[kind];
  // Same peak heights as the upright blue dragon until the four-legged stage.
  if (kind === "celestial") {
    if (stage === 1) return 1.084 / 1.558;
    if (stage === 2) return 0.66;
    if (stage === 3) return 0.9;
  }
  if (kind === "naga" && stage === 1) return 0.707;
  if (kind === "feniks" && stage === 3) return 1.25;
  const scale = [1, 0.73, 0.88, 1, 0.84][stage] ?? 1;
  // Match the cats' peak idle heights before their shared world reduction.
  return kind === "nila" ? scale * ([1, 0.776, 0.79, 0.77][stage] ?? 1) : scale;
}

/** Keep the same proportions in the world on foot and in the hand.
 * Catalog previews keep a separate display scale. */
export function worldScale<T extends { root: Group }>(rig: T, kind: PetKind, stage: number) {
  const adult = largeAdult(kind, stage);
  if (adult) rig.root.scale.multiplyScalar(adult.scale);
  if (isCat(kind) && stage !== 4) rig.root.scale.multiplyScalar(CAT_WORLD_SCALE);
  if (kind === "kirana") rig.root.scale.multiplyScalar([1, 1.08, 1.23, 1.48][stage] ?? 1);
  if (kind === "gorila") rig.root.scale.multiplyScalar([1, 1.14, 1.43, 1.82][stage] ?? 1);
  return rig;
}

/** Follow the head on a long dragon, or the saddle on a conventional mount.
 * Only the offset scales with the pet. The rider keeps their own size. */
export function positionRider(
  seat: Group,
  rig: {
    root: Object3D;
    body: Object3D;
    mountPoint?: Object3D | undefined;
    grip?: Object3D | undefined;
    saddleHeight: number;
    saddleDepth?: number | undefined;
  },
) {
  if (rig.grip) {
    // Idle rigs have feet at the origin. Keep the waist in the centre of
    // the fingers, regardless of the animal's scale or the tilt of its wrist.
    seat.quaternion.copy(rig.grip.quaternion);
    seat.position.set(0, -0.61, 0).applyQuaternion(seat.quaternion);
    seat.position.x += rig.grip.position.x * rig.root.scale.x;
    seat.position.y += rig.grip.position.y * rig.root.scale.y;
    seat.position.z += rig.grip.position.z * rig.root.scale.z;
    return;
  }
  const support = rig.mountPoint ?? rig.body;
  seat.position
    .set(0, rig.saddleHeight * support.scale.y, rig.saddleDepth ?? -0.072)
    .applyQuaternion(support.quaternion)
    .add(support.position)
    .multiply(rig.root.scale);
  seat.quaternion.copy(support.quaternion);
}

export function eggRig(kind: PetKind, size: number) {
  const root = new Group(),
    pivot = new Group(),
    b = new Pieces();
  root.scale.setScalar(size);
  root.add(pivot);
  eggShell(b, kind);
  const body = b.attach(pivot, [0, 0.46, 0]);
  return {
    root,
    body,
    saddleHeight: 0,
    dispose: () => disposeParts(root),
    animate(t: number, _dt: number, { roll, speed, happy }: CatPose) {
      pivot.rotation.z = roll * Math.PI * 2;
      pivot.position.y = 0.46 * (1 - Math.cos(pivot.rotation.z));
      body.position.y =
        0.7 +
        0.067 * Math.sin(t * 3) +
        (happy < 0.75 ? 0.18 * Math.abs(Math.sin(happy * 8.38)) : 0);
      body.rotation.set(
        0.08,
        0.045 * Math.min(speed, 1) * Math.sin(t * 6),
        0.115 * Math.sin(t * 3),
      );
      body.scale.y = 1 + 0.016 * Math.sin(t * 3.2);
    },
  };
}
