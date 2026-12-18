/** @jsxImportSource @/game/jsx */
import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { Model } from "../world/Model";
import { renderedVehicles, renderedVehicleMotion } from "../vehicles/runtime";
import { VEHICLE_DEFINITIONS } from "../vehicles/definitions";
import { EXHAUST_TIPS } from "../vehicles/exhaust-tips";
import { ShiftFlame } from "../vehicles/ShiftFlame";

export function Hardtop({ id }: { id: string }) {
  const wheels = useRef<Group>(null);
  const tips = EXHAUST_TIPS["bromo-jeep"];
  useFrame((_, dt) => {
    const p = renderedVehicles.get(id);
    if (!wheels.current || !p) return;
    for (const tire of wheels.current.children) {
      if (tire.position.z > 0) tire.rotation.y = renderedVehicleMotion.get(id)?.steer ?? 0;
      tire.children[0]!.rotation.x += (p.speed * dt) / 0.445;
    }
  });
  return (
    <group>
      <Model url="/assets/bromo/hardtop.glb" groundAlign={false} />
      {tips && <ShiftFlame id={id} tips={tips} />}
      <group ref={wheels}>
        {VEHICLE_DEFINITIONS["bromo-jeep"].wheels.map(([x, , z], i) => (
          <group key={i} position={[x, 0.445, z]}>
            <Model url="/assets/bromo/wheel.glb" groundAlign={false} />
          </group>
        ))}
      </group>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.592, 1.12, 2.52]}>
          <sphereGeometry args={[0.117, 12, 8]} />
          <meshBasicMaterial color="#fff6be" />
        </mesh>
      ))}
    </group>
  );
}
