/** @jsxImportSource @/game/jsx */
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { JetSkiHull } from "./JetSkiMount";
import { EntryRing } from "../home/EntryRing";
import { JET_SKI_PIER_Z, skiAt, useJetSki } from "./jet-ski-ride";
import { jetSkiTrim } from "./jet-ski-motion";
import { DECK_Y } from "./model";
import { JetSkiWake } from "./JetSkiWake";
export function JetSkis() {
  const { ride, parked } = useJetSki();
  return (
    <>
      {ride && <JetSkiWake pose={ride.pose} />}
      {([0, 1] as const).map((index) => {
        if (ride?.index === index) return null;
        const { x, z, yaw } = skiAt(index, parked);
        const { y, pitch, roll } = jetSkiTrim({ x, z, yaw });
        const docked = parked?.index !== index;
        return (
          <group key={index}>
            {docked && !ride && (
              <EntryRing
                position={[x, DECK_Y, JET_SKI_PIER_Z]}
                groundY={DECK_Y}
                label="Jet ski"
                labelMinCameraDistance={4}
              />
            )}
            <RigidBody
              key={docked ? "dock" : "water"}
              type="fixed"
              colliders={false}
              position={[x, y, z]}
              rotation={[pitch, yaw, roll, "YXZ"]}
            >
              <JetSkiHull index={index} />
              <CuboidCollider args={[0.635, 0.245, 1.265]} position={[0, 0.1, -0.38]} />
              <CuboidCollider args={[0.354, 0.27, 0.38]} position={[0, 0.2, 1.23]} />
              <CuboidCollider args={[0.255, 0.186, 0.81]} position={[0, 0.51, -0.57]} />
              <CuboidCollider args={[0.42, 0.247, 0.42]} position={[0, 0.57, 0.64]} />
            </RigidBody>
          </group>
        );
      })}
    </>
  );
}
