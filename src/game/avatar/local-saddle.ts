import { Euler, Quaternion, type Object3D } from "three";
import type { LocalAvatar } from "@/state/local-avatar";
import { decodePet, type PetLook, type PetKind } from "../pets/model";

// Bottom of the seated pelvis in the scaled game model (height and recentering Z in metres).
// The feet-origin clip stays intact for boarding vehicles.
const fit = {
  aether: {
    joints: [
      ["mixamorigLeftUpLeg_056", "mixamorigLeftLeg_057", "mixamorigLeftFoot_058"],
      ["mixamorigRightUpLeg_060", "mixamorigRightLeg_061", "mixamorigRightFoot_062"],
    ],
    seat: [0.398, -0.035],
  },
  oguri: {
    joints: [
      ["Thigh_L_027", "Knee_L_028", "Ankle_L_029"],
      ["Thigh_R_043", "Knee_R_044", "Ankle_R_045"],
    ],
    seat: [0.434, 0.016],
  },
  valeriy: {
    joints: [
      ["Bip001_L_Thigh_07", "Bip001_L_Calf_08", "Bip001_L_Foot_09"],
      ["Bip001_R_Thigh_013", "Bip001_R_Calf_014", "Bip001_R_Foot_015"],
    ],
    seat: [0.444, -0.034],
  },
} as const;

// Widths vary across mounts. Seat origin already follows the head or saddle
// in PetMount. Dimensions below are measured on the live mounted surfaces.
// Thigh spread, pitch, boot spread in radians, then the distance down to the pad in metres.
function profile(kind: PetKind | undefined) {
  switch (kind) {
    case "naga":
      return [1.14, 1.25, 0.18, 0.004] as const;
    case "naga_merah":
      return [0.99, 1.02, 0.14, 0.048] as const;
    case "naga_mecha":
    case "feniks":
      return [1.03, 1.12, 0.17, 0.002] as const;
    case "celestial":
      return [0.91, 0.92, 0.085, 0.002] as const;
    case "kirana":
      return [0.86, 0.91, 0.035, 0.014] as const;
    case "raptor":
      return [0.72, 0.86, 0.015, 0.007] as const;
    default:
      return [0.76, 0.86, 0.01, 0] as const;
  }
}

// RideMount keeps the original pelvis basis on all three trial rigs. Compute
// the pose in that basis before the mixer runs. A sleeping/paused mixer does
// not rewrite constant tracks, so restore them before every update.
export function createLocalSaddle(scene: Object3D, id: LocalAvatar) {
  const {
    joints,
    seat: [height, z],
  } = fit[id];
  const legs = joints.map((names, side) => {
    const sign = side === 0 ? 1 : -1;
    const chain = names.map((name) => {
      const bone = scene.getObjectByName(name);
      if (!bone) throw new Error("Missing saddle joint " + name);
      return {
        bone,
        rest: bone.getWorldQuaternion(new Quaternion()),
        pose: new Quaternion(),
        saved: new Quaternion(),
      };
    });
    const hip = chain[0]!.bone.parent!.getWorldQuaternion(new Quaternion());
    return { sign, chain, hip };
  });
  // Spread the two front and side skirt panels over the thighs as they
  // open. Keep the rear panels and the original leg/skirt meshes intact.
  const panels: {
    bone: Object3D;
    saved: Quaternion;
    pose: Quaternion;
    base: Quaternion;
    pre: Quaternion;
    sign: number;
    front: boolean;
  }[] = [];
  if (id === "oguri")
    scene.traverse((bone) => {
      const panel = /^Sp_Hi_MSkirt0_(FLL|FRR|L|R)_00_/.exec(bone.name)?.[1];
      if (panel)
        panels.push({
          bone,
          sign: panel.endsWith("L") ? 1 : -1,
          front: panel.length > 1,
          saved: new Quaternion(),
          pose: new Quaternion(),
          pre: bone.parent!.getWorldQuaternion(new Quaternion()).invert(),
          base: bone.getWorldQuaternion(new Quaternion()),
        });
    });
  let saved = false,
    previous: PetLook | null | undefined,
    drop = 0;
  const q = new Quaternion(),
    angles = new Euler();
  function configure(look: PetLook | null) {
    const [spread, pitch, boot, adjust] = profile(look === null ? undefined : decodePet(look).kind);
    drop = height + adjust;
    for (const { pose, sign, front, pre, base } of panels) {
      angles.set(front ? -0.78 : -0.27, 0, sign * (spread - 0.12));
      pose.copy(pre).multiply(q.setFromEuler(angles)).multiply(base).normalize();
    }
    for (const { sign, chain, hip } of legs) {
      let parent = hip;
      for (const [index, joint] of chain.entries()) {
        if (index === 0) angles.set(-pitch, 0, sign * spread);
        else if (index === 1) angles.set(0.13, 0, sign * boot);
        else angles.set(0.18, sign * 0.12, 0);
        q.setFromEuler(angles).multiply(joint.rest);
        joint.pose.copy(parent).invert().multiply(q).normalize();
        parent = q.clone();
      }
    }
  }
  return {
    apply(placement: Object3D, look: PetLook | null) {
      if (previous !== look) {
        configure(look);
        previous = look;
      }
      placement.position.set(0, -drop, z);
      for (const { chain } of legs)
        for (const { bone, saved: original, pose } of chain) {
          if (!saved) original.copy(bone.quaternion);
          bone.quaternion.copy(pose);
        }
      for (const p of panels) {
        if (!saved) p.saved.copy(p.bone.quaternion);
        p.bone.quaternion.copy(p.pose);
      }
      saved = true;
    },
    restore() {
      if (!saved) return;
      for (const { chain } of legs)
        for (const { bone, saved } of chain) bone.quaternion.copy(saved);
      for (const p of panels) p.bone.quaternion.copy(p.saved);
      saved = false;
    },
  };
}
