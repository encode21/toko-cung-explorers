/** @jsxImportSource @/game/jsx */
import { RigidBody, CuboidCollider } from "@react-three/rapier";
import { TackleStall } from "../fishing/TackleStall";
import { TACKLE_COUNTER } from "../fishing/model";
import { IslandGround } from "./IslandGround";
import {
  BAR,
  DECK_Y,
  LOBBY,
  SERIBU_BOATS,
  SERIBU_COUNTER,
  SERIBU_DECKS,
  SERIBU_SEA,
  SX,
  VILLAS,
} from "./model";
import { BeachBar, Lobby, Villa } from "./Resorts";
import { MooredSpeedboat, Speedboat } from "./Speedboat";
import { Scenery } from "./Scenery";

export default function SeribuScene() {
  return (
    <group name="Kepulauan Seribu">
      <IslandGround />
      <MooredSpeedboat location="seribu" />
      {SERIBU_BOATS.map((b) => (
        <group key={b.x} position={[b.x, SERIBU_SEA, b.z]}>
          <Speedboat accent={b.accent} />
          <RigidBody type="fixed" colliders={false}>
            <CuboidCollider args={[1.3, 0.75, 4.1]} position={[0, 0.22, 0]} />
            <CuboidCollider args={[0.85, 0.85, 1.25]} position={[0, 1.72, 0]} />
          </RigidBody>
        </group>
      ))}
      <RigidBody type="fixed" colliders={false}>
        {SERIBU_DECKS.map((d) => (
          <CuboidCollider
            key={d.x + ":" + d.z}
            position={[d.x, DECK_Y - 0.13, d.z]}
            args={[d.width / 2, 0.13, d.depth / 2]}
          />
        ))}
      </RigidBody>
      <group
        position={[SERIBU_COUNTER[0] - TACKLE_COUNTER[0], 0, SERIBU_COUNTER[2] - TACKLE_COUNTER[2]]}
      >
        <TackleStall />
      </group>
      <group position={[SX, DECK_Y, 0]}>
        <Scenery />
        <group position={[LOBBY.x, 0, LOBBY.z]} rotation-y={LOBBY.yaw}>
          <Lobby />
        </group>
        <group position={[BAR.x, 0, BAR.z]} rotation-y={BAR.yaw}>
          <BeachBar />
        </group>
        {VILLAS.map((v) => (
          <group
            key={v.x + ":" + v.z}
            position={[v.x, 0, v.z]}
            rotation-y={v.x < 24 ? Math.PI / 2 : -Math.PI / 2}
          >
            <Villa deluxe={v.deluxe} />
          </group>
        ))}
      </group>
    </group>
  );
}
