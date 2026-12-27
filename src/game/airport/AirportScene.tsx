/** @jsxImportSource @/game/jsx */
import { TollGate } from "../bromo/TollGate";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { Suspense } from "react";
import { JET_PARK, RUNWAY } from "./model";
import { Piece } from "./Piece";
import { useCharter } from "./charter";
import { SoekarnoHatta } from "./SoekarnoHatta";
import { Apron } from "./Apron";
import { slabMaterial } from "../world/slab-material";
import { AircraftBeacon } from "./AircraftBeacon";
import { Model } from "../world/Model";
import { JetFilm } from "./JetFilm";
import { Boarding, Cabin } from "./Boarding";

const concrete = slabMaterial("#aaa9a3", 5);
const asphalt = slabMaterial("#545b61", 10);
const X = 3000,
  Z = -3000;

function Ground() {
  return (
    <>
      <mesh position={[X, -0.035, Z]} rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[3200, 3600]} />
        <meshStandardMaterial color="#6e8f58" roughness={1} />
      </mesh>
      {(
        [
          [3000, -3040, 160, 36],
          [3108, -3010, 56, 160],
          [3305, -2582, 46, 236],
          [3367.75, -2490, 79.5, 48],
        ] as const
      ).map(([x, z, w, d]) => (
        <mesh
          key={x}
          position={[x, 0, z]}
          rotation-x={-Math.PI / 2}
          receiveShadow
          material={asphalt}
        >
          <planeGeometry args={[w, d]} />
        </mesh>
      ))}
      {(
        [
          [3164.5, -2990, 57, 264],
          [3264, -2985, 142, 570],
          [3120, -2670, 160, 106],
          [3160.5, -3129, 65, 8],
          [3132, -3107.5, 8, 35],
        ] as const
      ).map(([x, z, w, d]) => (
        <mesh
          key={x}
          position={[x, 0, z]}
          rotation-x={-Math.PI / 2}
          receiveShadow
          material={concrete}
        >
          <planeGeometry args={[w, d]} />
        </mesh>
      ))}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[600, 5, 700]} position={[X, -5, Z]} />
        {[-1, 1].map((s) => (
          <group key={s}>
            <CuboidCollider args={[1, 100, 700]} position={[X + s * 601, 0, Z]} />
            <CuboidCollider args={[600, 100, 1]} position={[X, 0, Z + s * 701]} />
          </group>
        ))}
      </RigidBody>
    </>
  );
}

export default function AirportScene() {
  const film = useCharter((s) => !!s.film);
  const cabin = useCharter((s) => s.cabin);
  const parked = !film && !cabin;
  return (
    <group name="Bandara">
      <Ground />
      <Apron parked={parked} />
      <Suspense fallback={null}>
        <SoekarnoHatta />
        <group visible={!cabin}>
          <Boarding film={film} />
        </group>
        <Model url="/assets/airport/Runway.glb" position={[RUNWAY, 0, -3000]} groundAlign={false} />
        {parked && (
          <group position={[JET_PARK[0], 0, JET_PARK[1]]} rotation-y={JET_PARK[2]}>
            <Model url="/assets/airport/CungAir.glb" groundAlign={false} />
            <AircraftBeacon />
            <RigidBody type="fixed" colliders={false}>
              <CuboidCollider position={[0, 3.55, 0]} args={[15.8, 1.68, 1.83]} />
              {[-1, 1].map((s) => (
                <CuboidCollider key={s} position={[1, 1.64, s * 5.55]} args={[2, 1.24, 1.2]} />
              ))}
            </RigidBody>
          </group>
        )}
      </Suspense>
      <Suspense fallback={null}>
        <Piece name="19.Firetruck" collider="19.Collider" at={[3240, -3070]} yaw={0.6} />
        <Piece name="20.PassengerBus" collider="20.Collider" at={[3224, -2918]} yaw={0.2} />
        <Piece name="21.1.BaggageTruck" collider="21.1.Collider" at={[3240, -3030]} />
      </Suspense>
      {cabin && (
        <Suspense fallback={null}>
          <Cabin />
        </Suspense>
      )}
      <TollGate booth="airport" />
      <JetFilm />
    </group>
  );
}
