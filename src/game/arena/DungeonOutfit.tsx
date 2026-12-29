/** @jsxImportSource @/game/jsx */
import { Suspense, useLayoutEffect, useMemo, useRef } from "react";
import { Group, Vector3, type Object3D } from "three";
import { type AvatarConfig } from "@/identity/avatar";
import { DEFAULT_EXPLORER } from "@/identity/explorer";
import { BaseAvatarV2, type AvatarV2Props } from "../avatar/BaseAvatarV2";
import { useSceneryModel } from "../engine/model-memory";
import { LoadingAsset } from "../engine/arrival-assets";
import { gripBlade, gripPair } from "./two-hands";
import { ElementalWeapons } from "./Weapons";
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
  const { scene } = useSceneryModel(`/assets/arena/kaldera-${set.model}.glb?v=2`);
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

export function ElementalDisplay({
  avatar,
  kit,
  outfit,
  dungeon,
}: Pick<Props, "avatar" | "outfit"> & { kit: number; dungeon: boolean }) {
  const weapon = useRef<Group>(null);
  const offhand = useRef<Group>(null);
  const role = dungeonRole(kit, dungeon);
  function pose(scene: Object3D) {
    if (!weapon.current?.parent) return;
    if (offhand.current)
      return gripPair(
        scene,
        weapon.current.parent,
        weapon.current,
        offhand.current,
        role === "Assassin",
      );
    weapon.current.rotation.set(0.15, 0, -0.51);
    gripBlade(scene, weapon.current.parent, weapon.current, ready);
  }
  return (
    <>
      <DungeonOutfit avatar={avatar} outfit={dungeon ? outfit : undefined} sportPose={pose} />
      <ElementalWeapons kit={kit} role={role} main={weapon} offhand={offhand} scale={0.71} />
    </>
  );
}
