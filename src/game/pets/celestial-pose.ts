import { MathUtils, Quaternion, Vector3, type AnimationClip, type Object3D } from "three";
import type { CelestialFrame } from "./celestial-config";

import { envelope as hold } from "./celestial-idle";

const { smoothstep: ease, clamp, lerp } = MathUtils;

// Work in the rig's bind axes (+z towards the nose). Each side has its own
// joint frames. Cache the actual flight and eyelid poses from the shipped GLB.
export function celestialPose(model: Object3D, clips: AnimationClip[]) {
  const idle = clips.find((c) => c.name === "Idle")!;
  const hover = clips.find((c) => c.name === "Hover")!;
  const turn = new Quaternion();
  function axes(name: string) {
    const bone = model.getObjectByName(name)!;
    const basis = bone.parent!.getWorldQuaternion(new Quaternion()).invert();
    return {
      bone,
      bind: bone.quaternion.clone(),
      x: new Vector3(1, 0, 0).applyQuaternion(basis),
      y: new Vector3(0, 1, 0).applyQuaternion(basis),
      z: new Vector3(0, 0, 1).applyQuaternion(basis),
      position: bone.position.clone(),
      rotation: bone.quaternion.clone(),
      scale: bone.scale.clone(),
    };
  }
  type Joint = ReturnType<typeof axes>;
  const controls: Joint[] = [];
  function joint(name: string) {
    const j = axes(name);
    controls.push(j);
    return j;
  }
  function angle(j: Joint, axis: Vector3, value: number) {
    j.bone.quaternion.premultiply(turn.setFromAxisAngle(axis, value));
  }
  function flyingJoint(name: string) {
    const j = joint(name);
    const track = hover.tracks.find((t) => t.name === name + ".quaternion")!;
    // At the top of the upstroke, primaries outspread and talons relaxed.
    const index = Math.round((track.times.length - 1) * 0.3);
    const open = new Quaternion().fromArray(track.values, 4 * index);
    return { j, open };
  }
  function eyelid(name: string) {
    const j = joint(name);
    const locations = idle.tracks.find((t) => t.name === name + ".position")!;
    const scales = idle.tracks.find((t) => t.name === name + ".scale")!;
    let low = 0;
    for (let i = 1; i < scales.times.length; i++)
      if (scales.values[3 * i + 2]! < scales.values[3 * low + 2]!) low = i;
    const open = new Vector3().fromArray(locations.values);
    const closed = new Vector3().fromArray(locations.values, 3 * low);
    const squeeze = scales.values[3 * low + 2]!;
    return { j, open, closed, squeeze, iris: name.startsWith("Eye") };
  }
  const eyes = ["EyeL", "EyeR", "LidL", "LidR"].map(eyelid);
  const neck = joint("Neck"),
    throat = joint("Throat"),
    head = joint("Head"),
    halo = joint("Halo"),
    chest = joint("Chest"),
    jaw = joint("Jaw");
  const face = [neck, throat, head];
  const sides = ["L", "R"].map((s, i) => ({
    sign: i ? -1 : 1,

    wings: ["Wing", "WingArm", "WingTip", "WingCharm"].map((name) => flyingJoint(name + s)),
    fan: ["Fan", "FanTip", "FanCharm"].map((name) => flyingJoint(name + s)),
    legs: ["ForeArm", "ForeShin", "ForePaw", "HindArm", "HindShin", "HindHock", "HindPaw"].map(
      (name) => flyingJoint(name + s),
    ),
  }));
  let active = 0;
  function reset() {
    if (!active) return;
    // The mixer may skip writing a constant track or a paused frame.
    for (let i = 0; i < active; i++) {
      const j = controls[i]!;
      j.bone.quaternion.copy(j.rotation);
      j.bone.position.copy(j.position);
      j.bone.scale.copy(j.scale);
    }
    active = 0;
  }
  function apply(frame: CelestialFrame, idleWeight: number, restWeight: number, lift: number) {
    if (!idleWeight && !restWeight) return;
    const posing = Boolean((frame.action && frame.weight) || restWeight);
    active = posing ? controls.length : eyes.length;
    for (let i = 0; i < active; i++) {
      const j = controls[i]!;
      j.rotation.copy(j.bone.quaternion);
      j.position.copy(j.bone.position);
      j.scale.copy(j.bone.scale);
    }
    const { action, elapsed: t, duration, phase } = frame;
    const u = duration ? clamp(t / duration, 0, 1) : 0;
    const weight = frame.weight * idleWeight;
    const owner = clamp(frame.yaw, -0.57, 0.57);
    let focus = 0,
      yaw = 0,
      gaze = 0,
      bow = 0,
      nod = 0,
      tilt = 0,
      close = 0,
      inhale = 0,
      shrug = 0,
      fold = 0,
      peak = 0,
      jawOpen = 0;
    switch (action) {
      case "look": {
        const sign = Math.cos(phase) < 0 ? -1 : 1;
        focus = hold(u, 0.08, 0.44, 0.64, 1);
        yaw = sign * 0.33 * focus;
        gaze = sign * 0.004 * (hold(u, 0, 0.16, 0.59, 0.78) - focus);
        tilt = -0.065 * sign * focus;
        nod = -0.055 * focus;
        break;
      }
      case "affection":
      case "pet": {
        const rub = frame.turnOnly ? 0 : hold(u, 0.17, 0.45, 0.68, 0.95);
        focus = hold(u, 0, 0.28, 0.71, 1);
        yaw = owner * focus;
        bow = 0.36 * rub;
        tilt = (owner < 0 ? -1 : 1) * rub * (0.19 + 0.055 * Math.sin(12 * u));
        nod = -0.16 * rub;
        close = action === "pet" ? hold(u, 0.14, 0.32, 0.72, 0.93) : 0.48 * rub;
        break;
      }
      case "feed":
        focus = hold(u, 0, 0.24, 0.68, 1);
        yaw = owner * focus;
        bow = 0.2 * focus;
        nod = 0.23 * hold(u, 0.1, 0.33, 0.4, 0.54) + 0.12 * hold(u, 0.55, 0.64, 0.69, 0.83);
        jawOpen = 0.105 * hold(u, 0.06, 0.23, 0.33, 0.47);
        break;
      case "blessing":
        focus = hold(t, 0, 0.95, 4.22, 5);
        yaw = owner * focus;
        close = hold(t, 1.02, 1.36, 4, 4.42);
        bow = 0.98 * hold(t, 0.92, 2, 3.86, 4.92);
        nod = -0.23 * hold(t, 1.28, 2.1, 3.82, 4.72);
        tilt = -0.055 * focus;
        break;
      case "awakening":
        focus = hold(t, 0, 1, 7.05, 8);
        bow = 0.44 * hold(t, 0, 0.95, 2.2, 5.35);
        close = hold(t, 0.3, 0.82, 6, 6.32);
        fold = 0.13 * hold(t, 0, 1, 2, 2.9);
        inhale = 0.045 * hold(t, 1, 2.12, 6.65, 7.71) - 0.016 * hold(t, 7.64, 7.84, 7.87, 8);
        shrug = 0.044 * hold(t, 2, 3, 6.75, 7.72);
        nod = -0.18 * hold(t, 4.85, 5.72, 6.85, 7.73) + 0.1 * hold(t, 7.44, 7.76, 7.79, 8);
        peak = 0.13 * hold(t, 5.94, 6.67, 6.98, 7.7);
        break;
      case "stretch":
        shrug = 0.055 * hold(u, 0, 0.22, 0.57, 0.91);
        nod = -0.12 * hold(u, 0, 0.38, 0.6, 0.96);
        break;
      case "levitate":
      case "stars":
      case "level":
        focus = hold(u, 0, 0.34, 0.65, 1);
        nod = -0.15 * focus;
        inhale = 0.018 * focus;
        if (action === "stars") nod += 0.21 * hold(u, 0, 0.13, 0.21, 0.46);
        break;
      case "summon":
        nod = 0.14 * hold(u, 0.56, 0.78, 0.8, 1);
        break;
    }
    const motion = frame.reduced ? weight * 0.48 : weight;
    const range = frame.compact ? motion * 0.26 : motion;
    // Replace the two slow baked Idle blinks, preserving other clips' eyes.
    const blink = Math.max(frame.blink, close * frame.weight);
    for (const { j, open, closed, squeeze, iris } of eyes) {
      j.bone.position.lerp(open, idleWeight).lerp(closed, blink * idleWeight);
      j.bone.scale.z = lerp(j.scale.z, lerp(1, squeeze, blink), idleWeight);
      if (gaze && iris) j.bone.position.addScaledVector(j.x, gaze * motion);
    }
    if (!posing) return;
    for (const j of face) j.bone.quaternion.slerp(j.bind, focus * motion);
    angle(neck, neck.x, bow * 0.6 * motion);
    angle(throat, throat.x, bow * 0.4 * motion);
    angle(head, head.x, nod * motion);
    angle(neck, neck.y, yaw * 0.36 * motion);
    angle(throat, throat.y, yaw * 0.3 * motion);
    angle(head, head.y, yaw * 0.34 * motion);
    angle(head, head.z, tilt * motion);
    angle(jaw, jaw.x, jawOpen * motion);
    chest.bone.position.addScaledVector(chest.y, inhale * motion);
    // Give the swept horns clearance when the muzzle lifts.
    halo.bone.position.addScaledVector(halo.z, Math.min(nod, 0) * 0.48 * motion);
    const relax = ease(lift, 0, 0.21) * 0.82 * motion;
    for (const { sign, wings, legs, fan } of sides) {
      // Compensate the chest lift at the shoulder so the planted claws don't move.
      const arm = legs[0]!.j;
      arm.bone.position.addScaledVector(arm.y, -inhale * motion);
      for (const { j, open } of legs) j.bone.quaternion.slerp(open, relax);
      const root = wings[0]!.j;
      root.bone.position.addScaledVector(root.y, shrug * range);
      for (let i = 0; i < wings.length; i++) {
        const { j, open } = wings[i]!;
        const lag = i * 0.036;
        const v = u - lag;
        let spread = 0;
        if (action === "awakening") spread = hold(t - i * 0.115, 2.12, 4.58, 6.95, 7.65);
        if (action === "stretch") spread = 0.78 * hold(v, 0.095, 0.4, 0.55, 0.89);
        if (action === "levitate") spread = 0.52 * hold(v, 0, 0.31, 0.57, 0.89);
        if (action === "feed") spread = 0.23 * hold(v, 0.35, 0.51, 0.54, 0.73);
        if (action === "summon") spread = 0.48 * (1 - ease(u, 0.21 + lag, 0.86 + lag));
        if (action === "level") spread = 0.62 * hold(v, 0, 0.31, 0.49, 0.88);
        j.bone.quaternion.slerp(open, spread * range);
        if (!i) for (const f of fan) f.j.bone.quaternion.slerp(f.open, spread * range * 0.76);
      }
      angle(root, root.y, sign * (fold * range + 0.13 * restWeight));
      angle(root, root.z, sign * peak * range);
    }
  }
  return { reset, apply };
}
