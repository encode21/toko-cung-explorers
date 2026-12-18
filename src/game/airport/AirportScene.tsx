/** @jsxImportSource @/game/jsx */
import { Text } from "@react-three/drei";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { Suspense, type ReactNode } from "react";
import { AIRPORT_STAIRS, JET_PARK } from "./model";
import { Piece } from "./Piece";
import { useCharter } from "./charter";
import { JetFilm } from "./JetFilm";

const X = 3000,
  Z = -3000;
/** Pack nodes placed in the world: name, collider, x, z, yaw. */
const PIECES: [string, string, number, number, number][] = [
  ["07.Modulo1", "07.ColliderMod1", X + 200, Z - 90, 0],
  ["07.Modulo2", "Cube.045", X + 200, Z + 40, 0],
  ["02.ControlTower", "02.Collider", X + 270, Z + 170, 0],
  ["04.Hangar", "04.Collider", X + 120, Z + 330, 0],
  ["19.Firetruck", "19.Collider", X + 40, Z + 120, 0.6],
  ["20.PassengerBus", "20.Collider", X + 20, Z - 60, 0.2],
  ["21.1.BaggageTruck", "21.1.Collider", X + 80, Z - 120, 0],
  ["06.Tunnel", "06.Collider", X + 120, Z - 190, 0],
];

function Ground({ children }: { children?: ReactNode }) {
  return (
    <>
      <mesh position={[X, -0.5, Z]} rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[1200, 1400]} />
        <meshStandardMaterial color="#6e8f58" roughness={1} />
      </mesh>
      <mesh position={[X + 30, 0, Z]} rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[260, 560]} />
        <meshStandardMaterial
          color="#a4a6a8"
          roughness={0.95}
          polygonOffset
          polygonOffsetUnits={-2}
        />
      </mesh>
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[600, 5, 700]} position={[X, -5, Z]} />
        {[-1, 1].map((s) => (
          <group key={s}>
            <CuboidCollider args={[1, 100, 700]} position={[X + s * 601, 0, Z]} />
            <CuboidCollider args={[600, 100, 1]} position={[X, 0, Z + s * 701]} />
          </group>
        ))}
      </RigidBody>
      {children}
    </>
  );
}

/** The lane that takes cars back to Jakarta, and the sign above it. */
function ExitGate() {
  return (
    <group position={[2940, 0, -3050]}>
      {[-6, 6].map((z) => (
        <mesh key={z} position={[0, 3, z]} castShadow>
          <boxGeometry args={[0.6, 6, 0.6]} />
          <meshStandardMaterial color="#e5dfca" />
        </mesh>
      ))}
      <mesh position={[0, 6.4, 0]}>
        <boxGeometry args={[0.5, 1.8, 14]} />
        <meshStandardMaterial color="#164873" />
      </mesh>
      <Text position={[-0.3, 6.4, 0]} rotation-y={-Math.PI / 2} fontSize={0.7} color="white">
        KELUAR · KE JAKARTA
      </Text>
    </group>
  );
}

export default function AirportScene() {
  const film = useCharter((s) => !!s.film);
  return (
    <group name="Bandara">
      <Ground />
      <Suspense fallback={null}>
        <group>
          <mesh position={[X - 180, -0.44, Z]} rotation-x={-Math.PI / 2}>
            <planeGeometry args={[40, 1100]} />
            <meshStandardMaterial color="#2d2c2b" roughness={1} />
          </mesh>
          {[0, 1, 2, 3].map((k) => (
            <Piece
              key={k}
              name="LandingTrack1Straight"
              at={[X - 180, Z - 404 + k * 269]}
              y={-0.43}
              solid={false}
            />
          ))}
          <Piece
            name="18.4.Airplane"
            collider="18.4.Collider"
            at={[JET_PARK[0], JET_PARK[1]]}
            yaw={JET_PARK[2]}
            hide={film}
          />
          <Piece
            name="03.AirplaneStairs"
            collider="03.Collider"
            at={[AIRPORT_STAIRS[0], AIRPORT_STAIRS[2] + 6]}
          />
          {PIECES.map(([name, collider, x, z, yaw]) => (
            <Piece key={name} name={name} collider={collider} at={[x, z]} yaw={yaw} />
          ))}
        </group>
      </Suspense>
      <ExitGate />
      <JetFilm />
    </group>
  );
}
