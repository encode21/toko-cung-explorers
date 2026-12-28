/** @jsxImportSource @/game/jsx */
import { RigidBody, CylinderCollider } from "@react-three/rapier";
import {
  IcosahedronGeometry,
  BufferGeometry,
  Float32BufferAttribute,
  DoubleSide,
  MeshStandardMaterial,
} from "three";
import { OutdoorBatch } from "../world/OutdoorBatch";
import { trees, trunks, fruit, crowns, reef } from "./foliage";

// Folded blade with alternating cuts. One shared mesh also serves as low beach foliage.
function blade() {
  const v: number[] = [];
  for (let i = 0; i < 12; i++) {
    const u = i / 11;
    const ridge = 1.03 * u - 1.32 * u * u;
    const w = 0.172 * Math.sin(Math.PI * u) ** 0.68 * (i === 4 || i === 7 || i === 9 ? 0.28 : 1);
    for (const side of [-1, 0, 1])
      v.push(side * w, ridge - Math.abs(side * w) * 0.72, u + Math.abs(side * w) * 0.24);
  }
  const g = new BufferGeometry(),
    indices: number[] = [];
  for (let i = 0; i < 33; i += 3)
    indices.push(i, i + 3, i + 1, i + 1, i + 3, i + 4, i + 1, i + 4, i + 2, i + 2, i + 4, i + 5);
  g.setAttribute("position", new Float32BufferAttribute(v, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
const pebble = new IcosahedronGeometry(0.5, 0);
const leaf = blade(),
  wax = new MeshStandardMaterial({ side: DoubleSide, roughness: 0.76 });
export function Palms() {
  return (
    <>
      <OutdoorBatch items={trunks} shape="round" />
      <OutdoorBatch items={fruit} geometry={pebble} shadows={false} />
      <OutdoorBatch items={crowns} geometry={leaf} material={wax} />
      <OutdoorBatch items={reef} geometry={pebble} shadows={false} />
      <RigidBody type="fixed" colliders={false}>
        {trees.map(([x, z]) => (
          <CylinderCollider key={x + ":" + z} args={[1.3, 0.23]} position={[x, 1.3, z]} />
        ))}
      </RigidBody>
    </>
  );
}
