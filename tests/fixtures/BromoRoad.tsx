import { Suspense } from "react";
import BromoScene from "@/game/bromo/BromoScene";
import { TollCars } from "@/game/bromo/TollCars";
import { pakisOnly } from "@/game/touring/pakis-world";
import { TouringScene } from "@/game/touring/TouringScene";
import { useGame } from "@/state/game-store";

// Match the split between the pass, the toll lanes and the shared junction in GameCanvas.
export function BromoRoad() {
  const junction = useGame(({ playerPos: [x, , z] }) => pakisOnly(x, z));
  const traffic = useGame(({ playerPos: [x, , z] }) => !pakisOnly(x, z) || x > -8900);
  return (
    <>
      <Suspense fallback={null}>{!junction && <BromoScene />}</Suspense>
      <Suspense fallback={null}>{traffic && <TollCars />}</Suspense>
      <TouringScene />
    </>
  );
}
