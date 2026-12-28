/** @jsxImportSource @/game/jsx */
import { RigidBody, CuboidCollider } from "@react-three/rapier";
import { TackleStall } from "../fishing/TackleStall";
import { TACKLE_COUNTER } from "../fishing/model";
import { EntryRing } from "../home/EntryRing";
import { Yacht } from "../mountain/Yacht";
import { SERIBU_YACHT } from "./yacht-dock";
import { JetSkis } from "./JetSkis";
import { IslandPeople } from "./IslandPeople";
import { IslandGround } from "./IslandGround";
import {
  BAR,
  DECK_Y,
  LOBBY,
  SERIBU_BOATS,
  SERIBU_COUNTER,
  SERIBU_DECK_PANELS,
  SERIBU_SEA,
  SX,
  VILLAS,
} from "./model";
import { BeachBar, Lobby, Villa } from "./Resorts";
import { MooredSpeedboat, Speedboat } from "./Speedboat";
import { SuitePool } from "./SuitePool";
import { Scenery } from "./Scenery";

export default function SeribuScene() {
  return (
    <group name="Kepulauan Seribu">
      <IslandGround />
      <IslandPeople />
      <SuitePool />
      <Yacht location="seribu" />
      <JetSkis />
      <EntryRing
        position={[...SERIBU_YACHT.boarding]}
        groundY={DECK_Y}
        labelMinCameraDistance={4}
        label="Yacht ke Jakarta · Gratis"
      />
      <MooredSpeedboat location="seribu" />
      {SERIBU_BOATS.map((b) => (
        <group key={b.x} position={[b.x, SERIBU_SEA, b.z]}>
          <Speedboat accent={b.accent} moored />
        </group>
      ))}
      <RigidBody type="fixed" colliders={false}>
        {SERIBU_DECK_PANELS.map((d) => (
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
