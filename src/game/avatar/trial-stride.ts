import {
  AnimationClip,
  Euler,
  MathUtils,
  Object3D,
  Quaternion,
  QuaternionKeyframeTrack,
  Vector3,
  VectorKeyframeTrack,
} from "three";
import { trialScale } from "./trial-proportions.ts";
import { FALL_SECONDS, jumpPose, type JumpLead } from "./trial-jump.ts";
import { STOP_SECONDS, stopPose, type StopSide } from "./run-stop.ts";

type Model = "aether" | "oguri";
export type StrideFit = "wardrobe" | "costume" | "wide";
const cache = new WeakMap<AnimationClip, Map<string, AnimationClip>>();
const { clamp, degToRad } = MathUtils;

// A full two-step cycle. At a relaxed stick speed the walk takes 27 frames
// at 30 fps. Beyond that, increase cadence rather than overextend the knee.
export const WALK_METRES = 2.376;
export const RUN_METRES = 4.44;
export const STROLL_METRES = 1.38;

// Metres per full left-to-left cycle. Children have proportionally shorter legs.
export function strideRate(
  clip: AnimationClip,
  speed: number,
  ageScale: number,
  shortStep = false,
) {
  const running = clip.name === "Run";
  const gait = running ? run : shortStep ? stroll : walk;
  const hz = speed / (gait.distance * ageScale);
  return clip.duration * clamp(hz, 0, 2.28);
}

// Periodic cubic curves. Keys are spaced at 5% of a cycle, starting with
// left heel contact. Keep both velocity and pose continuous across the wrap.
function curve(keys: number[], phase: number, tangents?: number[]) {
  const x = phase * keys.length;
  const i = Math.floor(x);
  const t = x - i;
  const a = keys[(i + keys.length - 1) % keys.length]!,
    b = keys[i]!,
    c = keys[(i + 1) % keys.length]!,
    d = keys[(i + 2) % keys.length]!;
  const m0 = tangents?.[i] ?? (c - a) * 0.5;
  const m1 = tangents?.[(i + 1) % keys.length] ?? (d - b) * 0.5;
  return b + t * (m0 + t * (3 * (c - b) - 2 * m0 - m1 + t * (m0 + m1 + 2 * (b - c))));
}

// Soft stick input covers less ground without stretching the same long step in time.
// Pitch in degrees, sole clearance and ankle travel in metres.
const stroll = {
  distance: STROLL_METRES,
  start: 0.25,
  pitch: [-9, -4, 0, 0, 0, 0, 0, 0, 4, 12, 26, 38, 41, 36, 25, 12, 2, -6, -10, -11],
  lift: [
    0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.01, 0.033, 0.045, 0.052, 0.05, 0.041, 0.033, 0.025, 0.01,
  ],
  swing: [-0.356, -0.331, -0.273, -0.185, -0.074, 0.052, 0.174, 0.27, 0.309],
};
const walk = {
  distance: WALK_METRES,
  start: 0.423,
  pitch: [-15, -6, 0, 0, 0, 0, 1, 6, 19, 37, 57, 64, 55, 39, 22, 7, -4, -12, -17, -19],
  lift: [
    0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.019, 0.052, 0.076, 0.071, 0.058, 0.048, 0.043, 0.034, 0.016,
  ],
  // Travel relative to the ground until toe-off, then relative to the hips.
  swing: [-0.604, -0.532, -0.397, -0.216, -0.024, 0.169, 0.334, 0.44, 0.474],
};
const run = {
  distance: RUN_METRES,
  start: 0.32,
  pitch: [-5, 0, 0, 11, 37, 56, 70, 80, 87, 89, 84, 76, 62, 45, 29, 15, 5, -4, -11, -12],
  lift: [
    0, 0, 0, 0, 0, 0.036, 0.124, 0.244, 0.347, 0.41, 0.43, 0.414, 0.364, 0.284, 0.206, 0.152, 0.118,
    0.091, 0.057, 0.021,
  ],
  swing: [
    -0.595, -0.675, -0.697, -0.643, -0.55, -0.446, -0.325, -0.189, -0.023, 0.15, 0.295, 0.414,
    0.495, 0.534, 0.488,
  ],
};

// Joint interpolation is not linear in sole height. Preserve the intended
// clearance through a transition, especially when only one gait is airborne.
export function strideLift(distance: number, phase: number) {
  const gait = distance === RUN_METRES ? run : distance === STROLL_METRES ? stroll : walk;
  return Math.max(0, curve(gait.lift, phase));
}

// Ratio of the standing scales to those used for the original sole samples.
const bootScale = {
  male: trialScale("aether") / (1.8471 / 1.80596),
  female: trialScale("oguri") / (1.8471 / 1.652806),
};

// Contact envelope of the heel, ball and toe in each boot's ankle frame.
// As the heel rises the ankle rolls forward around the planted toe.
export function shoeHeight(oguri: boolean, angle: number, dressed: boolean) {
  const scale = oguri ? bootScale.female : bootScale.male;
  const c = Math.cos(angle) * scale,
    s = Math.sin(angle) * scale;
  // Fitted shoes have a different heel and a shorter toe than the boots.
  // Sub-millimetre clearance for interpolation between baked keys.
  const pad = 0.00085;
  if (dressed)
    return (
      pad +
      (oguri
        ? Math.max(
            0.148 * c - 0.0753 * s,
            0.1475 * c + 0.1321 * s,
            0.1438 * c + 0.1576 * s,
            0.1376 * c + 0.18 * s,
            0.1326 * c + 0.1836 * s,
          )
        : Math.max(
            0.098 * c - 0.079 * s,
            0.0975 * c + 0.1387 * s,
            0.0937 * c + 0.1654 * s,
            0.0872 * c + 0.1889 * s,
            0.082 * c + 0.1927 * s,
          ))
    );
  // The original right boot of Aether extends ~3 mm beyond the left
  // at the toe. Use the outer profile so both boots clear the floor.
  return (
    pad +
    (oguri
      ? Math.max(
          0.148 * c - 0.034 * s,
          0.148 * c + 0.073 * s,
          0.1473 * c + 0.109 * s,
          0.1378 * c + 0.199 * s,
        )
      : Math.max(
          0.098 * c - 0.064 * s,
          0.098 * c + 0.134 * s,
          0.0966 * c + 0.1663 * s,
          0.0935 * c + 0.188 * s,
        ))
  );
}

function footPath(oguri: boolean, gait: typeof walk, dressed: boolean) {
  const { distance: stride, start } = gait;
  let roll = 0;
  const travel = gait.pitch.map((degrees, i) => {
    const angle = degToRad(degrees);
    const prev = degToRad(gait.pitch[i - 1] ?? degrees);
    roll +=
      ((angle - prev) * (shoeHeight(oguri, prev, dressed) + shoeHeight(oguri, angle, dressed))) / 2;
    return start - (stride * i) / gait.pitch.length + roll;
  });
  const release = gait.pitch.length - gait.swing.length;
  // Match the planted shoe's ground speed at both joins. The incoming
  // swing samples alone give the heel a forward skid at phase zero.
  const tangents = gait.pitch.slice(0, release).map((degrees, i) => {
    const rate = degToRad(gait.pitch[i + 1]! - (gait.pitch[i - 1] ?? gait.pitch.at(-1)!)) / 2;
    return -stride / gait.pitch.length + rate * shoeHeight(oguri, degToRad(degrees), dressed);
  });
  travel.splice(release, gait.swing.length, ...gait.swing);
  // Carry the roll of the individual sole through the start of recovery.
  if (!oguri) {
    travel[release]! -= gait === stroll ? 0.022 : gait === run ? 0.024 : 0.032;
    travel[release + 1]! -= gait === stroll ? 0.009 : gait === run ? 0.011 : 0.016;
  }
  return (phase: number) => {
    const pitch = degToRad(curve(gait.pitch, phase));
    const y = shoeHeight(oguri, pitch, dressed) + Math.max(0, curve(gait.lift, phase));
    return { pitch, y, z: curve(travel, phase, tangents) };
  };
}

function rotation(pitch: number, yaw = 0, roll = 0) {
  return new Quaternion().setFromEuler(new Euler(pitch, yaw, roll, "YXZ"));
}

// Upper arm and forearm spread in degrees. Keep the wrist just outside the
// hip on the backswing, with extra room for Oguri's skirt and Aether's stole.
function armWidth(id: Model, fit: StrideFit, running: boolean): [number, number] {
  if (fit === "wardrobe")
    return id === "oguri" ? [25, running ? 8 : 13] : running ? [22, 6] : [21, 10];
  if (id === "oguri") {
    if (fit === "wide") return running ? [29, 22] : [28, 30];
    return [23, 23];
  }
  if (fit === "wide") return running ? [31, 26] : [23, 26];
  return running ? [23, 24] : [20, 24];
}

/** Bake once per source GLB, not during gameplay. The two rigs use different
 * units and joint axes. Author in metres with +Z forward, then convert world
 * rotations back into the local bind frames used by Three's mixer. */
export function trialStride(
  scene: Object3D,
  id: Model,
  source: AnimationClip,
  variant: "Stroll" | StopSide | undefined = undefined,
  fit: StrideFit = "costume",
) {
  if (source.name !== "Walk" && source.name !== "Run") return source;
  return bakeMotion(scene, id, source, variant, fit);
}

export function trialJump(
  scene: Object3D,
  id: Model,
  source: AnimationClip,
  lead: JumpLead,
  fit: StrideFit = "costume",
) {
  if (source.name !== "Jump" && source.name !== "JumpFall") return source;
  return bakeMotion(scene, id, source, lead, fit);
}

function bakeMotion(
  scene: Object3D,
  id: Model,
  source: AnimationClip,
  variant: "Stroll" | StopSide | JumpLead | undefined,
  fit: StrideFit,
) {
  const store = cache.get(source) ?? new Map<string, AnimationClip>();
  const shortStep = variant === "Stroll";
  const stop = variant === "StopLeft" || variant === "StopRight" ? variant : undefined;
  const jumping = typeof variant === "number";
  const falling = source.name === "JumpFall";
  const key = fit + (variant ?? "");
  const cached = store.get(key);
  if (cached) return cached;
  const running = source.name === "Run";
  const oguri = id === "oguri";
  const scale = trialScale(id);
  const bones = new Map<string, Object3D>();
  scene.updateWorldMatrix(true, true);
  scene.traverse((o) => bones.set(o.name.replace(/^mixamorig/, "").replace(/_0\d+$/, ""), o));
  const frames = jumping ? 24 : stop ? 36 : 80;
  const duration = falling ? FALL_SECONDS : stop ? STOP_SECONDS : source.duration;
  const times = Array.from({ length: frames + 1 }, (_, i) => (duration * i) / frames);
  const rotations = new Map<string, number[]>();
  const position = (bone: Object3D) => bone.getWorldPosition(new Vector3()).multiplyScalar(scale);
  function joint(name: string) {
    const node = bones.get(name)!;
    const bind = node.getWorldQuaternion(new Quaternion());
    const parentInv = node.parent!.getWorldQuaternion(new Quaternion()).invert();
    const values: number[] = [];
    rotations.set(node.name + ".quaternion", values);
    return {
      node,
      pos: position(node),
      key(delta: Quaternion, parent: Quaternion) {
        const local = parentInv
          .clone()
          .multiply(parent.clone().invert())
          .multiply(delta)
          .multiply(bind);
        values.push(local.x, local.y, local.z, local.w);
      },
    };
  }
  const hip = joint(oguri ? "Hip" : "Hips");
  const waist = joint(oguri ? "Waist" : "Spine"),
    back = joint(oguri ? "Spine" : "Spine1"),
    chest = joint(oguri ? "Chest" : "Spine2"),
    neck = joint("Neck"),
    head = joint("Head");
  const parent = hip.node.parent!;
  const parentInv = parent.getWorldQuaternion(new Quaternion()).invert();
  const units = parent.getWorldScale(new Vector3()).multiplyScalar(scale);
  const translation: number[] = [];
  const foot = footPath(oguri, running ? run : shortStep ? stroll : walk, fit === "wardrobe");
  const [armAngle, forearmAngle] = armWidth(id, fit, running || jumping);
  const limbs = [1, -1].map((sign) => {
    const side = sign === 1 ? "Left" : "Right",
      suffix = side[0]!;
    const thigh = joint(oguri ? "Thigh_" + suffix : side + "UpLeg"),
      shin = joint(oguri ? "Knee_" + suffix : side + "Leg"),
      ankle = joint(oguri ? "Ankle_" + suffix : side + "Foot"),
      collar = joint(oguri ? "Shoulder_" + suffix : side + "Shoulder"),
      arm = joint(oguri ? "Arm_" + suffix : side + "Arm"),
      elbow = joint(oguri ? "Elbow_" + suffix : side + "ForeArm");
    const hand = joint(oguri ? "Wrist_" + suffix : side + "Hand");
    const upper = shin.pos.clone().sub(thigh.pos),
      lower = ankle.pos.clone().sub(shin.pos);
    const a = Math.hypot(upper.y, upper.z),
      b = Math.hypot(lower.y, lower.z);
    const tilt = (v: Vector3) => Math.atan2(v.z, -v.y);
    const down = (from: Vector3, to: Vector3) => Math.atan2(from.x - to.x, from.y - to.y);
    const armRest = down(arm.pos, elbow.pos),
      elbowRest = down(elbow.pos, hand.pos);
    // One bind arm on Aether bends backwards by ~12 degrees. Resolve each
    // segment in its own sagittal plane before applying the shared swing.
    const neutral = (from: Vector3, to: Vector3, roll: number) =>
      rotation(Math.asin((to.z - from.z) / from.distanceTo(to))).multiply(rotation(0, 0, roll));
    const upperRest = neutral(arm.pos, elbow.pos, armRest);
    const lowerRest = neutral(elbow.pos, hand.pos, elbowRest);
    const offset = thigh.pos.clone().sub(hip.pos);
    return (
      cycle: number,
      height: number,
      sway: number,
      pelvis: Quaternion,
      torso: Quaternion,
      pose: ReturnType<typeof stopPose> | ReturnType<typeof jumpPose> | undefined,
    ) => {
      const phase = (cycle + (sign < 0 ? 0.5 : 0)) % 1;
      const settle = pose?.limb(sign);
      const { pitch, y, z } = settle
        ? {
            pitch: settle.pitch,
            y: shoeHeight(oguri, settle.pitch, fit === "wardrobe") + settle.lift,
            z: settle.z,
          }
        : foot(phase);
      const pivot = offset.clone().applyQuaternion(pelvis);
      const dy = height + pivot.y - y,
        dz = z - pivot.z;
      const length = a + b;
      const target = Math.hypot(dy, dz);
      const excess = Math.max(0, target - length * 0.981);
      const reach = target - excess + 0.016 * length * (1 - Math.exp(-excess / (0.016 * length)));
      // Two-bone solve with knees facing forward and a soft bend at extension.
      const aim = Math.atan2(dz, dy);
      const bend = (l: number, other: number) =>
        Math.acos(clamp((reach * reach + l * l - other * other) / (2 * reach * l), -1, 1));
      // Counter the lateral pelvis shift so the supporting foot stays planted.
      const bank = rotation(0, 0, Math.atan2(offset.x - pivot.x - sway, dy));
      const upperPose = rotation(tilt(upper) - aim - bend(a, b)).premultiply(bank);
      const lowerPose = rotation(tilt(lower) - aim + bend(b, a)).premultiply(bank);
      thigh.key(upperPose, pelvis);
      shin.key(lowerPose, upperPose);
      ankle.key(rotation(pitch), lowerPose);

      // Contralateral swing. Elbows trail the shoulders, wrists follow the forearms.
      const beat = phase * Math.PI * 2;
      // The upper arm reverses first. The elbow opens past the hip, then
      // folds towards the ribs, with the wrist following a few frames later.
      const swing = Math.cos(beat - 0.09);
      const curl = (1 - Math.cos(beat - 0.38)) * 0.5;
      const shoulder = degToRad(
        settle?.shoulder ??
          (running ? 12 + 28 * swing + 3 * swing * swing : 6 + (shortStep ? 12 : 19) * swing),
      );
      const flex = degToRad(
        settle?.flex ?? (running ? 35 + 45 * curl : 10 + (shortStep ? 12 : 18) * curl * curl),
      );
      const forward = jumping
        ? MathUtils.smoothstep(-shoulder, 0, 0.22)
        : running
          ? MathUtils.smoothstep(-swing, 0.05, 0.94)
          : 0;
      // Fold the arm inward only once it has cleared the hip.
      const clearance =
        stop && fit === "wide" ? (oguri ? 3 : 8) * Math.sin(Math.PI * Math.sqrt(cycle)) : 0;
      const arc =
        pose && "spread" in pose
          ? pose.spread
          : running || pose
            ? 0
            : (fit === "wardrobe" ? 0.5 : 2.5) * swing * swing;
      const spread = sign * degToRad((armAngle + clearance + arc) * (1 - 0.32 * forward));
      // Clear the raised trim on Aether's right sash while the elbow
      // passes the waist. Keep both hands close during forward recovery.
      const sash =
        sign < 0 && running && !oguri && fit === "costume"
          ? degToRad(10) * (0.5 - 0.5 * Math.cos(beat + 0.44))
          : 0;
      const upperArm = rotation(shoulder, 0, spread - sash).multiply(upperRest);
      const lowerArm = rotation(
        shoulder - flex,
        -sign * (running || jumping ? 0.02 + 0.35 * forward : 0.04),
        sign * degToRad(forearmAngle * (1 - 0.74 * forward)),
      ).multiply(lowerRest);
      // The shoulder leads the arm: forward with the reach, back and a little down behind the
      // hip, and up as the weight comes off the feet.
      const reachOut = clamp(degToRad(6) - shoulder, -0.6, 0.9);
      const shrug = pose
        ? "shrug" in pose
          ? pose.shrug
          : 0
        : (running ? 7 : 3) * Math.cos(2 * beat - (running ? 4.6 : 3.8));
      const girdle = rotation(
        0,
        -sign * 0.6 * reachOut,
        sign * (degToRad(shrug) + 0.2 * reachOut),
      ).premultiply(torso);
      collar.key(girdle, torso);
      arm.key(upperArm, girdle);
      elbow.key(lowerArm, upperArm);
      // Let relaxed hands lag the forearm slightly as the swing reverses.
      const lag = pose ? 0 : degToRad((running ? 6 : 5) * Math.sin(beat - 0.48));
      hand.key(rotation(lag).multiply(lowerArm), lowerArm);
    };
  });
  const identity = new Quaternion();
  for (let i = 0; i <= frames; i++) {
    const phase = stop || jumping ? i / frames : (i % frames) / frames;
    const pose = jumping
      ? jumpPose(variant, falling, phase)
      : stop
        ? stopPose(stop, phase, oguri ? 1.052 : 1.045)
        : undefined;
    const beat = phase * Math.PI * 2;
    const weight = pose ? pose.sway / 0.034 : Math.sin(beat + (running ? 0.67 : 0.04));
    const twist = pose?.twist ?? Math.cos(beat + 0.08);
    const counter = pose?.twist ?? Math.cos(beat - 0.19);
    const bounce = Math.cos(2 * beat - (running ? 4.35 : 3.56));
    const height =
      pose?.height ??
      (running
        ? 0.954 + 0.041 * bounce
        : shortStep
          ? 1.001 + 0.019 * bounce
          : 0.96 + 0.024 * bounce);
    const sway = pose?.sway ?? (running ? 0.015 : 0.025) * weight;
    const shift = new Vector3(sway, height - hip.pos.y, pose?.shift ?? 0)
      .applyQuaternion(parentInv)
      .divide(units)
      .add(hip.node.position);
    translation.push(shift.x, shift.y, shift.z);
    const pelvis = rotation(
      0,
      degToRad(pose ? -6 : running ? -7.5 : -5) * twist,
      degToRad(1.35) * weight,
    );
    const lean = degToRad(
      (pose?.lean ?? (running ? 12.4 - 1.2 * bounce : 3.6 - 0.53 * bounce)) + (oguri ? 5 : 1),
    );
    const turn = degToRad(running || jumping ? 13 : 8) * counter;
    const bank = degToRad(running ? 1.3 : 1) * weight;
    const lower = rotation(lean * 0.94, turn * 0.25, bank * 0.25);
    const middle = rotation(lean, turn * 0.65, bank * 0.65);
    const torso = rotation(lean, turn, bank);
    const collar = rotation(lean * 0.5, turn * 0.55, bank * 0.5);
    hip.key(pelvis, identity);
    waist.key(lower, pelvis);
    back.key(middle, lower);
    chest.key(torso, middle);
    neck.key(collar, torso);
    head.key(rotation(lean * 0.15, turn * 0.12, bank * 0.15), collar);
    for (const animate of limbs) animate(phase, height, sway, pelvis, torso, pose);
  }
  const tracks = source.tracks.map((track) => {
    if (track.name === hip.node.name + ".position")
      return new VectorKeyframeTrack(track.name, times, translation);
    const values = rotations.get(track.name);
    if (values) return new QuaternionKeyframeTrack(track.name, times, values);
    if (
      running &&
      /(?:Index|Middle|Ring|Pinky|Thumb)/.test(track.name) &&
      track.name.endsWith(".quaternion")
    ) {
      const bind = scene.getObjectByName(track.name.split(".")[0]!)!.quaternion;
      const relaxed = new Quaternion().fromArray(track.values).slerp(bind, 0.55);
      return new QuaternionKeyframeTrack(
        track.name,
        [0, duration],
        [...relaxed.toArray(), ...relaxed.toArray()],
      );
    }
    return stop || falling ? track.clone().scale(duration / source.duration) : track;
  });
  const result = new AnimationClip(stop ?? source.name, duration, tracks);
  store.set(key, result);
  cache.set(source, store);
  return result;
}
