/** @jsxImportSource @/game/jsx */
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import type { GangData, GangHouse } from "@/game/gang/model";
import { useGame } from "@/state/game-store";
import { Garden } from "./Garden";
import { rearHeight, rearWidth, windowOffset } from "./homestead";
import { HomeGarage } from "@/game/garasi/HomeGarage";
import { hasGarage } from "@/game/garasi/home-bay";
import { houseLevel, nearestPlot } from "./model";
import { useKebun } from "./store";
import { plantMaterial, windowFlowers } from "./plant-geometry";

const planters = [windowFlowers(false), windowFlowers(true)];

function MyGarden({ data, level }: { data: GangData; level: number }) {
  const snapshot = useKebun((s) => s.data);
  const now = useKebun((s) => s.now);
  const selected = useGame((s) => nearestPlot(data, s.playerPos, snapshot)?.index ?? null);
  return (
    <Garden
      level={snapshot?.level ?? level}
      catalog={snapshot?.catalog ?? []}
      plots={snapshot?.plots ?? []}
      now={now}
      selected={selected}
    />
  );
}

export function Yard({ house, data }: { house: GangHouse; data: GangData }) {
  const level = houseLevel(house);
  const height = rearHeight(level);
  const depth = house.warung?.lot === null && level === 5 ? 4.5 : 5.5;
  const mine = house.mine && data.gang === data.home.gang;
  return (
    <>
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider
          args={[rearWidth(level) / 2, height / 2, depth / 2]}
          position={[0, height / 2, -12 + depth / 2]}
        />
      </RigidBody>
      {planters.map((geometry, i) => (
        <mesh
          key={i}
          name="Bunga jendela"
          geometry={geometry}
          material={plantMaterial}
          userData={{ ignoreCameraCollision: true }}
          raycast={() => null}
          dispose={null}
          rotation-y={Math.PI}
          position={[(i ? 1 : -1) * windowOffset(level), 0.65, -12.46]}
          receiveShadow
        />
      ))}
      {hasGarage(house) && <HomeGarage house={house} data={data} mine={mine} />}
      {mine && <MyGarden level={level} data={data} />}
    </>
  );
}
