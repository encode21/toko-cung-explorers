/** @jsxImportSource @/game/jsx */
import { createRef } from "react";
import type { PointLight } from "three";

export const fireLight = createRef<PointLight>();
export const playerCampLight = createRef<PointLight>();

// Mounted from Malang to Bromo, dark until a camp uses them. Changing the light count
// recompiles every lit shader, which froze the drive back to Pakis for 260 ms.
export function CampLights() {
  return (
    <>
      <pointLight ref={fireLight} color="#ffab4b" distance={16} intensity={0} />
      <pointLight ref={playerCampLight} color="#ffad54" distance={9} intensity={0} />
    </>
  );
}
