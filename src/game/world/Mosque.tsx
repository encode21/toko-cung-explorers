/** @jsxImportSource @/game/jsx */
import { BallCollider, CuboidCollider, CylinderCollider, ConeCollider } from "@react-three/rapier";
import { CivicBuilding } from "./CivicBuilding";
import { MOSQUE, MOSQUE_TERRACE, MOSQUE_COLLIDERS } from "./mosque-layout";

export function Mosque() {
  return (
    <CivicBuilding name="MasjidCung" asset="istiqlal" site={MOSQUE} terrace={MOSQUE_TERRACE}>
      {MOSQUE_COLLIDERS.map(({ p, s }, i) => (
        <CuboidCollider key={i} position={p} args={[s[0] / 2, s[1] / 2, s[2] / 2]} />
      ))}
      <BallCollider position={[0, 14, -3.1]} args={[6.6]} />
      <BallCollider position={[0, 5.6, 6]} args={[1.91]} />
      <CylinderCollider position={[-9, 11.9, 8.6]} args={[11.9, 0.96]} />
      <ConeCollider position={[-9, 27.1, 8.6]} args={[3.35, 0.88]} />
    </CivicBuilding>
  );
}
