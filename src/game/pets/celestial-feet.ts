import { MathUtils, Quaternion, Vector3, type Object3D } from "three";

// The exported Walk has 32 intervals, Run has 24. Contact begins at
// HL, FL, HR, FR (walk) and HL, HR, FL, FR (gallop), not diagonal pairs.
const steps = [
  ["Hind", "L", 0, 0],
  ["Fore", "L", 8, 12],
  ["Hind", "R", 16, 4],
  ["Fore", "R", 24, 16],
] as const;

// Work in the pet frame: the chase camera, bank and world origin must have
// no effect on gait. Share corrections between segments, keeping the
// animated back, toe roll and the rider's socket untouched.
export function celestialFeet(model: Object3D) {
  const legs = steps.map(([end, side, walk, run]) => {
    const parts = end === "Hind" ? ["Arm", "Shin", "Hock", "Paw"] : ["Arm", "Shin", "Paw"];
    const chain = parts.map((part) => {
      const joint = model.getObjectByName(end + part + side)!;
      return { joint, bind: joint.position.clone() };
    });
    const paw = chain[chain.length - 1]!.joint;
    const pad = paw.getWorldPosition(new Vector3());
    pad.y = 0;
    pad.z += 0.207;
    const rest = pad.clone();
    const heel = pad.clone();
    heel.z -= 0.259;
    paw.worldToLocal(heel);
    paw.worldToLocal(pad);
    return {
      chain,
      paw,
      pad,
      heel,
      rest,
      outward: end === "Fore" ? 0 : Math.sign(rest.x),
      walk: walk / 32,
      run: run / 24,
      lock: new Vector3(),
      offset: new Vector3(),
      planted: false,
    };
  });
  const delta = new Vector3(),
    point = new Vector3(),
    shift = new Vector3();
  const inverse = new Quaternion(),
    basis = new Quaternion();
  function sample(paw: Object3D, pad: Vector3, result: Vector3) {
    result.copy(pad);
    for (let joint: Object3D | null = paw; joint && joint !== model; joint = joint.parent)
      result.applyQuaternion(joint.quaternion).add(joint.position);
    return result;
  }
  let corrected = false;
  let previous = 0;
  return {
    reset() {
      if (!corrected) return;
      for (const { chain } of legs) for (const { joint, bind } of chain) joint.position.copy(bind);
      corrected = false;
    },
    apply(
      phase: number,
      stride: number,
      walk: number,
      run: number,
      yaw: number,
      distance: number,
      scale: number,
    ) {
      const turn = previous - yaw;
      previous = yaw;
      const stepping = walk + run;
      if (!stepping) {
        for (const leg of legs) {
          leg.planted = distance === 0;
          leg.lock.copy(leg.rest);
          leg.offset.setScalar(0);
        }
        return;
      }
      corrected = true;
      const cos = Math.cos(turn),
        sin = Math.sin(turn);
      for (const leg of legs) {
        const { chain, paw, pad, lock, offset } = leg;
        const fast = run > walk;
        const step = (phase - (fast ? leg.run : leg.walk) + 1) % 1;
        const duty = fast ? 6 / 24 : 19 / 32;
        // Only the fastest teen/adult chases reach the cadence limit.
        // Match the extra travel during support and recover in the air.
        const extra = run * Math.max(0, stride - 2.88);
        const reach = extra * (0.125 - step + MathUtils.smoothstep(step, 0.25, 1));
        // Give the rear claws a centimetre of lateral clearance when the
        // extended gallop brings the two paws together under the belly.
        const spread = leg.outward * 0.01 * MathUtils.smoothstep(extra, 0, 0.6);
        // Evaluate the sole in model space, independent of parent transforms.
        sample(paw, pad, point);
        point.z += reach;
        point.x += spread;
        const low = Math.min(point.y, sample(paw, leg.heel, shift).y);
        const blend = run !== 1 && walk !== 1;
        // A blended leg can touch down a little before its authored beat.
        // Hold the contact in the moving frame until toe-off, including
        // blends with idle where the paw moves despite zero root speed.
        const near = low < 0.004 || (!blend && step <= duty);
        delta.setScalar(0);
        if (near && leg.planted && cos > Math.cos(0.25)) {
          const x = lock.x;
          lock.set(cos * x + sin * lock.z, 0, cos * lock.z - sin * x - distance);
          delta.subVectors(lock, point);
          delta.y = 0;
        }
        // Make room for the next step without dragging or stretching the
        // leg. Unwind the correction while the paw is clear of the floor.
        const stretch = delta.length();
        const settling = !distance && stepping < 0.25;
        // On a long walking stride the outside paw travels farther through
        // a turn. Keep it planted across the bend until the true toe-off.
        const limit = walk === 1 && distance > 0 && scale > 1 ? 0.125 : 0.095;
        const release = stretch > limit || !near || settling;
        const remaining = settling ? Math.hypot(point.x - leg.rest.x, point.z - leg.rest.z) : 0;
        const clearance = release
          ? 0.018 *
            MathUtils.smoothstep(Math.max(stretch, offset.length(), remaining), 0.001, 0.024)
          : 0.018 * MathUtils.smoothstep(stretch, limit - 0.04, limit);
        if (release) delta.copy(offset).multiplyScalar(0.5);
        offset.copy(delta);
        leg.planted = near;
        lock.copy(point).add(delta);
        delta.y = Math.max(0, clearance - low);
        delta.z += reach;
        delta.x += spread;
        for (const { joint, bind } of chain) {
          bind.copy(joint.position);
          if (!delta.lengthSq()) continue;
          basis.identity();
          for (let parent = joint.parent; parent && parent !== model; parent = parent.parent)
            basis.premultiply(parent.quaternion);
          shift.copy(delta).applyQuaternion(inverse.copy(basis).invert());
          joint.position.addScaledVector(shift, 1 / chain.length);
        }
      }
    },
  };
}
