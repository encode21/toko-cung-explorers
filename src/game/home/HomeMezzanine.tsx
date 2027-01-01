/** @jsxImportSource @/game/jsx */
import { LoftFlight } from "../player/StairFlight";
import { useMemo } from "react";
import { ConvexHullCollider, CuboidCollider, RigidBody } from "@react-three/rapier";
import { StyledBatch } from "@/game/assets/StyledBatch";
import { loftLayout, STEPS as LOFT_STEPS } from "./loft";
import type { HomeLoft } from "./model";

export function HomeMezzanine({ w, d, loft }: { w: number; d: number; loft: HomeLoft }) {
  const { parts, stairs, ramp, colliders } = useMemo(() => loftLayout(w, d, loft), [w, d, loft]);
  return (
    <group name="HomeMezzanine">
      <StyledBatch items={parts} />
      <StyledBatch items={stairs} />
      <LoftFlight ramp={ramp} count={LOFT_STEPS} />
      <RigidBody type="fixed" colliders={false}>
        {colliders.map((collider, i) => (
          <CuboidCollider key={i} {...collider} />
        ))}
      </RigidBody>
      <RigidBody type="fixed" colliders={false} userData={{ homeStairs: true }}>
        <ConvexHullCollider args={[ramp]} friction={0.95} />
      </RigidBody>
    </group>
  );
}
