/** @jsxImportSource @/game/jsx */
import { useFrame } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef, type MutableRefObject } from "react";
import { Group, MathUtils, Object3D, Vector3, type PerspectiveCamera } from "three";
import { avatarFromSeed, type AvatarConfig } from "@/identity/avatar";
import { DEFAULT_EXPLORER } from "@/identity/explorer";
import { useProfile } from "@/identity/profile-store";
import { BaseAvatarV2 } from "../avatar/BaseAvatarV2";
import { readParachuteGrip } from "../avatar/hand-grip";
import { useSceneryModel } from "../engine/model-memory";
import { reach } from "./two-hands";
import { Gun } from "./Weapons";
import { reloadPose } from "./gun-motion";
import { useArena, type Fighter } from "./store";

// Same order as the relay's outfit list and the sockets exported by cawang.py.
const fabrics = [
  ["#202434", "#ffb434", "#313c51"],
  ["#20293a", "#53dafa", "#101928"],
  ["#703aec", "#33faff", "#342260"],
  ["#606f41", "#c2bb81", "#304537"],
  ["#bd252a", "#ffbd43", "#451424"],
] as const;
const fieldColors = (outfit = 0) => fabrics[outfit] ?? fabrics[0];
const useGear = (outfit: number) => useSceneryModel("/assets/arena/outfit-" + outfit + ".glb");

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
};
function gunPose(
  scene: Object3D,
  body: Group,
  held: Group,
  kit: number,
  p: Fighter | undefined,
  { crouch, aim, pitch, load, ready, kick }: Stance,
) {
  const slide = MathUtils.smoothstep(crouch, 0, 1);
  if (slide > 0) {
    for (const side of ["Left", "Right"]) {
      const hip = scene.getObjectByName(side + "Leg"),
        knee = scene.getObjectByName(side + "Knee");
      if (!hip || !knee) continue;
      hip.rotation.x = MathUtils.lerp(hip.rotation.x, side === "Left" ? -1.76 : -1.98, slide);
      knee.rotation.x = MathUtils.lerp(knee.rotation.x, side === "Left" ? 0.75 : 2.32, slide);
    }
  }
  const right = scene.getObjectByName("RightArm"),
    left = scene.getObjectByName("LeftArm");
  if (!right || !left) return;
  const jog = Math.min(1, (p?.speed ?? 0) / 10) * (1 - aim) * (1 - slide);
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
  const state = useRef({ aim: 0, pitch: 0, crouch: 0, load: 0, ready: 0, kick: 0 });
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
        <Gun kit={kit} player={p} />
      </group>
    </group>
  );
}

export function GunPreview({ id }: { id: string }) {
  const root = useRef<Group>(null);
  const snapshot = useArena((s) => s.data);
  const player = snapshot?.room?.players.find((p) => p.id === id);
  const profile = useProfile((s) => s.appearanceDraft ?? s.profile?.avatar);
  const avatar = useMemo(() => profile ?? avatarFromSeed(id), [profile, id]);
  const outfit = player?.outfit ?? snapshot?.outfit ?? 0;
  const [, trim] = fieldColors(outfit);
  useFrame(({ camera, size, clock }) => {
    const g = root.current!;
    // Keep the model centred in the space beside the lobby, using the existing canvas.
    const height = 2 * 3 * Math.tan(MathUtils.degToRad((camera as PerspectiveCamera).fov * 0.5));
    const width = (height * size.width) / size.height;
    const scale = Math.min(height * 0.336, width * 0.215);
    g.position
      .set(width * 0.317, -height * 0.222, -3)
      .applyQuaternion(camera.quaternion)
      .add(camera.position);
    g.quaternion.copy(camera.quaternion);
    g.rotateY(-Math.atan((width * 0.317) / 3) - 0.28 + Math.sin(clock.elapsedTime * 0.65) * 0.095);
    g.scale.setScalar(scale);
  });
  return (
    <group ref={root}>
      <Gunner avatar={avatar} kit={player?.kit ?? snapshot?.kit ?? 0} outfit={outfit} />
      <mesh position-y={-0.06}>
        <cylinderGeometry args={[0.75, 0.7, 0.108, 48]} />
        <meshStandardMaterial color="#1a2434" />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={-0.003}>
        <ringGeometry args={[0.686, 0.706, 56]} />
        <meshBasicMaterial color={trim} />
      </mesh>
    </group>
  );
}

function FieldCuff({ outfit }: { outfit: number }) {
  const { nodes } = useGear(outfit);
  const cuff = useMemo(() => nodes["FieldCuff"]!.clone(), [nodes]);
  return <primitive object={cuff} dispose={null} />;
}

export function FieldHands({ player: p }: { player: Fighter }) {
  const [cloth, trim, glove] = fieldColors(p.outfit);
  const support = useRef<Group>(null);
  const kit = p.slot ? 4 : p.kit,
    pistol = kit === 4;
  useFrame((_, dt) => {
    const arm = support.current;
    if (!arm) return;
    const { grip, drop } = reloadPose(kit, p.reload);
    const lerp = MathUtils.lerp;
    const z = pistol ? -0.043 : kit === 1 ? -0.217 : -0.295;
    arm.position.lerp(
      target.set(
        lerp(pistol ? -0.049 : -0.036, -0.03, grip),
        lerp(pistol ? -0.091 : -0.017, (pistol ? -0.179 : -0.125) - drop * 0.24, grip),
        lerp(z, (pistol ? 0.035 : -0.126) + drop * 0.045, grip),
      ),
      1 - Math.exp(-30 * dt),
    );
    arm.rotation.z = MathUtils.damp(arm.rotation.z, 0.26 - grip * 0.68, 28, dt);
  });
  return (
    <>
      <group position={[0.025, -0.084, 0.009]} rotation-x={-0.3}>
        <mesh>
          <capsuleGeometry args={[0.063, 0.073, 4, 10]} />
          <meshStandardMaterial color={glove} />
        </mesh>
        <mesh position={[0.06, -0.118, 0.061]} rotation-x={-0.63} rotation-z={0.4}>
          <capsuleGeometry args={[0.072, 0.19, 4, 10]} />
          <meshStandardMaterial color={cloth} />
        </mesh>
      </group>
      <group ref={support} visible={!p.hook} position={[-0.036, -0.017, -0.27]}>
        <mesh position={[-0.037, -0.042, 0.016]} rotation-z={-0.52}>
          <capsuleGeometry args={[0.055, 0.08, 4, 10]} />
          <meshStandardMaterial color={glove} />
        </mesh>
        <mesh position={[-0.014, 0.016, 0.041]} rotation-x={0.64}>
          <capsuleGeometry args={[0.024, 0.067, 4, 8]} />
          <meshStandardMaterial color={glove} />
        </mesh>
        {[0, 1, 2, 3].map((i) => (
          <mesh key={i} rotation-z={1.3} position={[0.038, -0.049, -0.059 + i * 0.029]}>
            <capsuleGeometry args={[0.014, 0.091, 3, 8]} />
            <meshStandardMaterial color={glove} />
          </mesh>
        ))}
        <group position={[-0.143, -0.186, 0.164]} rotation={[-0.79, 0, -0.4]}>
          <mesh>
            <cylinderGeometry args={[0.071, 0.097, 0.342, 12]} />
            <meshStandardMaterial color={cloth} />
          </mesh>
          <mesh position-y={0.109}>
            <cylinderGeometry args={[0.083, 0.085, 0.084, 12]} />
            <meshStandardMaterial color="#1e2430" />
          </mesh>
          <mesh position-y={0.141}>
            <cylinderGeometry args={[0.084, 0.085, 0.016, 12]} />
            <meshStandardMaterial color={trim} />
          </mesh>
          <Suspense fallback={null}>
            <FieldCuff outfit={p.outfit ?? 0} />
          </Suspense>
        </group>
      </group>
    </>
  );
}
