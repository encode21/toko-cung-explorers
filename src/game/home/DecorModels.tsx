/** @jsxImportSource @/game/jsx */
import { StyledBatch } from "@/game/assets/StyledBatch";
import type { AssetPart } from "@/game/assets/parts";
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Group } from "three";
import { Partition } from "./Partition";
import { HomeDoor } from "./HomeDoor";
import { HomeWindow } from "./HomeWindow";
import { homeItem } from "./design";
import { FurnitureModel } from "./FurnitureModel";
import { petModels } from "./pet-models";
import { Aquarium } from "./Aquarium";
import { Stand } from "./Stand";
import { Bed } from "./Bed";
import { bedModels } from "./bed-parts";
import { Plant } from "./Plant";
import { plantModels } from "./plant-models";
import { Rug } from "./Rug";
import { rugPatterns } from "./rug-patterns";
import { lampFixtures } from "./lamp-parts";
import { coffeeTable, decorParts, fanBlades } from "./decor-parts";

// A small piece can be part of the silhouette of a light, such as a crescent,
// a neon tube or a mirror tile. Keep those parts in furnished rooms too.
function simplifiedParts(parts: AssetPart[], keepSmall: boolean): AssetPart[] {
  return parts
    .filter((part) => keepSmall || Math.max(...part.s) > 0.1)
    .map((part) =>
      part.shape === "coach" || part.shape === "bevel" ? { ...part, shape: "box" } : part,
    );
}
const simplified = Object.fromEntries(
  Object.entries(decorParts).map(([id, parts]) => [id, simplifiedParts(parts, !!lampFixtures[id])]),
);
const simpleHousings = Object.fromEntries(
  Object.entries(lampFixtures).map(([id, fixture]) => [id, simplifiedParts(fixture.body, true)]),
);

function Rotor() {
  const rotor = useRef<Group>(null);
  useFrame((_, dt) => {
    if (rotor.current) rotor.current.rotation.z -= Math.min(dt, 0.06) * 12;
  });
  return (
    <group name="HomeFanRotor" ref={rotor}>
      <StyledBatch items={fanBlades} />
    </group>
  );
}

export function DecorModel({
  itemId,
  lowDetail = false,
  powered = false,
  occupied = false,
}: {
  itemId: string;
  lowDetail?: boolean;
  powered?: boolean;
  occupied?: boolean;
}) {
  const item = homeItem(itemId);
  if (item?.section === "partitions") return <Partition itemId={itemId} />;
  if (item?.section === "openings")
    return item.doorWidth ? <HomeDoor itemId={itemId} /> : <HomeWindow itemId={itemId} />;
  if (item?.aquarium) return <Aquarium item={item} />;
  if (item?.stand) return <Stand itemId={itemId} powered={powered} />;
  const pet = petModels[itemId];
  if (pet) return <FurnitureModel model={pet} />;
  const bed = bedModels[itemId];
  if (bed) return <Bed model={bed} top={item!.sleepHeight!} />;
  const plant = plantModels[itemId];
  if (plant) return <Plant itemId={itemId} model={plant} />;
  const pattern = rugPatterns[itemId];
  if (pattern) return <Rug itemId={itemId} pattern={pattern} />;
  const fixture = powered ? lampFixtures[itemId] : undefined;
  const parts = fixture
    ? lowDetail
      ? simpleHousings[itemId]
      : fixture.body
    : itemId === "coffee" && occupied
      ? coffeeTable
      : (lowDetail ? simplified : decorParts)[itemId];
  return parts ? (
    <>
      <StyledBatch items={parts} />
      {itemId === "fan" && (
        <group position={[0, 1, 0.126]}>
          {powered ? <Rotor /> : <StyledBatch items={fanBlades} />}
        </group>
      )}
    </>
  ) : null;
}
