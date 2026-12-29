/** @jsxImportSource @/game/jsx */
import { DirectionSigns } from "./DirectionSigns";
import { citySigns } from "./road-signs";

export function RoadEndSigns() {
  return (
    <group name="RoadEndSigns">
      <DirectionSigns sites={citySigns} />
    </group>
  );
}
