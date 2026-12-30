/** @jsxImportSource @/game/jsx */
import { Suspense, useDeferredValue, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { AdditiveBlending, Group, MathUtils, type Object3D } from "three";
import { swords } from "../../../relay/arena-world.mjs";
import { type AvatarConfig } from "@/identity/avatar";
import { DEFAULT_EXPLORER } from "@/identity/explorer";
import { BaseAvatarV2, type AvatarV2Props } from "../avatar/BaseAvatarV2";
import { useSceneryModel } from "../engine/model-memory";
import { LoadingAsset } from "../engine/arrival-assets";
import { heroPose } from "./hero-preview";
import { ElementalWeapons } from "./Weapons";
import type { ArenaModel } from "./use-arena-avatar";
import { dungeonRole } from "./store";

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
  avatarModel?: ArenaModel;
  outfit: number | undefined;
  speed?: AvatarV2Props["speed"];
  sportPose: (scene: Object3D) => void;
};

export function DungeonOutfit(props: Props) {
  const { avatar, avatarModel, speed, sportPose, outfit } = props;
  const personal = (
    <BaseAvatarV2
      playerAvatar
      arena="dungeon"
      localTrial={avatarModel}
      avatar={avatar}
      speed={speed ?? 0}
      sportPose={sportPose}
    />
  );
  const set = outfit === undefined ? undefined : sets[outfit];
  if (avatarModel || !set) return personal;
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
  const { scene } = useSceneryModel(`/assets/arena/kaldera-${set.model}.glb?v=3`);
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

function Scabbard() {
  return (
    <group scale-z={0.66}>
      <mesh position-y={0.46}>
        <cylinderGeometry args={[0.058, 0.12, 0.92, 8]} />
        <meshStandardMaterial color="#472336" />
      </mesh>
      {[0, 0.13, 0.82].map((y) => (
        <mesh key={y} position-y={y}>
          <cylinderGeometry args={[0.125 - y * 0.064, 0.13 - y * 0.064, 0.038, 8]} />
          <meshStandardMaterial color="#ffbf55" />
        </mesh>
      ))}
      <mesh position-y={0.94}>
        <octahedronGeometry args={[0.082]} />
        <meshStandardMaterial color="#ffbf55" />
      </mesh>
    </group>
  );
}

type Preview = Pick<Props, "avatar" | "avatarModel" | "outfit"> & {
  kit: number;
  dungeon: boolean;
  still: boolean;
};

export function ElementalDisplay({ avatar, avatarModel, kit, outfit, dungeon, still }: Preview) {
  // Keep the previous hero on stage while the selected armour loads.
  const pick = useDeferredValue(useMemo(() => ({ kit, outfit, dungeon }), [kit, outfit, dungeon]));
  return (
    <Suspense fallback={<LoadingAsset />}>
      <HeroPreview
        key={pick.kit + "/" + pick.dungeon}
        avatar={avatar}
        avatarModel={avatarModel}
        still={still}
        {...pick}
      />
    </Suspense>
  );
}

function HeroPreview({ avatar, avatarModel, kit, outfit, dungeon, still }: Preview) {
  const weapon = useRef<Group>(null);
  const offhand = useRef<Group>(null);
  const sheath = useRef<Group>(null);
  const flare = useRef<Group>(null);
  const age = useRef(0);
  const role = dungeonRole(kit, dungeon);
  useFrame((_, dt) => {
    age.current = still ? 2 : age.current + Math.min(0.05, dt);
    const burst = flare.current;
    if (!burst) return;
    const t = MathUtils.smoothstep(age.current, role === "Tanker" ? 0.82 : 0.58, 1.36);
    burst.visible = t > 0 && t < 1;
    if (burst.visible) {
      burst.scale.set(0.34 + t * 0.65, Math.sin(Math.PI * t), 0.34 + t * 0.65);
      burst.rotation.y = t * 0.48;
    }
  });
  function pose(scene: Object3D) {
    if (weapon.current?.parent)
      heroPose(scene, weapon.current, offhand.current, sheath.current, role, age.current);
  }
  return (
    <>
      <DungeonOutfit
        avatar={avatar}
        avatarModel={avatarModel}
        outfit={dungeon ? outfit : undefined}
        sportPose={pose}
      />
      <ElementalWeapons
        nativeHands={!!avatarModel}
        preview
        kit={kit}
        role={role}
        main={weapon}
        offhand={offhand}
        scale={0.71}
      />
      {!still && role === "Fighter" && (
        <group ref={sheath}>
          <Scabbard />
        </group>
      )}
      {!still && (
        <group ref={flare} visible={false}>
          {Array.from({ length: 12 }, (_, i) => (
            <mesh
              key={i}
              position={[Math.cos(i * 2.4), 0.22 + (i % 3) * 0.14, Math.sin(i * 2.4)]}
              scale={[0.026, 0.17, 0.026]}
              rotation-z={-Math.cos(i * 2.4) * 0.48}
            >
              <octahedronGeometry />
              <meshBasicMaterial
                color={swords[kit]!.color}
                blending={AdditiveBlending}
                transparent
                depthWrite={false}
              />
            </mesh>
          ))}
        </group>
      )}
    </>
  );
}
