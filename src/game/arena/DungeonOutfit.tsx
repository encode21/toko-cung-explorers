/** @jsxImportSource @/game/jsx */
import { useFrame } from "@react-three/fiber";
import { Suspense, useLayoutEffect, useMemo, useRef } from "react";
import { Group, MathUtils, Vector3, type Object3D, type PerspectiveCamera } from "three";
import { avatarFromSeed, type AvatarConfig } from "@/identity/avatar";
import { DEFAULT_EXPLORER } from "@/identity/explorer";
import { useProfile } from "@/identity/profile-store";
import { swords } from "../../../relay/arena-world.mjs";
import { BaseAvatarV2, type AvatarV2Props } from "../avatar/BaseAvatarV2";
import { useSceneryModel } from "../engine/model-memory";
import { LoadingAsset } from "../engine/arrival-assets";
import { gripBlade } from "./two-hands";
import { Sword } from "./Weapons";
import { useArena } from "./store";

const sets = [
  { model: "surya", cloth: "#5a6278", trim: "#efb951" },
  { model: "bulan", cloth: "#392652", trim: "#efb951" },
  { model: "embun", cloth: "#163456", trim: "#79eaff" },
  { model: "gerhana", cloth: "#241839", trim: "#ed427d" },
  { model: "fajar", cloth: "#17625e", trim: "#ffdd85" },
];
type Costume = (typeof sets)[number];

function costume(avatar: AvatarConfig, { model, cloth, trim }: Costume): AvatarConfig {
  const config = avatar.explorer ?? DEFAULT_EXPLORER;
  return {
    ...avatar,
    hair:
      avatar.hair === "hijab"
        ? "hijab"
        : model === "bulan" || model === "fajar"
          ? "waves"
          : "short",
    explorer: {
      ...DEFAULT_EXPLORER,
      gender: config.gender,
      build: config.build,
      age: config.age,
      top: "hoodie",
      headwear: "none",
      back: "none",
      colors: {
        ...config.colors,
        jacket: cloth,
        trim,
        pants: "#292238",
        shoes: cloth,
        laces: trim,
      },
    },
  };
}

type Props = {
  avatar: AvatarConfig;
  outfit: number | undefined;
  speed?: AvatarV2Props["speed"];
  sportPose: (scene: Object3D) => void;
};

export function DungeonOutfit(props: Props) {
  const { avatar, speed, sportPose, outfit } = props;
  const personal = (
    <BaseAvatarV2 playerAvatar avatar={avatar} speed={speed ?? 0} sportPose={sportPose} />
  );
  const set = outfit === undefined ? undefined : sets[outfit];
  if (!set) return personal;
  return (
    <Suspense
      fallback={
        <>
          <LoadingAsset />
          {personal}
        </>
      }
    >
      <Armored {...props} set={set} />
    </Suspense>
  );
}

function Armored({ avatar, set, speed, sportPose }: Props & { set: Costume }) {
  const look = useMemo(() => costume(avatar, set), [avatar, set]);
  const { scene } = useSceneryModel(`/assets/arena/kaldera-${set.model}.glb`);
  const pieces = useMemo(() => scene.children.map((part) => part.clone()), [scene]);
  const attached = useRef<Object3D | null>(null);
  useLayoutEffect(
    () => () => {
      attached.current = null;
      for (const piece of pieces) piece.removeFromParent();
    },
    [pieces],
  );
  function pose(rig: Object3D) {
    if (attached.current !== rig) {
      attached.current = rig;
      for (const piece of pieces) rig.getObjectByName(piece.name)?.add(piece);
    }
    sportPose(rig);
  }
  return <BaseAvatarV2 playerAvatar avatar={look} speed={speed ?? 0} sportPose={pose} />;
}

const ready = new Vector3(0.1, -0.15, 0.26);

export function DungeonPreview({ id }: { id: string }) {
  const root = useRef<Group>(null);
  const weapon = useRef<Group>(null);
  const data = useArena((s) => s.data);
  const player = data?.room?.players.find((p) => p.id === id);
  const draft = useProfile((s) => s.appearanceDraft ?? s.profile?.avatar);
  const avatar = useMemo(() => draft ?? avatarFromSeed(id), [draft, id]);
  const outfit = player?.outfit ?? data?.outfit ?? 0;
  const kit = player?.kit ?? data?.kit ?? 0;
  useFrame(({ camera, size, clock }) => {
    const g = root.current!;
    const height = 3 * Math.tan(MathUtils.degToRad((camera as PerspectiveCamera).fov / 2));
    const width = (height * size.width) / size.height;
    const x = width * 0.303;
    // Leave space for the 44px controls even on short landscape screens.
    const bottom = Math.min(0.215, 0.405 - 75 / size.height);
    g.position
      .set(x, -height * bottom, -1.5)
      .applyQuaternion(camera.quaternion)
      .add(camera.position);
    g.quaternion.copy(camera.quaternion);
    g.rotateY(-Math.atan(x / 1.5) + 0.135 + Math.sin(clock.elapsedTime * 0.65) * 0.13);
    g.scale.setScalar(Math.min(height * Math.min(0.334, (bottom + 0.44) / 1.98), width * 0.196));
  });
  function pose(scene: Object3D) {
    if (!root.current || !weapon.current) return;
    weapon.current.rotation.set(0.15, 0, -0.51);
    gripBlade(scene, root.current, weapon.current, ready);
  }
  return (
    <group ref={root}>
      <DungeonOutfit avatar={avatar} outfit={outfit} sportPose={pose} />
      <group ref={weapon} scale={0.71}>
        <Sword kit={kit} />
      </group>
      <mesh position-y={-0.06}>
        <cylinderGeometry args={[0.75, 0.7, 0.108, 48]} />
        <meshStandardMaterial color="#302439" />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={-0.003}>
        <ringGeometry args={[0.686, 0.706, 56]} />
        <meshBasicMaterial color={swords[kit]!.color} />
      </mesh>
    </group>
  );
}
