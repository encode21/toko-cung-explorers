/** @jsxImportSource @/game/jsx */
import { useFrame } from "@react-three/fiber";
import { useEffect } from "react";
import { BuildingEntryRing } from "../home/EntryRing";
import { canStartShowroomWalk, startShowroomWalk } from "../showroom/passage";
import { useGame } from "@/state/game-store";
import { remoteStates } from "@/net/net-store";
import { PET_PASSAGE, doorOpen } from "./layout";

export function PetEntrance({ exit = false }: { exit?: boolean }) {
  const direction = exit ? "exit" : "enter";
  const { marker } = PET_PASSAGE[exit ? "exit" : "entry"];
  useEffect(
    () => () => {
      doorOpen[direction] = false;
    },
    [direction],
  );
  useFrame(() => {
    const near = (x: number, y: number, z: number) =>
      Math.abs(y - marker[1]) < 1.6 &&
      (exit
        ? Math.abs(x - marker[0]) < 2.6 && Math.abs(z - marker[2]) < 2.7
        : x < -21 && x > -25.4 && Math.abs(z - marker[2]) < 2.55);
    doorOpen[direction] = near(...useGame.getState().playerPos);
    if (!doorOpen[direction])
      for (const peer of remoteStates.values()) {
        if (near(peer.x, peer.y, peer.z)) {
          doorOpen[direction] = true;
          break;
        }
      }
  });
  return (
    <BuildingEntryRing
      hasAction
      label={exit ? "Keluar ke kota" : "Masuk Cung Pet House"}
      position={marker}
      groundY={marker[1] - 0.83}
      canEnter={() => canStartShowroomWalk(direction, PET_PASSAGE)}
      onEnter={() => startShowroomWalk(direction, PET_PASSAGE)}
    />
  );
}
