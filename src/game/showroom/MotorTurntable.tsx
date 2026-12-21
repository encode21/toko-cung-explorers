/** @jsxImportSource @/game/jsx */
import { useMemo, useRef, type ReactNode } from "react";
import {
  CuboidCollider,
  RigidBody,
  useBeforePhysicsStep,
  type RapierRigidBody,
} from "@react-three/rapier";
import { Quaternion, Vector3 } from "three";
import { reducedMotion } from "@/game/vehicles/visual";
import { VEHICLE_DEFINITIONS, type VehicleKind } from "@/game/vehicles/definitions";
import { STAND_HEIGHT } from "./gallery";

const vertical = new Vector3(0, 1, 0);
const rate = (2 * Math.PI) / 36;

// The contact patch, vehicle and collision shape are all children of the same moving spindle.
export function MotorTurntable({
  code,
  radius,
  x,
  z,
  yaw,
  model,
  children,
}: {
  code: string;
  radius: number;
  x: number;
  z: number;
  yaw: number;
  model: VehicleKind | undefined;
  children: ReactNode;
}) {
  const body = useRef<RapierRigidBody>(null);
  const angle = useRef(yaw);
  const rotation = useMemo(() => new Quaternion(), []);
  const collision = model && VEHICLE_DEFINITIONS[model].collision;
  const speed = x < 0 ? -rate : rate;
  useBeforePhysicsStep((world) => {
    if (!body.current || reducedMotion()) return;
    angle.current += speed * world.timestep;
    body.current.setNextKinematicRotation(rotation.setFromAxisAngle(vertical, angle.current));
  });
  return (
    <RigidBody
      type="kinematicPosition"
      name={"Turntable-" + (model ?? code)}
      ref={body}
      position={[x, STAND_HEIGHT, z]}
      rotation={[0, yaw, 0]}
      colliders={false}
    >
      {collision && (
        <CuboidCollider position={[0, collision.centerY, 0]} args={collision.half} friction={0} />
      )}
      {/* Inlaid arcs make the rotation visible even before a car is assigned. */}
      <group name={model ? "Inlay" : "Reserve-" + code} position-y={0.008}>
        {[0, Math.PI].map((start) => (
          <mesh key={start} rotation-x={-Math.PI / 2}>
            <ringGeometry args={[radius - 0.41, radius - 0.36, 32, start, Math.PI * 0.53]} />
            <meshBasicMaterial color="#e1b579" toneMapped={false} />
          </mesh>
        ))}
      </group>
      {children}
    </RigidBody>
  );
}
