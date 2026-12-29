/** @jsxImportSource @/game/jsx */
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import { MathUtils, type Group } from "three";
import { useGame } from "@/state/game-store";
import { useTravelScene } from "@/ui/hud/travel-loader";
import { startBuildingWalk } from "../interactions/building-walk";
import { BuildingEntryRing } from "../home/EntryRing";
import { reducedMotion } from "../vehicles/visual";
import { OutdoorBatch } from "../world/OutdoorBatch";
import { useCinemaIntro } from "./cinema-intro";
import { part } from "./fronts";
import type { Hall } from "./layout";

const aluminium = "#dce2dc";
const frame = [
  ...[-2.4, 2.4].map((x) => part(x, 1.565, 0, 0.085, 3.13, 0.078, aluminium)),
  ...[0.065, 3.09].map((y) => part(0, y, 0, 4.87, 0.08, 0.085, aluminium)),
];
const rail = [
  part(0, 1.565, 0, 0.054, 3.04, 0.06, aluminium),
  part(0.075, 1.27, 0.063, 0.052, 0.62, 0.095, "#bc9155"),
];

export function HallDoor({ hall, exit = false }: { hall: Hall; exit?: boolean }) {
  const { block: b, facing } = hall;
  const marker = exit ? hall.exitMarker : hall.entryMarker;
  const height = hall.kind === "cinema" ? (exit ? 3.75 : 3.14) : 4.2;
  const z = b.z + facing * (b.d / 2 + (exit ? -0.335 : 0.025));
  const slider = useRef<Group>(null);
  useFrame((_, dt) => {
    const doors = slider.current;
    if (!doors || !doors.parent?.parent?.visible) return;
    const [px, py, pz] = useGame.getState().playerPos;
    const near = Math.abs(px - b.x) < 3.2 && Math.abs(pz - z) < 4.25 && py < 4;
    const open = near ? 2.23 : 0.032;
    for (const leaf of doors.children) {
      const target = Math.sign(leaf.position.x) * open;
      leaf.position.x = reducedMotion() ? target : MathUtils.damp(leaf.position.x, target, 12, dt);
    }
  });
  const label = (exit ? "Keluar " : "Masuk ") + hall.label;
  function canEnter() {
    const scene = useTravelScene.getState().mounted;
    return (
      !useGame.getState().inside &&
      !useCinemaIntro.getState().active &&
      (exit ? !!scene?.key.endsWith("/hall/" + hall.kind) : scene?.art === "kota")
    );
  }
  function enter() {
    startBuildingWalk(
      exit ? hall.exitWalkTo : hall.entryWalkTo,
      () => {
        const game = useGame.getState();
        if (game.waypoint === hall.id) game.setWaypoint(null);
        game.requestTeleport(exit ? hall.cityReturn : hall.roomSpawn);
      },
      canEnter,
    );
  }
  return (
    <>
      <group position={[b.x, 0, z]} rotation-y={(exit ? -facing : facing) === 1 ? 0 : Math.PI}>
        <mesh position-y={height / 2}>
          <planeGeometry args={[4.9, height]} />
          <meshBasicMaterial color="#fffaf2" toneMapped={false} fog={false} />
        </mesh>
        <group position-z={0.06} scale-y={height / 3.14}>
          <OutdoorBatch items={frame} shadows={false} />
          <group ref={slider}>
            {[-1, 1].map((side) => (
              <group key={side} position-x={side * 0.032} scale-x={side}>
                <OutdoorBatch items={rail} shadows={false} />
              </group>
            ))}
          </group>
        </group>
      </group>
      <BuildingEntryRing
        labelHeight={2.65}
        labelMinCameraDistance={3.25}
        hideGlowWithLabel
        label={label}
        position={marker}
        groundY={exit ? 0.025 : 0.055}
        canEnter={canEnter}
        onEnter={enter}
      />
    </>
  );
}
