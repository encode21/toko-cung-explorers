/** @jsxImportSource @/game/jsx */
import { CuboidCollider, ConeCollider } from "@react-three/rapier";
import { CivicBuilding } from "./CivicBuilding";
import { CATHEDRAL, CATHEDRAL_TERRACE } from "./civic-layout";

export function Cathedral() {
  return (
    <CivicBuilding
      name="GerejaKatedral"
      asset="katedral"
      site={CATHEDRAL}
      terrace={CATHEDRAL_TERRACE}
    >
      <CuboidCollider args={[6.75, 3.4, 8.7]} position={[0, 3.4, -2.3]} />
      <CuboidCollider args={[4.5, 5.6, 10.75]} position={[0, 5.6, -0.25]} />
      {[-1, 1].map((side) => (
        <group key={side}>
          <CuboidCollider args={[1.9, 7.8, 2.3]} position={[side * 5.5, 7.8, 8.7]} />
          <ConeCollider args={[6.9, 2.24]} position={[side * 5.5, 22.4, 8.7]} />
          <CuboidCollider args={[2.5, 0.3, 0.75]} position={[side * 8.95, 0.3, 12.85]} />
          <CuboidCollider
            args={[3.43, 0.16, 11]}
            position={[side * 2.34, 13.45, 0]}
            rotation={[0, 0, -side * 0.815]}
          />
        </group>
      ))}
    </CivicBuilding>
  );
}
