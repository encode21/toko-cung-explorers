/** @jsxImportSource @/game/jsx */
import { Text } from "@react-three/drei";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { StyledGeometry } from "@/game/assets/StyledBatch";
import { TimedEmission } from "@/game/time/TimedFixtures";
import { CONCERT_BOOTHS } from "./concert-booths";

export function ConcertBooths({ serveDrink }: { serveDrink: (x: number) => void }) {
  return (
    <>
      {CONCERT_BOOTHS.map(({ x, label, body, signs, bulbs }) => {
        const serve = () => serveDrink(x);
        return (
          <group
            key={label}
            position={[x, 0.07, -1]}
            userData={{ worldTap: serve }}
            onClick={(event) => {
              event.stopPropagation();
              serve();
            }}
          >
            <mesh castShadow receiveShadow>
              <StyledGeometry items={body} />
              <meshStandardMaterial vertexColors roughness={0.82} />
            </mesh>
            <mesh>
              <StyledGeometry items={signs} />
              <meshBasicMaterial vertexColors toneMapped={false} />
            </mesh>
            <mesh>
              <StyledGeometry items={bulbs} />
              <TimedEmission circuit="street" />
            </mesh>
            <Text
              position={[0.265, 2.98, 1.31]}
              fontSize={0.246}
              fontWeight={900}
              letterSpacing={0.03}
              color="#fff2cc"
              strokeWidth={0.006}
              strokeColor="#fff2cc"
            >
              {label.toUpperCase()}
            </Text>
            <Text
              name={`vendor-${x}`}
              position={[0, 0.485, 1.025]}
              fontSize={0.169}
              color="#fff5d6"
            >
              Es jeruk gratis
            </Text>
            <RigidBody type="fixed" colliders={false}>
              <CuboidCollider args={[1.97, 0.5, 0.99]} position={[0, 0.49, 0]} />
            </RigidBody>
          </group>
        );
      })}
    </>
  );
}
