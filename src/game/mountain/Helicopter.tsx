/** @jsxImportSource @/game/jsx */
import { Suspense, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Text, useGLTF } from "@react-three/drei";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import type { Group } from "three";
import { TabletDetail } from "../world/TabletDetail";
import { OptionalAsset } from "@/game/engine/OptionalAsset";
import { helicopterPad, useMountain } from "./store";
import { mobilityNow, useMobility } from "../mobility/store";
import { remoteStates } from "@/net/net-store";
import { LodAvatar } from "../npc/LodAvatar";
import type { MountainPoint, WorldLocation } from "./model";

const WHITE = "#fff6dd";

export function Helicopter({ location }: { location?: WorldLocation }) {
  const { scene } = useGLTF("/assets/world/ec135.glb");
  const model = useMemo(() => {
    const body = scene.clone(true);
    return {
      body,
      rotor: body.getObjectByName("MainRotor")!,
      tail: body.getObjectByName("Fenestron")!,
    };
  }, [scene]);
  const cabin = useRef<Group>(null);
  const rental = useMobility((s) => (location ? s.helicopter : null));
  const piloting = useMountain((s) => !!location && !!s.flight?.pilot);
  useFrame((_, delta) => {
    const group = cabin.current;
    if (!location || !group) return;
    const pilot = useMountain.getState().flight?.pilot;
    const [x, y, z] = helicopterPad(location).position;
    const remaining = rental ? rental.expiresAt - mobilityNow() : 0;
    const active = !!pilot || remaining > 0;
    model.rotor.rotation.y += delta * (active ? 38 : 2.2);
    model.tail.rotation.x += delta * (active ? 44 : 3.2);
    group.visible = true;
    if (pilot) {
      group.position.set(pilot.x - x, pilot.y - y, pilot.z - z);
      group.rotation.set(pilot.pitch, pilot.yaw, pilot.bank, "YXZ");
    } else if (rental && remaining > 0) {
      if (rental.from !== location) {
        group.visible = false;
        return;
      }
      const origin = rental.returnFrom;
      if (origin) {
        // The relief pilot lifts clear before crossing the skyline and descending.
        const t = Math.max(0, 1 - remaining / 12000);
        const cruise = Math.max(0, Math.min(1, (t - 0.24) / 0.53));
        const u = cruise * cruise * (3 - 2 * cruise);
        const top =
          Math.max(origin[1], y) +
          Math.min(140, 20 + Math.hypot(origin[0] - x, origin[2] - z) * 0.45);
        const altitude =
          t < 0.24
            ? origin[1] + ((top - origin[1]) * t) / 0.24
            : top - ((top - y) * Math.max(0, t - 0.77)) / 0.23;
        group.position.set((origin[0] - x) * (1 - u), altitude - y, (origin[2] - z) * (1 - u));
        group.rotation.set(
          Math.sin(cruise * Math.PI) * 0.22,
          Math.atan2(x - origin[0], z - origin[2]) * Math.min(1, (1 - t) * 6),
          0,
        );
      } else {
        const pose = remoteStates.get(rental.connectionId!);
        if (!pose) {
          group.visible = false;
          return;
        }
        const f = 1 - Math.exp(-delta * 10);
        group.position.x += (pose.x - x - group.position.x) * f;
        group.position.y += (pose.y - y - 0.83 - group.position.y) * f;
        group.position.z += (pose.z - z - group.position.z) * f;
        group.rotation.set(0, pose.ry, 0);
      }
    } else {
      group.position.set(0, 0, 0);
      group.rotation.set(0, 0, 0);
    }
  });
  return (
    <group name={`Helicopter-${location ?? "preview"}`}>
      <group ref={cabin}>
        <TabletDetail
          distance={location === "city" && !rental && !piloting ? 88 : 0}
          busyDistance={65}
        >
          <primitive object={model.body} dispose={null} />
        </TabletDetail>
        {rental?.returnFrom && !piloting && (
          <Suspense fallback={null}>
            <group name="Pilot-Ardi" position={[0.34, 0.42, 1.12]} rotation-y={Math.PI}>
              <LodAvatar
                lodId={`pilot-${location}`}
                avatarId="npc-satpam"
                animation="Sit"
                speed={0}
              />
            </group>
          </Suspense>
        )}
      </group>
    </group>
  );
}

export function Helipad({
  position,
  location,
}: {
  position: MountainPoint;
  location: WorldLocation;
}) {
  const rented = useMobility((s) => !!s.helicopter);
  const piloting = useMountain((s) => !!s.flight?.pilot);
  return (
    <group position={[...position]} name={`Helipad-${location}`}>
      <RigidBody
        type="fixed"
        colliders={false}
        userData={{ mountainTrail: location === "mountain" }}
      >
        <CuboidCollider args={[6.2, 0.25, 6.2]} position={[0, -0.25, 0]} />
        <mesh receiveShadow position={[0, -0.25, 0]}>
          <boxGeometry args={[12.4, 0.5, 12.4]} />
          <meshStandardMaterial color="#747e75" roughness={1} />
        </mesh>
      </RigidBody>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.012, 0]}>
        <ringGeometry args={[5.15, 5.45, 48]} />
        <meshStandardMaterial color="#ffd16b" />
      </mesh>
      {[-1.1, 1.1].map((x) => (
        <mesh key={x} position={[x, 0.015, 0]}>
          <boxGeometry args={[0.65, 0.02, 3.3]} />
          <meshStandardMaterial color={WHITE} />
        </mesh>
      ))}
      <mesh position={[0, 0.015, 0]}>
        <boxGeometry args={[2.4, 0.02, 0.65]} />
        <meshStandardMaterial color={WHITE} />
      </mesh>
      <TabletDetail distance={location === "city" ? 65 : 0}>
        {[-1, 1].flatMap((x) =>
          [-1, 1].map((z) => (
            <group key={`${x}-${z}`} position={[x * 5.8, 0, z * 5.8]}>
              <mesh position={[0, 0.18, 0]}>
                <cylinderGeometry args={[0.18, 0.22, 0.36, 8]} />
                <meshStandardMaterial color="#354d4b" />
              </mesh>
              <mesh position={[0, 0.4, 0]}>
                <sphereGeometry args={[0.16, 8, 6]} />
                <meshStandardMaterial color="#fff4b9" emissive="#ffc76b" emissiveIntensity={0.8} />
              </mesh>
            </group>
          )),
        )}
      </TabletDetail>
      {!rented && !piloting && (
        <RigidBody type="fixed" colliders={false}>
          <CuboidCollider args={[0.76, 1.15, 2.12]} position={[0, 1.15, 0.6]} />
        </RigidBody>
      )}
      <OptionalAsset>
        <Helicopter location={location} />
      </OptionalAsset>
      <TabletDetail distance={location === "city" ? 65 : 0}>
        <group position={[-5.1, 0, 7.3]}>
          <mesh position={[0, 0.9, 0]}>
            <boxGeometry args={[0.16, 1.8, 0.16]} />
            <meshStandardMaterial color="#79584d" />
          </mesh>
          <mesh position={[0, 1.65, 0]}>
            <boxGeometry args={[4.4, 0.9, 0.14]} />
            <meshStandardMaterial color="#f6ebca" />
          </mesh>
          <Text
            position={[0, 1.7, 0.085]}
            fontSize={0.25}
            color="#3f5b4d"
            maxWidth={4}
            textAlign="center"
          >
            {location === "city" ? "HELIPAD · PEGUNUNGAN" : "HELIPAD · PUSAT KOTA"}
          </Text>
          <Text position={[0, 1.4, 0.085]} fontSize={0.14} color="#79584d">
            CUNG AIR · EC 135
          </Text>
        </group>
      </TabletDetail>
    </group>
  );
}
