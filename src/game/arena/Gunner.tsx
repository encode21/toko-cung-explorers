/** @jsxImportSource @/game/jsx */
import { useFrame } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef, type MutableRefObject } from "react";
import { Euler, Group, MathUtils, Object3D, Quaternion, Vector3 } from "three";
import { type AvatarConfig } from "@/identity/avatar";
import { DEFAULT_EXPLORER } from "@/identity/explorer";
import { BaseAvatarV2 } from "../avatar/BaseAvatarV2";
import { trialScale } from "../avatar/trial-proportions";
import { readParachuteGrip } from "../avatar/hand-grip";
import { useSceneryModel } from "../engine/model-memory";
import { toss } from "../../../relay/arena-world.mjs";
import { braceArm, swordHand as triggerHand, shieldHand as supportHand } from "./two-hands";
import { Gun, Shell } from "./Weapons";
import { handSwing, overhand, reloadPose } from "./gun-motion";
import type { ArenaModel } from "./use-arena-avatar";
import { type Fighter } from "./store";

// Same order as the relay's outfit list and the sockets exported by cawang.py.
const fabrics = [
  ["#202434", "#ffb434", "#313c51"],
  ["#20293a", "#53dafa", "#101928"],
  ["#703aec", "#33faff", "#342260"],
  ["#606f41", "#c2bb81", "#304537"],
  ["#bd252a", "#ffbd43", "#451424"],
] as const;
export const fieldColors = (outfit = 0) => fabrics[outfit] ?? fabrics[0];
export const useGear = (outfit: number) =>
  useSceneryModel("/assets/arena/outfit-" + outfit + ".glb?v=2");

function fieldAvatar(avatar: AvatarConfig, outfit: number) {
  const config = avatar.explorer ?? DEFAULT_EXPLORER;
  const [jacket, trim, pants] = fieldColors(outfit);
  const base = { ...avatar };
  delete base.uniform;
  return {
    ...base,
    explorer: {
      ...config,
      top: "explorer-jacket",
      bottom: "cargo",
      footwear: "boots",
      headwear: "none",
      hairDecoration: "none",
      audio: "none",
      neck: "none",
      back: "none",
      bag: "none",
      eyewear: "none",
      aura: "none",
      colors: { ...config.colors, jacket, trim, pants, hem: trim, shoes: "#202334", laces: trim },
    },
  };
}

const zero = new Vector3(),
  palm = new Vector3(),
  target = new Vector3(),
  handle = new Vector3(),
  supportOffset = new Vector3(),
  shoulder = new Vector3();
type Stance = {
  crouch: number;
  aim: number;
  pitch: number;
  load: number;
  ready: number;
  kick: number;
  gripAt: Vector3;
  supportAt: Vector3;
  angle: Quaternion;
  follow: number;
  swing: number;
};
// Thigh and shin angles in radians, measured at the leading heel and trailing toe.
const stances = {
  oguri: {
    crouch: { Left: [-1.77, 1.77], Right: [-0.16, 1.866] },
    slide: { Left: [-1.285, 0.435], Right: [-1.775, 2.03] },
  },
  aether: {
    crouch: { Left: [-1.68, 1.68], Right: [-0.16, 1.96] },
    slide: { Left: [-1.31, 0.43], Right: [-1.71, 1.97] },
  },
  explorer: {
    crouch: { Left: [-1.5, 1.55], Right: [-0.1, 1.75] },
    slide: { Left: [-1.76, 0.75], Right: [-1.98, 2.32] },
  },
} as const;

// Model-space metres in relay kit order. The SMG stays on the magazine well.
// Rifle hands slide towards the receiver as the stock comes up to the shoulder.
const carries = [
  { across: 1, lower: 0.15, roll: -0.1, y: -0.02, rest: 0.37, aimed: 0.17, aether: 0.245 },
  { across: 0.92, lower: 0.24, roll: -0.2, y: -0.063, rest: 0.125, aimed: 0.125, aether: 0.125 },
  null,
  { across: 1.07, lower: 0.045, roll: -0.025, y: -0.02, rest: 0.42, aimed: 0.2, aether: 0.28 },
] as const;

// Both imported rigs close their fingers along local X, thumb towards Z. Orient that fist
// in handle space before reading the palm, independent of the running clip.
const gunFist = new Quaternion(0, Math.SQRT1_2, Math.SQRT1_2, 0),
  knifeFist = new Quaternion().setFromEuler(new Euler(-1.3, 0.144, -0.553)),
  weaponRotation = new Quaternion();
function fitFist(arm: Object3D, held: Group, pose: Quaternion) {
  const wrist = arm.getObjectByName(triggerHand + "Wrist");
  if (!wrist?.parent) return;
  wrist.parent
    .getWorldQuaternion(wrist.quaternion)
    .invert()
    .multiply(held.getWorldQuaternion(weaponRotation))
    .multiply(pose);
}

function gunPose(
  scene: Object3D,
  body: Group,
  held: Group,
  kit: number,
  p: Fighter | undefined,
  { crouch, aim, pitch, load, ready, kick, gripAt, supportAt, angle, follow, swing }: Stance,
  ageScale: number,
) {
  const oguri = scene.name === "OguriCombat";
  const native = oguri || scene.name === "AetherCombat";
  const slide = MathUtils.smoothstep(crouch, 0, 1);
  if (slide > 0) {
    const legs =
      stances[oguri ? "oguri" : native ? "aether" : "explorer"][p?.slide ? "slide" : "crouch"];
    for (const side of ["Left", "Right"] as const) {
      const hip = scene.getObjectByName(side + "Leg"),
        knee = scene.getObjectByName(side + "Knee");
      if (!hip || !knee) continue;
      const [thigh, shin] = legs[side];
      hip.rotation.x = MathUtils.lerp(hip.rotation.x, thigh, slide);
      knee.rotation.x = MathUtils.lerp(knee.rotation.x, shin, slide);
    }
  }
  const right = scene.getObjectByName(triggerHand + "Arm"),
    left = scene.getObjectByName(supportHand + "Arm");
  if (!right || !left) return;
  // Ease the targets before solving the arms so the fingers travel with the weapon.
  if (p?.hold) {
    held.scale.setScalar(ageScale);
    const knife = p?.hold === 3;
    const lob = overhand(swing, p.charge / toss.full);
    const wind = MathUtils.smoothstep(swing, 0, 0.25),
      cast = MathUtils.smoothstep(swing, 0.25, 0.48),
      recover = 1 - MathUtils.smoothstep(swing, 0.56, 1);
    body.worldToLocal(right.getWorldPosition(target));
    if (knife) {
      target.x += (-0.18 * wind + 0.42 * cast) * recover - 0.035;
      target.y += -0.17 + (0.17 * wind - 0.09 * cast) * recover;
      target.z += 0.26 + 0.1 * cast * recover;
      // The blade crosses the chest from the right fist toward the free hand.
      held.rotation.set(
        0.34 + 0.56 * cast * recover,
        0,
        -1.08 + (1.16 * wind - 1.85 * cast) * recover,
      );
    } else {
      target.x += -0.075 - 0.06 * lob.wind + 0.11 * lob.reach + 0.18 * lob.down;
      target.y += -0.07 + 0.26 * lob.wind + 0.19 * lob.crest + 0.25 * lob.reach - 0.16 * lob.down;
      target.z += 0.24 - 0.4 * lob.wind + 0.08 * lob.crest + 0.08 * lob.reach - 0.1 * lob.down;
      held.rotation.set(0, 0, 0);
    }
    held.quaternion.copy(angle.slerp(held.quaternion, follow));
    braceArm(scene, triggerHand, body, gripAt.lerp(target, follow));
    if (knife && native) fitFist(right, held, knifeFist);
    if (readParachuteGrip(scene, triggerHand, body, palm)) {
      held.position.copy(palm);
      if (knife && native)
        held.position.sub(
          zero.set(-0.008, 0.016, -0.017).multiplyScalar(ageScale).applyQuaternion(held.quaternion),
        );
    }
    body.worldToLocal(left.getWorldPosition(target));
    if (knife) {
      target.x += 0.05 * wind * recover;
      target.y -= 0.108 + 0.06 * wind * recover;
      target.z += 0.265 - 0.11 * wind * recover;
    } else {
      target.y += MathUtils.lerp(-0.12, 0.08, lob.wind);
      target.z += 0.22 + 0.11 * lob.wind - 0.16 * lob.reach;
    }
    braceArm(scene, supportHand, body, supportAt.lerp(target, follow));
    return;
  }
  const jog = Math.min(1, (p?.speed ?? 0) / 8) * (1 - aim) * (1 - slide);
  const pistol = kit === 4;
  const carry = carries[kit];
  const { grip, drop } = reloadPose(kit, p?.reload ?? 0);
  const tilt =
    pitch - ((carry?.lower ?? 0.12) + 0.18 * jog) * (1 - ready) + 0.24 * load + 0.085 * kick;
  const across = p ? ((carry?.across ?? 0.6) + 0.45 * jog) * (1 - ready) : 1.12;
  const roll = MathUtils.lerp(carry?.roll ?? -0.08, -0.08, ready);
  held.rotation.set(tilt, Math.PI + across, roll - 0.55 * load, "YXZ");
  held.quaternion.copy(angle.slerp(held.quaternion, follow));
  const weight = pistol ? 0.25 : 0.21 - 0.052 * ready;
  body.worldToLocal(right.getWorldPosition(target));
  body.worldToLocal(left.getWorldPosition(shoulder));
  // Explorer arm length follows the visual age and is about one shoulder span.
  // Size the carried model and its two grip offsets together, never the actor.
  // Leave room for each wrist to turn as the gun comes up.
  const reach = native
    ? (carry ? 0.375 : 0.45) * ageScale
    : carry
      ? shoulder.distanceTo(target) * 0.94
      : 0.32;
  const scale = carry && !native ? reach / 0.45 : ageScale;
  held.scale.setScalar(scale);
  target.x = (pistol ? -0.022 : -0.115 + 0.07 * ready) * ageScale;
  target.y += (-0.16 + 0.05 * aim + 0.01 * load - 0.067 * Math.sin(pitch)) * ageScale;
  target.z += (weight + (native ? 0.083 : 0) - 0.04 * kick) * ageScale;
  if (carry) {
    if (!native) target.z += 0.03 + 0.17 * ready;
    const front = MathUtils.lerp(carry.rest, native ? carry.aether : carry.aimed, ready);
    if (native && kit === 1) supportOffset.set(-0.046, -0.086, -0.18);
    else supportOffset.set(-0.032, carry.y, -front);
  } else if (pistol) {
    supportOffset.set(-0.053, -0.072, -0.03);
  } else {
    const front = MathUtils.lerp(-0.124, -0.265, MathUtils.smoothstep(across, 0.16, 1.1));
    supportOffset.set(-0.02, -0.014 - 0.045 * ready, front);
  }
  // Oguri and Explorer use a centred grip. Aether's palm needs a lateral offset.
  if (carry && native) handle.set(oguri ? 0 : 0.042, -0.073, 0.02);
  else handle.set(0, -0.068, 0.016);
  supportOffset
    .lerp(
      zero.set(
        -0.025,
        (pistol ? -0.18 : -0.119) - drop * 0.24,
        (pistol ? 0.035 : -0.125) + drop * 0.045,
      ),
      grip,
    )
    .sub(handle)
    .multiplyScalar(scale)
    .applyQuaternion(held.quaternion);
  // Clamp after smoothing the trigger position so turning towards the sight
  // or switching from the knife cannot leave the fore-end out of reach.
  const handleAt = carry ? gripAt.lerp(target, follow) : target;
  // The forearm cannot fold all the way back onto the shoulder.
  handleAt
    .add(supportOffset)
    .sub(shoulder)
    .clampLength(carry && native ? 0.16 * ageScale : 0, reach)
    .add(shoulder)
    .sub(supportOffset);
  braceArm(scene, triggerHand, body, carry ? handleAt : gripAt.lerp(target, follow));
  if (carry && native) fitFist(right, held, gunFist);
  if (!readParachuteGrip(scene, triggerHand, body, palm)) return;
  held.position.copy(palm).sub(handle.multiplyScalar(scale).applyQuaternion(held.quaternion));
  target.copy(palm).add(supportOffset);
  // The stock and the trigger palm are already smoothed. A second lag here
  // would pull the fingers off the handguard as the gun turns to aim.
  braceArm(scene, supportHand, body, supportAt.lerp(target, carry ? 1 : follow));
  // The palm socket lies on local Y. Turn it up under the rifle, then
  // upright for the magazine, keeping the contact point fixed.
  if (native && (kit === 0 || kit === 3)) {
    left.getObjectByName(supportHand + "Wrist")?.rotateY(1.3 * (1 - grip));
  }
}

type Props = {
  avatar: AvatarConfig;
  avatarModel?: ArenaModel;
  kit: number;
  outfit: number;
  player?: Fighter;
  speed?: MutableRefObject<number> | undefined;
};
function Uniform({
  avatar,
  outfit,
  speed,
  pose,
}: Pick<Props, "avatar" | "outfit" | "speed"> & { pose: (scene: Object3D) => void }) {
  const uniform = useMemo(() => fieldAvatar(avatar, outfit), [avatar, outfit]);
  const { scene: gear } = useGear(outfit);
  const pieces = useMemo(
    () => gear.children.filter((o) => o.name !== "FieldCuff").map((o) => o.clone()),
    [gear],
  );
  useEffect(
    () => () => {
      for (const part of pieces) part.removeFromParent();
    },
    [pieces],
  );
  function dress(scene: Object3D) {
    if (!pieces[0]?.parent) {
      for (const part of pieces) {
        const bone = scene.getObjectByName(part.name);
        if (bone) bone.add(part);
        const skin = part.name.endsWith("Wrist") && bone?.getObjectByName(part.name + "_skin");
        if (skin) skin.visible = false;
      }
    }
    pose(scene);
  }
  return <BaseAvatarV2 playerAvatar avatar={uniform} speed={speed ?? 0} sportPose={dress} />;
}

export function Gunner({ avatar, avatarModel, kit, outfit, player: p, speed }: Props) {
  const body = useRef<Group>(null),
    held = useRef<Group>(null);
  // The hand and sole targets follow the visual rig. The fighter root and hitbox stay fixed.
  const stature = avatarModel ? trialScale(avatarModel, avatar.explorer) : 1;
  const ageScale = avatarModel ? stature / trialScale(avatarModel) : 1;
  const crouchDrop = avatarModel === "oguri" ? 0.434 : avatarModel ? 0.475 : 0.43;
  const state = useRef({
    aim: 0,
    pitch: 0,
    crouch: 0,
    load: 0,
    ready: 0,
    kick: 0,
    gripAt: new Vector3(),
    supportAt: new Vector3(),
    angle: new Quaternion(),
    follow: 1,
    swing: 0,
    left: 0,
  });
  useFrame((_, dt) => {
    const r = state.current;
    r.aim = MathUtils.damp(r.aim, Number(p?.ads ?? false), 17, dt);
    const firing = (p?.swing ?? 0) > 0;
    r.ready = MathUtils.damp(r.ready, Number(firing || !!p?.ads), firing ? 48 : 14, dt);
    r.kick = MathUtils.damp(r.kick, Math.min(1, (p?.swing ?? 0) / 0.12), 36, dt);
    r.pitch = MathUtils.damp(r.pitch, p?.pitch ?? 0.05, 21, dt);
    r.crouch = MathUtils.damp(r.crouch, p?.crouch ?? 0, 28, dt);
    r.follow = r.gripAt.lengthSq() ? 1 - Math.exp(-dt * (p?.throw ? 39 : 23)) : 1;
    if ((p?.throw ?? 0) > r.left) r.swing = 0;
    r.left = p?.throw ?? 0;
    r.swing = handSwing(r.swing * toss.swing, p?.draw ? 0 : r.left, dt) / toss.swing;
    r.load = MathUtils.damp(r.load, reloadPose(kit, p?.reload ?? 0).raise, 24, dt);
    body.current!.position.y = -crouchDrop * stature * r.crouch;
    body.current!.position.z = avatarModel ? -0.13 * ageScale * r.crouch : 0;
  });
  function pose(scene: Object3D) {
    if (!body.current || !held.current) return;
    gunPose(scene, body.current, held.current, kit, p, state.current, ageScale);
  }
  return (
    <group ref={body}>
      {avatarModel ? (
        <BaseAvatarV2
          playerAvatar
          arena={state}
          localTrial={avatarModel}
          avatar={avatar}
          speed={speed ?? 0}
          sportPose={pose}
        />
      ) : (
        <Uniform avatar={avatar} outfit={outfit} speed={speed} pose={pose} />
      )}
      <group ref={held}>
        {p?.hold ? (
          p.hold < 3 && p.throw > 0 && p.throw <= toss.release ? null : (
            <Shell hold={p.hold} />
          )
        ) : (
          <Gun kit={kit} player={p} />
        )}
      </group>
    </group>
  );
}
