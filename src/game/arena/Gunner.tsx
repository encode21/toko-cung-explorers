/** @jsxImportSource @/game/jsx */
import { useFrame } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef, type MutableRefObject } from "react";
import { Group, MathUtils, Object3D, Vector3 } from "three";
import { type AvatarConfig } from "@/identity/avatar";
import { DEFAULT_EXPLORER } from "@/identity/explorer";
import { BaseAvatarV2 } from "../avatar/BaseAvatarV2";
import { readParachuteGrip } from "../avatar/hand-grip";
import { useSceneryModel } from "../engine/model-memory";
import { toss } from "../../../relay/arena-world.mjs";
import { reach } from "./two-hands";
import { Gun, Shell } from "./Weapons";
import { reloadPose } from "./gun-motion";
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
  useSceneryModel("/assets/arena/outfit-" + outfit + ".glb");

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
      eyewear: "none",
      aura: "none",
      colors: { ...config.colors, jacket, trim, pants, hem: trim, shoes: "#202334", laces: trim },
    },
  };
}

const zero = new Vector3(),
  palm = new Vector3(),
  target = new Vector3(),
  supportOffset = new Vector3(),
  shoulder = new Vector3();
type Stance = {
  crouch: number;
  aim: number;
  pitch: number;
  load: number;
  ready: number;
  kick: number;
  /** How far the gun is put away for a grenade, and how far the arm has swung. */
  stow: number;
  swing: number;
};
function gunPose(
  scene: Object3D,
  body: Group,
  held: Group,
  kit: number,
  p: Fighter | undefined,
  { crouch, aim, pitch, load, ready, kick, stow, swing }: Stance,
) {
  const slide = MathUtils.smoothstep(crouch, 0, 1);
  if (slide > 0) {
    for (const side of ["Left", "Right"]) {
      const hip = scene.getObjectByName(side + "Leg"),
        knee = scene.getObjectByName(side + "Knee");
      if (!hip || !knee) continue;
      // Both legs reach forward in a slide. A crouch rests on the right knee.
      const front = side === "Left";
      const [thigh, shin] = p?.slide
        ? front
          ? [-1.76, 0.75]
          : [-1.98, 2.32]
        : front
          ? [-1.5, 1.55]
          : [-0.1, 1.75];
      hip.rotation.x = MathUtils.lerp(hip.rotation.x, thigh!, slide);
      knee.rotation.x = MathUtils.lerp(knee.rotation.x, shin!, slide);
    }
  }
  const right = scene.getObjectByName("RightArm"),
    left = scene.getObjectByName("LeftArm");
  if (!right || !left) return;
  if (stow > 0.5) {
    // Back over the shoulder, then forward past the head.
    const wind = MathUtils.smoothstep(swing, 0, 0.25),
      cast = MathUtils.smoothstep(swing, 0.25, 0.48);
    body.worldToLocal(right.getWorldPosition(target));
    target.x -= 0.03;
    target.y += MathUtils.lerp(MathUtils.lerp(-0.06, 0.27, wind), 0.12, cast);
    target.z += MathUtils.lerp(MathUtils.lerp(0.24, -0.13, wind), 0.3, cast);
    reach(scene, "Right", body, target);
    if (readParachuteGrip(scene, "Right", body, palm)) held.position.copy(palm);
    held.rotation.set(0, 0, 0);
    body.worldToLocal(left.getWorldPosition(target));
    target.y += MathUtils.lerp(-0.12, 0.08, wind * (1 - cast));
    target.z += 0.25;
    reach(scene, "Left", body, target);
    return;
  }
  const jog = Math.min(1, (p?.speed ?? 0) / 8) * (1 - aim) * (1 - slide);
  const pistol = kit === 4;
  const { grip, drop } = reloadPose(kit, p?.reload ?? 0);
  const tilt = pitch - (0.12 + 0.18 * jog) * (1 - ready) + 0.24 * load + 0.085 * kick;
  const across = p ? (0.27 + 0.5 * jog) * (1 - ready) : 0.68;
  held.rotation.set(tilt, Math.PI - across, 0.08 + 0.55 * load, "YXZ");
  const weight = pistol ? 0.25 : 0.156 - 0.038 * ready;
  body.worldToLocal(right.getWorldPosition(target));
  target.x = pistol ? 0.022 : 0.115 - 0.07 * ready;
  target.y += -0.16 + 0.05 * aim + 0.01 * load - 0.067 * Math.sin(pitch);
  target.z += weight - 0.04 * kick;
  const front = [-0.19, -0.17, -0.198, -0.204, -0.03][kit]!;
  supportOffset
    .set(0.053, pistol ? -0.072 : -0.031, front)
    .lerp(
      zero.set(
        0.025,
        (pistol ? -0.18 : -0.119) - drop * 0.24,
        (pistol ? 0.035 : -0.125) + drop * 0.045,
      ),
      grip,
    )
    .sub(zero.set(0, -0.068, 0.016))
    .applyQuaternion(held.quaternion);
  // Bring the weapon to the support shoulder, keeping a little bend in the 35 cm arm.
  body.worldToLocal(left.getWorldPosition(shoulder));
  target.add(supportOffset).sub(shoulder).clampLength(0, 0.32).add(shoulder).sub(supportOffset);
  reach(scene, "Right", body, target);
  if (!readParachuteGrip(scene, "Right", body, palm)) return;
  const handle = zero.set(0, -0.068, 0.016).applyQuaternion(held.quaternion);
  held.position.copy(palm).sub(handle);
  target.copy(palm).add(supportOffset);
  reach(scene, "Left", body, target);
}

type Props = {
  avatar: AvatarConfig;
  kit: number;
  outfit: number;
  player?: Fighter;
  speed?: MutableRefObject<number>;
};
export function Gunner({ avatar, kit, outfit, player: p, speed }: Props) {
  const uniform = useMemo(() => fieldAvatar(avatar, outfit), [avatar, outfit]);
  const { scene: gear } = useGear(outfit);
  const pieces = useMemo(
    () => gear.children.filter((o) => o.name !== "FieldCuff").map((o) => o.clone()),
    [gear],
  );
  const body = useRef<Group>(null),
    held = useRef<Group>(null);
  const state = useRef({
    aim: 0,
    pitch: 0,
    crouch: 0,
    load: 0,
    ready: 0,
    kick: 0,
    stow: 0,
    swing: 0,
    left: 0,
  });
  useEffect(
    () => () => {
      for (const part of pieces) part.removeFromParent();
    },
    [pieces],
  );
  useFrame((_, dt) => {
    const r = state.current;
    r.aim = MathUtils.damp(r.aim, Number(p?.ads ?? false), 17, dt);
    const firing = (p?.swing ?? 0) > 0;
    r.ready = MathUtils.damp(r.ready, Number(firing || !!p?.ads), firing ? 48 : 14, dt);
    r.kick = MathUtils.damp(r.kick, Math.min(1, (p?.swing ?? 0) / 0.12), 36, dt);
    r.pitch = MathUtils.damp(r.pitch, p?.pitch ?? 0.05, 21, dt);
    r.crouch = MathUtils.damp(r.crouch, p?.crouch ?? 0, 28, dt);
    r.stow = MathUtils.damp(r.stow, Number((p?.hold ?? 0) > 0), 14, dt);
    if ((p?.throw ?? 0) > r.left) r.swing = 0;
    r.left = p?.throw ?? 0;
    r.swing = p?.throw ? Math.max(r.swing + dt / toss.swing, 1 - p.throw / toss.swing) : 0;
    r.load = MathUtils.damp(r.load, reloadPose(kit, p?.reload ?? 0).raise, 24, dt);
    body.current!.position.y = -0.43 * r.crouch;
  });
  function pose(scene: Object3D) {
    if (!body.current || !held.current) return;
    if (!pieces[0]?.parent) {
      for (const part of pieces) {
        const bone = scene.getObjectByName(part.name);
        if (bone) bone.add(part);
      }
    }
    gunPose(scene, body.current, held.current, kit, p, state.current);
  }
  return (
    <group ref={body}>
      <BaseAvatarV2 playerAvatar avatar={uniform} speed={speed ?? 0} sportPose={pose} />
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
