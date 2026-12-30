/** @jsxImportSource @/game/jsx */
import { useFrame } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef, type MutableRefObject } from "react";
import {
  Color,
  Group,
  MathUtils,
  Mesh,
  type MeshStandardMaterial,
  Object3D,
  Quaternion,
  Vector3,
} from "three";
import { type AvatarConfig } from "@/identity/avatar";
import { DEFAULT_EXPLORER } from "@/identity/explorer";
import { BaseAvatarV2 } from "../avatar/BaseAvatarV2";
import { readParachuteGrip } from "../avatar/hand-grip";
import { useSceneryModel } from "../engine/model-memory";
import { toss } from "../../../relay/arena-world.mjs";
import { braceArm, swordHand as triggerHand, shieldHand as supportHand } from "./two-hands";
import { Gun, Shell } from "./Weapons";
import { handSwing, overhand, reloadPose } from "./gun-motion";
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
      eyewear: "none",
      aura: "none",
      colors: { ...config.colors, jacket, trim, pants, hem: trim, shoes: "#202334", laces: trim },
    },
  };
}

/** A rim of light in the team colour, so two players in one costume still read as two sides. */
const rims = ["#35caff", "#ff614e"].map((c) => {
  const { r, g, b } = new Color(c);
  return `vec3(${[r, g, b].map((v) => v.toFixed(4)).join()})`;
});
function rimmed(material: MeshStandardMaterial, team: number) {
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `outgoingLight = mix(outgoingLight, ${rims[team]} * 1.3,
        .85 * smoothstep(.42, .8, 1. - abs(dot(normal, normalize(vViewPosition)))));
      #include <opaque_fragment>`,
    );
  };
  material.customProgramCacheKey = () => "team-rim-" + team;
  material.needsUpdate = true;
  return material;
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
  gripAt: Vector3;
  supportAt: Vector3;
  angle: Quaternion;
  follow: number;
  swing: number;
};
function gunPose(
  scene: Object3D,
  body: Group,
  held: Group,
  kit: number,
  p: Fighter | undefined,
  { crouch, aim, pitch, load, ready, kick, gripAt, supportAt, angle, follow, swing }: Stance,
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
  const right = scene.getObjectByName(triggerHand + "Arm"),
    left = scene.getObjectByName(supportHand + "Arm");
  if (!right || !left) return;
  // Ease the targets before solving the arms so the fingers travel with the weapon.
  if (p?.hold) {
    const knife = p?.hold === 3;
    const lob = overhand(swing, p.charge / toss.full);
    const wind = MathUtils.smoothstep(swing, 0, 0.25),
      cast = MathUtils.smoothstep(swing, 0.25, 0.48),
      recover = 1 - MathUtils.smoothstep(swing, 0.56, 1);
    body.worldToLocal(right.getWorldPosition(target));
    if (knife) {
      target.x += (-0.18 * wind + 0.42 * cast) * recover - 0.035;
      target.y += -0.2 + (0.17 * wind - 0.09 * cast) * recover;
      target.z += 0.23 + 0.1 * cast * recover;
      held.rotation.set(
        -0.16 + 0.63 * cast * recover,
        0,
        -0.32 + (0.93 * wind - 1.8 * cast) * recover,
      );
    } else {
      target.x += -0.075 - 0.06 * lob.wind + 0.11 * lob.reach + 0.18 * lob.down;
      target.y += -0.07 + 0.26 * lob.wind + 0.19 * lob.crest + 0.25 * lob.reach - 0.16 * lob.down;
      target.z += 0.24 - 0.4 * lob.wind + 0.08 * lob.crest + 0.08 * lob.reach - 0.1 * lob.down;
      held.rotation.set(0, 0, 0);
    }
    held.quaternion.copy(angle.slerp(held.quaternion, follow));
    braceArm(scene, triggerHand, body, gripAt.lerp(target, follow));
    if (readParachuteGrip(scene, triggerHand, body, palm)) held.position.copy(palm);
    body.worldToLocal(left.getWorldPosition(target));
    target.y += MathUtils.lerp(-0.12, 0.08, knife ? wind * (1 - cast) : lob.wind);
    target.z += knife ? 0.25 : 0.22 + 0.11 * lob.wind - 0.16 * lob.reach;
    braceArm(scene, supportHand, body, supportAt.lerp(target, follow));
    return;
  }
  const jog = Math.min(1, (p?.speed ?? 0) / 8) * (1 - aim) * (1 - slide);
  const pistol = kit === 4;
  const { grip, drop } = reloadPose(kit, p?.reload ?? 0);
  const tilt = pitch - (0.12 + 0.18 * jog) * (1 - ready) + 0.24 * load + 0.085 * kick;
  const across = p ? (0.6 + 0.45 * jog) * (1 - ready) : 1.12;
  held.rotation.set(tilt, Math.PI + across, -0.08 - 0.55 * load, "YXZ");
  held.quaternion.copy(angle.slerp(held.quaternion, follow));
  const weight = pistol ? 0.25 : 0.21 - 0.052 * ready;
  body.worldToLocal(right.getWorldPosition(target));
  target.x = pistol ? -0.022 : -0.115 + 0.07 * ready;
  target.y += -0.16 + 0.05 * aim + 0.01 * load - 0.067 * Math.sin(pitch);
  target.z += weight - 0.04 * kick;
  // Slide the support hand back as the barrel turns away from the chest.
  const front = pistol
    ? -0.03
    : MathUtils.lerp(-0.124, kit === 1 ? -0.245 : -0.265, MathUtils.smoothstep(across, 0.16, 1.1));
  supportOffset
    .set(pistol ? -0.053 : -0.02, pistol ? -0.072 : -0.014 - 0.045 * ready, front)
    .lerp(
      zero.set(
        -0.025,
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
  braceArm(scene, triggerHand, body, gripAt.lerp(target, follow));
  if (!readParachuteGrip(scene, triggerHand, body, palm)) return;
  const handle = zero.set(0, -0.068, 0.016).applyQuaternion(held.quaternion);
  held.position.copy(palm).sub(handle);
  target.copy(palm).add(supportOffset);
  braceArm(scene, supportHand, body, supportAt.lerp(target, follow));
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
  const team = p?.team ?? -1;
  const lit = useRef<Object3D>(null);
  const owned = useMemo(() => new Map<MeshStandardMaterial, MeshStandardMaterial>(), []);
  useEffect(() => () => owned.forEach((m) => m.dispose()), [owned]);
  const body = useRef<Group>(null),
    held = useRef<Group>(null);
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
    r.follow = r.gripAt.lengthSq() ? 1 - Math.exp(-dt * (p?.throw ? 39 : 23)) : 1;
    if ((p?.throw ?? 0) > r.left) r.swing = 0;
    r.left = p?.throw ?? 0;
    r.swing = handSwing(r.swing * toss.swing, p?.draw ? 0 : r.left, dt) / toss.swing;
    r.load = MathUtils.damp(r.load, reloadPose(kit, p?.reload ?? 0).raise, 24, dt);
    body.current!.position.y = -0.43 * r.crouch;
  });
  function pose(scene: Object3D) {
    if (!body.current || !held.current) return;
    if (!pieces[0]?.parent) {
      for (const part of pieces) {
        const bone = scene.getObjectByName(part.name);
        if (bone) bone.add(part);
        const skin = part.name.endsWith("Wrist") && bone?.getObjectByName(part.name + "_skin");
        if (skin) skin.visible = false;
      }
    }
    if (rims[team] && lit.current !== scene) {
      lit.current = scene;
      const mine = new Set([...owned.values()]);
      scene.traverse((o) => {
        if (!(o instanceof Mesh) || Array.isArray(o.material)) return;
        const base = o.material as MeshStandardMaterial;
        if (!base.isMeshStandardMaterial || mine.has(base)) return;
        // The costume is shared by everyone who wears it. The avatar's own materials are not.
        const worn = pieces.some((part) => part === o || part.getObjectById(o.id));
        if (!worn) return void rimmed(base, team);
        if (!owned.has(base)) owned.set(base, rimmed(base.clone(), team));
        o.material = owned.get(base)!;
      });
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
