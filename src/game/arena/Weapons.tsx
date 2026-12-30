/** @jsxImportSource @/game/jsx */
import { memo, Suspense, useMemo, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { AdditiveBlending, Group, MathUtils } from "three";
import { useSceneryModel } from "../engine/model-memory";
import { LoadingAsset } from "../engine/arrival-assets";
import { reloadPose } from "./gun-motion";
import { swords } from "../../../relay/arena-world.mjs";
import type { Fighter } from "./store";

function Forged({ name }: { name: string }) {
  const { scene } = useSceneryModel("/assets/arena/" + name + ".glb");
  const model = useMemo(() => scene.clone(), [scene]);
  return <primitive object={model} />;
}
export const useGunModel = (kit: number) =>
  useSceneryModel("/assets/arena/gun-" + kit + ".glb?v=" + (kit === 3 ? 3 : 2));
function Firearm({ kit, player }: { kit: number; player?: Fighter | undefined }) {
  const { scene } = useGunModel(kit);
  const model = useMemo(() => scene.clone(), [scene]);
  const magazine = useMemo(() => model.getObjectByName("Magazine"), [model]);
  const rest = useMemo(() => magazine?.position.clone(), [magazine]);
  useFrame((_, dt) => {
    if (!magazine || !rest) return;
    const { drop } = reloadPose(kit, player?.reload ?? 0);
    magazine.position.y = MathUtils.damp(magazine.position.y, rest.y - drop * 0.24, 32, dt);
    magazine.position.z = MathUtils.damp(magazine.position.z, rest.z + drop * 0.045, 32, dt);
  });
  return <primitive object={model} dispose={null} />;
}
export const Gun = memo(function Gun(props: { kit: number; player?: Fighter | undefined }) {
  return (
    <Suspense fallback={<LoadingAsset />}>
      <Firearm {...props} />
    </Suspense>
  );
});
/** A grenade or a smoke canister, in a hand or in the air. */
/** What a fighter holds instead of the gun, numbered like `hold`. */
export function Shell({ hold }: { hold: number }) {
  const nodes = useSceneryModel("/assets/arena/hands.glb?v=3").nodes;
  const node = nodes[["", "Frag", "Smoke", "Knife"][hold]!]!;
  const model = useMemo(() => node.clone(), [node]);
  const blade = hold === 3;
  return (
    // The palm holds the middle of the handle, with the blade up where others can see it.
    <group scale={blade ? 1.6 : 1.25} rotation-x={blade ? 0.5 : 0}>
      <primitive object={model} dispose={null} position-y={blade ? 0.068 : 0} />
    </group>
  );
}
export const ElementalWeapons = memo(function ElementalWeapons({
  kit,
  role,
  main,
  offhand,
  scale = 1,
  preview = false,
  nativeHands = false,
}: {
  kit: number;
  role: string | null;
  main: RefObject<Group | null>;
  offhand: RefObject<Group | null>;
  scale?: number;
  preview?: boolean;
  nativeHands?: boolean;
}) {
  const dual = role === "Assassin";
  const paired = dual || role === "Tanker";
  return (
    <>
      <group ref={main} scale={scale}>
        {dual ? <Dagger /> : <ElementalWeapon kit={kit} role={role} />}
        {role && !nativeHands && (
          <Suspense fallback={<LoadingAsset />}>
            <WeaponGrip />
            {!paired &&
              (preview && role !== "Fighter" ? (
                <WeaponGrip second />
              ) : (
                <group name="FreeGlove" matrixAutoUpdate={false}>
                  <Forged name="open-glove" />
                </group>
              ))}
          </Suspense>
        )}
      </group>
      {paired && (
        <group ref={offhand} scale={dual ? [-scale, scale, scale] : scale}>
          <Suspense fallback={<LoadingAsset />}>
            {!nativeHands && <WeaponGrip />}
            {dual ? <Dagger /> : <Forged name="shield-frost" />}
          </Suspense>
        </group>
      )}
    </>
  );
});

function WeaponGrip({ second = false }: { second?: boolean }) {
  return (
    <group name={second ? "StaffHand" : "SwordHand"}>
      <Forged name="sword-grip" />
    </group>
  );
}

function Dagger() {
  return (
    <Suspense fallback={<LoadingAsset />}>
      <Forged name="dagger-abyss" />
      <mesh position-y={0.495} scale={[0.118, 0.32, 0.088]}>
        <octahedronGeometry />
        <meshBasicMaterial
          color="#ba52ff"
          transparent
          opacity={0.46}
          blending={AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
    </Suspense>
  );
}

function ElementalWeapon({ kit, role }: { kit: number; role: string | null }) {
  const c = swords[kit]!.color;
  const staff = role === "Mage" || role === "Support";
  const glow = useRef<Group>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    glow.current!.rotation.y = t * 2;
    glow.current!.scale.x = glow.current!.scale.z = 1 + 0.16 * Math.sin(t * 6);
  });
  return (
    <group rotation-y={staff ? -0.46 : 0}>
      <Suspense fallback={<LoadingAsset />}>
        <Forged name={staff ? "staff-" + role.toLowerCase() : "blade-" + kit} />
      </Suspense>
      <group ref={glow} position-y={staff ? 1.32 : 0.91} scale-y={staff ? 0.26 : 1}>
        {[0.083, 0.113, 0.157].map((r, i) => (
          <mesh key={r} scale={[r, 0.77, r]}>
            <octahedronGeometry />
            <meshBasicMaterial
              color={c}
              transparent
              opacity={0.43 - i * 0.16}
              blending={AdditiveBlending}
              depthWrite={false}
            />
          </mesh>
        ))}
        {Array.from({ length: 9 }, (_, i) => (
          <mesh
            key={i}
            position={[0.125 * Math.sin(i * 4), -0.59 + i * 0.129, 0.125 * Math.cos(i * 4)]}
            scale={[0.015, staff ? 0.13 : 0.044, 0.015]}
          >
            <octahedronGeometry />
            <meshBasicMaterial color={c} />
          </mesh>
        ))}
      </group>
    </group>
  );
}
