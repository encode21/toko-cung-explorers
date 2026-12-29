import { MinigameArena } from "@/game/minigames/MinigameArena";
import { IncidentScene } from "@/game/incidents/IncidentScene";
import { GroundShadows } from "./GroundShadows";
import { PlayerVehicles } from "@/game/vehicles/PlayerVehicles";
import { DeliveryVehicles } from "@/game/delivery/DeliveryVehicles";
import { Districts } from "./Districts";
/** @jsxImportSource @/game/jsx */
import { DeliveryTruck } from "@/game/missions/DeliveryTruck";
import { Jakarta, PlayAreaWalls } from "./JakartaScene";
import { BeachGround } from "@/game/swimming/BeachGround";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { ReferenceNeighbor } from "./ReferenceNeighbors";
import { NEIGHBOR_SKINS } from "./neighbor-skins";
import { BuildingLot } from "./BuildingLot";
import { Cathedral } from "./Cathedral";
import { CityHall } from "./CityHall";
import { CoastalParking } from "./CoastalParking";
import { RangeCull } from "./RangeCull";
import { CONSTRAINED } from "../engine/quality";
import { MorningExerciseInstructor } from "@/game/town-events/MorningExerciseInstructor";
import { Mosque } from "./Mosque";
import { HiddenIndoors } from "./HiddenIndoors";
import { StreetFurniture } from "./props/StreetFurniture";
import { CityAdvertising } from "./CityAdvertising";
import { CityGrass } from "./CityGrass";
import { CommercialFrontage } from "./props/CommercialFrontage";
import { RoadEndSigns } from "./RoadEndSigns";
import { CrossingSignals } from "./CrossingSignals";
import { RoadNetwork } from "./RoadNetwork";
import { BUILDING_LOTS, validateLots } from "./outdoor-layout";
import { TrafficSystem } from "@/game/traffic/TrafficSystem";
import { NIAGA_LOT, SHOWROOM_LOT } from "@/game/showroom/layout";

const lotErrors = validateLots();
if (import.meta.env.DEV && lotErrors.length) console.warn("Invalid outdoor lots", lotErrors);

/** Intentional neighborhood: every visible building is a validated lot around a shared road plan. */
export function OutdoorNeighborhood() {
  const lots = BUILDING_LOTS.filter(
    (lot) =>
      !lot.district &&
      lot.id !== "toko-cung" &&
      lot.id !== "partner-4" &&
      lot.id !== "partner-3" &&
      lot.id !== SHOWROOM_LOT.id &&
      lot.id !== NIAGA_LOT.id &&
      lot.id !== "cathedral" &&
      lot.id !== "city-hall",
  );
  return (
    <>
      {/* Ground and roads stay visible through the store's front glass. */}
      <CityGrass />
      <RoadNetwork />
      <HiddenIndoors>
        <CrossingSignals />
        <BeachGround />
        <Jakarta />
        <Districts />
        <RoadEndSigns />
        <StreetFurniture />
        <CityAdvertising />
        {lots.map((lot) =>
          NEIGHBOR_SKINS[lot.id] ? (
            <ReferenceNeighbor key={lot.id} lot={lot} />
          ) : (
            <BuildingLot key={lot.id} lot={lot} />
          ),
        )}
        <CommercialFrontage />
        <Mosque />
        <Cathedral />
        <CityHall />
        <RangeCull x={84} z={102} range={CONSTRAINED ? 65 : Infinity}>
          <CoastalParking />
        </RangeCull>
        <MorningExerciseInstructor />
        <TrafficSystem />
        <IncidentScene />
        <PlayerVehicles />
        <DeliveryVehicles />
        <MinigameArena />
        <DeliveryTruck />
        <GroundShadows />
      </HiddenIndoors>
      <PlayAreaWalls />
    </>
  );
}
