/** @jsxImportSource @/game/jsx */
import { OutdoorBatch } from "@/game/world/OutdoorBatch";
import { slab } from "./parts";

export function Basketball() {
  return (
    <group rotation={[0.22, 0.24, -0.55]}>
      <mesh castShadow>
        <sphereGeometry args={[0.155, 24, 18]} />
        <meshStandardMaterial color="#ff7326" roughness={0.81} />
      </mesh>
      {[0, Math.PI / 2].map((angle) => (
        <mesh key={angle} rotation={[Math.PI / 2 - angle, angle, 0]}>
          <torusGeometry args={[0.154, 0.005, 5, 36]} />
          <meshStandardMaterial color="#522819" />
        </mesh>
      ))}
      {[-1, 1].map((s) => (
        <mesh key={s} position-x={s * 0.102} rotation-y={Math.PI / 2}>
          <torusGeometry args={[0.116, 0.005, 5, 36]} />
          <meshStandardMaterial color="#522819" />
        </mesh>
      ))}
    </group>
  );
}

const navy = "#193656";
const entrance = [
  slab([0, 0.018, 3.75], [8, 0.036, 7.5], "#cdcbc1"),
  slab([0, 0.047, 0.8], [4.3, 0.03, 1.5], navy),
  slab([0, 7.48, 0.28], [7.6, 4.6, 0.38], navy),
  slab([0, 1.73, 0.3], [4.4, 3.46, 0.38], navy),
  ...[-1, 1].flatMap((s) => [
    slab([s * 1.05, 1.72, 0.47], [1.98, 3.16, 0.1], "#6795aa"),
    slab([s * 1.05, 1.5, 0.54], [1.99, 0.08, 0.05], "#e0f2ed"),
    slab([s * 0.19, 1.46, 0.63], [0.07, 0.94, 0.11], "#ffdaa5"),
    slab([s * 2.27, 1.72, 0.44], [0.14, 3.44, 0.32], "#f47536"),
    slab([s * 6, 1.7, 0.4], [6.75, 3.4, 0.14], navy),
    slab([s * 3.8, 7.48, 0.5], [0.15, 4.6, 0.1], "#ffb859"),
    ...["#05acce", "#fff5dc", "#ff7026"].flatMap((color, i) =>
      [-1, 1].map((half) => ({
        ...slab([s * (4.42 + i * 1.45), 1.7 + half * 0.55, 0.53], [0.58, 1.53, 0.06], color),
        rz: -s * half * 0.74,
      })),
    ),
  ]),
];
export function BasketballEntrance() {
  return (
    <>
      <OutdoorBatch items={entrance} shadows={false} />
      <group position={[0, 7.48, 1.16]} scale={11}>
        <Basketball />
      </group>
    </>
  );
}
