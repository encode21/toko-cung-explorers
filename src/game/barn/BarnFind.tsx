/** @jsxImportSource @/game/jsx */
import { Suspense, useRef, useState } from "react";
import { Sparkles } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { AdditiveBlending, type Group } from "three";
import { useWheelSetupState } from "@/game/assets/cars/use-wheel-setup";
import { terrain } from "@/game/bromo/model";
import { LOW_QUALITY, outdoorViewDistance } from "@/game/engine/quality";
import { OptionalAsset } from "@/game/engine/OptionalAsset";
import { DisplayVehicle } from "@/game/garasi/DisplayVehicle";
import { OutdoorBatch } from "@/game/world/OutdoorBatch";
import { STOCK_TUNING } from "@/game/vehicles/tuning";
import { useGame } from "@/state/game-store";
import { BARN, barnParts, doorParts, FOUND_CAR, missing, type BarnPartId } from "./model";
import { PartModel } from "./PartModel";
import { useBarn } from "./store";

const SHOW_PART = 70;
const SHOW_CAR = 60;
const VIEW = outdoorViewDistance(false, LOW_QUALITY).far;
const shell = barnParts();
const leaves = [-1, 1].map((side) => ({ side, parts: doorParts(side) }));
const { width, depth, height, door } = BARN;
const wing = (width - door) / 4;

/** Distance to the player in coarse steps, so walking around does not re-render the scene. */
function useNear(x: number, z: number, radii: readonly number[]) {
  const measure = () => {
    const [px, , pz] = useGame.getState().playerPos;
    const d = Math.hypot(px - x, pz - z);
    return radii.filter((r) => d < r).length;
  };
  const [level, setLevel] = useState(measure);
  const wait = useRef(0);
  useFrame((_, dt) => {
    wait.current += dt;
    if (wait.current < 0.4) return;
    wait.current = 0;
    const next = measure();
    if (next !== level) setLevel(next);
  });
  return level;
}

export function BarnFind({ bromo }: { bromo: boolean }) {
  const data = useBarn((s) => s.data);
  return (
    <>
      {!bromo && <Warehouse />}
      {data &&
        missing(data).map(({ id, at }) =>
          at && at[0] < -900 === bromo ? <HiddenPart key={id} id={id} at={at} /> : null,
        )}
    </>
  );
}

function HiddenPart({ id, at: [x, y, z] }: { id: BarnPartId; at: [number, number, number] }) {
  const near = useNear(x, z, [SHOW_PART]);
  const star = useRef<Group>(null);
  useFrame(({ clock, camera }) => {
    if (!star.current) return;
    // A short glint every few seconds, like sunlight catching metal.
    const pulse = Math.max(0, Math.sin(clock.elapsedTime * 1.9)) ** 5;
    star.current.scale.setScalar(0.08 + pulse * 0.75);
    star.current.quaternion.copy(camera.quaternion);
  });
  if (!near) return null;
  return (
    <group name={`barn-part-${id}`} position={[x, x < -900 ? terrain(x, z) : y, z]}>
      <PartModel id={id} />
      <group ref={star} position={[0.1, 0.85, 0]}>
        {[0, Math.PI / 2].map((r) => (
          <mesh key={r} rotation-z={r} scale={[0.09, 1, 1]}>
            <circleGeometry args={[0.7, 4]} />
            <meshBasicMaterial
              color="#fff2bd"
              transparent
              depthWrite={false}
              blending={AdditiveBlending}
              toneMapped={false}
            />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function Warehouse() {
  const near = useNear(BARN.x, BARN.z, [VIEW, SHOW_CAR]);
  const ready = useBarn((s) => !!s.data && !s.data.opened && !missing(s.data).length);
  const opened = useBarn((s) => !!s.data?.opened);
  const openedAt = useBarn((s) => s.openedAt);
  const doors = useRef<(Group | null)[]>([]);
  useFrame(() => {
    const t =
      openedAt === null ? +opened : Math.min(1, Math.max(0, (performance.now() - openedAt) / 2600));
    const slide = door / 4 + (t * t * (3 - 2 * t) * door) / 2;
    leaves.forEach(({ side }, i) => doors.current[i]?.position.setX(side * slide));
  });
  if (!near) return null;
  return (
    <group name="gudang-tua" position={[BARN.x, 0, BARN.z]}>
      <OutdoorBatch items={shell} castShadow={!LOW_QUALITY} />
      {leaves.map(({ side, parts }, i) => (
        <group
          key={side}
          ref={(g) => {
            doors.current[i] = g;
          }}
          position={[(side * door) / 4, 0, depth / 2 + 0.3]}
        >
          <OutdoorBatch items={parts} />
        </group>
      ))}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider
          args={[width / 2, height / 2, 0.15]}
          position={[0, height / 2, -depth / 2]}
        />
        {[-1, 1].map((s) => (
          <group key={s}>
            <CuboidCollider
              args={[0.15, height / 2, depth / 2]}
              position={[(s * width) / 2, height / 2, 0]}
            />
            <CuboidCollider
              args={[wing, height / 2, 0.2]}
              position={[s * (door / 2 + wing), height / 2, depth / 2]}
            />
          </group>
        ))}
        {!opened && (
          <CuboidCollider args={[door / 2, 1.6, 0.2]} position={[0, 1.6, depth / 2 + 0.2]} />
        )}
      </RigidBody>
      {near > 1 && (ready || openedAt !== null) && (
        <OptionalAsset>
          <Suspense fallback={null}>
            <DustyCar />
          </Suspense>
          {openedAt !== null && (
            <Sparkles
              count={LOW_QUALITY ? 24 : 60}
              position={[0, 1.7, 1]}
              scale={[7, 3, 9]}
              size={3}
              speed={0.35}
              color="#ffe6b0"
            />
          )}
        </OptionalAsset>
      )}
    </group>
  );
}

const DUSTY = { ...STOCK_TUNING, paintFinish: "doff" as const };
function DustyCar() {
  const { setup } = useWheelSetupState(FOUND_CAR, DUSTY);
  return (
    <group position={[0, 0.02 + (setup?.lift ?? 0), -0.4]}>
      <DisplayVehicle model={FOUND_CAR} color="#6b5846" stockColor="#ef1017" setup={setup} />
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[0.95, 0.7, 2.4]} position={[0, 0.7, 0]} />
      </RigidBody>
    </group>
  );
}
