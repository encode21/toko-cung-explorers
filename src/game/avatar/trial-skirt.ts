import {
  DynamicDrawUsage,
  MathUtils,
  Matrix4,
  Vector3,
  type BufferAttribute,
  type SkinnedMesh,
} from "three";

const { clamp, lerp, smoothstep } = MathUtils;
type Joint = { idx: number; p: Vector3 };
type Leg = { knee: Joint; ankle: Joint };

// The unsuffixed Forest meshes and the Oasis hem are the fitted leggings.
// Pins, ruffles, borders and ties must move with the fabric they decorate.
export function outerSkirt(name: string) {
  return (
    /_Drape_Oasis|_Forest(?:Leaves|Petals)_Drape_1$|_ForestEmbroidery_Drape$|^ForestStreamers$/.test(
      name,
    ) ||
    /^(?:PleatedSkirt$|Wardrobe_bottom_(?:tennis|tutu|starlit|gothic|sakura|parade)_Body_)/.test(
      name,
    )
  );
}

// All panels are skinned to the pelvis. Drive the entire circumference from
// the leading knee and trailing heel so a stride never splits the centre seam.
export function createSkirt(hips: Joint, limbs: readonly Leg[], width: number, midi = false) {
  const panels: {
    i: number;
    knee: number;
    hem: number;
    front: number;
    lift: number;
    tuck: number;
  }[] = [];

  function add(i: number, x: number, y: number, z: number) {
    // Smoothly round the source knee at .57, between hip .93 and ankle .18.
    const t = (0.93 - y) / 0.36;
    const knee = clamp(t < 0.77 ? t : t > 1.23 ? 1 : 1 - (1.23 - t) ** 2 / 0.92, 0, 1);
    const hem = clamp((t - knee) * (0.36 / 0.39), 0, 1);
    const radius = Math.hypot(x, z);
    const front = smoothstep(z, -0.54 * radius, 0.31 * radius);
    const lift =
      (1 - smoothstep(y, 0.91, 1.068)) * Math.min(0.227, 0.32 * Math.max(z, 0.07) + 0.093);
    // Ease the largest petals away from relaxed hands, preserving the bow.
    const tuck =
      0.23 *
      smoothstep(y, 0.62, 0.765) *
      (1 - smoothstep(y, 0.84, 0.982)) *
      smoothstep(Math.abs(x), 0.22, 0.37) *
      smoothstep(z, -0.33, -0.18);
    panels.push({ i, knee, hem, front, lift, tuck });
  }

  function attach(garment: SkinnedMesh, printed: boolean) {
    if (!panels.length) return;
    // The two printed skirts have narrower half panels and a closed lining.
    const belowKnee = midi && panels.some((p) => p.hem > 0.46);
    const long = panels.some((p) => p.hem > 0.77);
    const position = garment.geometry.getAttribute("position") as BufferAttribute;
    const start = 3 * panels[0]!.i,
      end = 3 * (panels[panels.length - 1]!.i + 1);
    const rest = position.array.slice(start, end);
    position.setUsage(DynamicDrawUsage);
    const rig = garment.skeleton;
    const inverse = new Matrix4(),
      sample = new Vector3();
    const joints = [limbs[0]!.knee, limbs[1]!.knee, limbs[0]!.ankle, limbs[1]!.ankle];
    const a = new Vector3(),
      b = new Vector3(),
      c = new Vector3(),
      d = new Vector3();
    const offsets = [a, b, c, d];
    let first = true;

    // Position buffers are uploaded before onBeforeRender. Read the current
    // pose after the rig traversal and before upload, including shadow passes.
    const update = garment.updateMatrixWorld;
    garment.updateMatrixWorld = function (force) {
      update.call(this, force);
      inverse
        .multiplyMatrices(rig.bones[hips.idx]!.matrixWorld, rig.boneInverses[hips.idx]!)
        .invert();
      let changed = first;
      for (let j = 0; j < joints.length; j++) {
        const { idx, p } = joints[j]!;
        sample
          .setFromMatrixPosition(rig.bones[idx]!.matrixWorld)
          .applyMatrix4(inverse)
          .sub(p)
          .divideScalar(width);
        if (sample.distanceToSquared(offsets[j]!) > 1e-9) {
          offsets[j]!.copy(sample);
          changed = true;
        }
      }
      if (!changed) return;
      first = false;

      // All distances are in the same unscaled space as the source wardrobe.
      const forward = Math.max(0, a.z, b.z),
        back = Math.min(0, a.z, b.z);
      const lead = smoothstep(a.z - b.z, -0.08, 0.08);
      const rise = lerp(b.y, a.y, lead) * smoothstep(forward, 0, 0.08);
      const fall = lerp(a.y, b.y, lead) * smoothstep(-back, 0, 0.08);
      const seated = smoothstep(Math.min(a.y, b.y), 0.24, 0.68);
      const spread = Math.max(0, -a.x - 0.035, b.x - 0.035) * 3.5;
      // With legs astride, only the front of the long wrap needs the full
      // knee span. Let the fabric behind the saddle fall closer to the hips.
      const astride = belowKnee ? seated * smoothstep(spread, 0.42, 1.28) : 0;
      const footSpread = Math.max(0, -c.x - 0.105, d.x - 0.105) * 2.2;
      const rearFoot = Math.min(0, c.z, d.z);
      const toe = Math.max(0.74 * forward, c.z, d.z);
      // A lifted heel can be behind the thigh, well above the resting hem.
      const heel =
        Math.min(
          0,
          (c.z - 0.06) * smoothstep(c.y, 0.19, 0.655),
          (d.z - 0.06) * smoothstep(d.y, 0.19, 0.655),
        ) * (long ? 1 : 0.31);
      const train = lerp(
        Math.min(heel * 1.04, 0.77 * rearFoot),
        long ? 0.77 * Math.min(c.z, d.z) : 0,
        seated,
      );
      const rearLift = lerp(fall, rise * (long ? 0.58 : 0.3), seated) - 0.22 * heel;
      const extended = midi ? seated * smoothstep(Math.max(c.z - a.z, d.z - b.z), 0.39, 0.65) : 0;
      const arch = smoothstep(forward, 0.03, 0.52);
      // Clear the heel during the recovery phase of a running stride.
      const backRise = printed
        ? lerp(rearLift + 0.39 * smoothstep(Math.max(c.y, d.y), 0.69, 0.99), 0.31, seated)
        : rearLift;
      // Relax the short denim and pleated hems between the lifted knee
      // and the trailing foot. A seated pose still needs full lap clearance.
      const stride =
        printed && !midi
          ? (1 - seated) *
            smoothstep(forward - back, 0.07, 0.36) *
            (1 - smoothstep(rise, 0.13, 0.24))
          : 0;
      for (const { i, knee, hem, front: radial, lift, tuck } of panels) {
        const j = 3 * i - start;
        // On the lap, carry the side seam forward around each thigh. Weight
        // the facing by depth so all vertices at its centre stay together.
        const front = printed
          ? lerp(radial, smoothstep((rest[j + 2]! - hips.p.z) / width, -0.18, 0.1), seated)
          : radial;
        // Widen only the printed skirts below the fitted waistband.
        const easeOut = printed ? smoothstep(knee, 0, 0.2) : 0;
        const extraDepth = 0.18 * easeOut * (rest[j + 2]! - hips.p.z);
        const overKnee = (0.08 - 0.05 * seated - 0.02 * knee * knee) * easeOut * front * arch;
        const wrap = printed ? 1.05 * front * (1 - front) * knee * seated : 0;
        const ease = printed ? 1.05 + seated * (0.25 - 0.23 * knee ** 3) : 1;
        const rear = Math.min(knee * back, heel * (1 - (1 - Math.min(1, knee * 1.53)) ** 2));
        const z = lerp(
          lerp(rear, train, Math.min(1, hem * (1.52 - 0.52 * seated))),
          lerp(knee * 0.87 * forward, toe, hem),
          front,
        );
        const y =
          lerp(knee * backRise, knee * rise * 0.93 + ease * lift * arch * (1 - hem * 0.36), front) -
          hem * 0.39 * rearFoot;
        // A knee-length hem falls over the front of the knees when seated.
        const lap = midi ? smoothstep(knee, 0.61, 0.96) * arch * front * front : 0;
        const gather = astride * (1 - radial);
        const flare = printed
          ? knee * spread * (1 + 0.7 * (1 - knee)) * (1 - 0.68 * gather)
          : lerp(knee * spread, footSpread, hem) * (long ? 1 : 0.34 + 0.66 * front);
        const clearance = 1 - stride * (0.71 - 0.22 * front);

        position.setXYZ(
          i,
          rest[j]! * (printed ? 1 + 0.068 * easeOut : 1 - tuck * (1 - seated)) * (1 + flare),
          rest[j + 1]! +
            width *
              ((y + overKnee) * clearance -
                (0.148 - 0.204 * extended) * lap -
                0.105 * knee * gather),
          rest[j + 2]! + width * (z + wrap + 0.161 * lap) + extraDepth,
        );
      }
      position.clearUpdateRanges();
      position.addUpdateRange(start, end - start);
      position.needsUpdate = true;
    };
  }
  return { add, attach };
}
