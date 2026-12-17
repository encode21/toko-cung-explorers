/** @jsxImportSource @/game/jsx */
import { CuboidCollider } from "@react-three/rapier";
import { CivicBuilding } from "./CivicBuilding";
import { CITY_HALL, CITY_HALL_TERRACE } from "./civic-layout";

export function CityHall() {
  return (
    <CivicBuilding
      name="KantorWaliKota"
      asset="wali-kota"
      site={CITY_HALL}
      terrace={CITY_HALL_TERRACE}
    >
      <CuboidCollider args={[11, 4, 7]} position={[0, 4, 0]} />
      <CuboidCollider args={[8, 8, 5.5]} position={[0, 16, -1]} />
      <CuboidCollider args={[4, 1, 5.5]} position={[0, 25, -1]} />
      <CuboidCollider args={[11.35, 0.3, 1.9]} position={[0, 6.2, 7.6]} />
      {[-8, -4, 4, 8].map((x) => (
        <CuboidCollider key={x} args={[0.28, 3, 0.9]} position={[x, 3, 8.1]} />
      ))}
      {[-8, 8].map((x) => (
        <CuboidCollider key={x} args={[2.1, 1.4, 2.1]} position={[x, 9.4, 3.6]} />
      ))}
      {[-9, 9].map((x) => (
        <CuboidCollider key={x} args={[1.6, 0.3, 0.75]} position={[x, 0.3, 11]} />
      ))}
      <CuboidCollider args={[0.12, 4.25, 0.12]} position={[5.5, 4.25, 11]} />
    </CivicBuilding>
  );
}
