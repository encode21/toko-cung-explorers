import type { AssetPart } from "@/game/assets/parts";
import type { Fixture } from "./lamp-details";
import { natureLamps } from "./lamp-nature";
import { standingLamps } from "./lamp-standing";
import { stageLamps } from "./lamp-stage";
import { wallLamps } from "./lamp-wall";
import { lanterns } from "./lamp-lanterns";

export const lampFixtures: Readonly<Record<string, Fixture>> = {
  ...natureLamps,
  ...standingLamps,
  ...stageLamps,
  ...wallLamps,
  ...lanterns,
};
export const lampParts: Record<string, AssetPart[]> = Object.fromEntries(
  Object.entries(lampFixtures).map(([id, lamp]) => [id, lamp.parts]),
);
