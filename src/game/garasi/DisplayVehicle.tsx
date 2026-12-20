/** @jsxImportSource @/game/jsx */
import { useMemo } from "react";
import { isGlbCar } from "@/game/assets/cars/car";
import type { WheelSetup } from "@/game/assets/cars/rims";
import type { VehicleKind } from "@/game/vehicles/definitions";
import { hasMotorcycleBody } from "@/game/vehicles/motorcycles";
import { carBlueprint } from "@/game/vehicles/blueprints";
import { VehiclePlates } from "@/game/assets/VehiclePlates";
import { GlbCar } from "@/game/assets/cars/GlbCar";
import { MotorcycleBody } from "@/game/assets/MotorcycleBody";
import { VehicleBatch } from "@/game/assets/cars/VehicleBatch";
import { vehicleParts } from "@/game/assets/vehicles";

/** The showroom, Garasi preview and walk-in garage share the exact same static model. */
export function DisplayVehicle({
  model,
  color,
  stockColor,
  setup,
  fallback = false,
}: {
  model: VehicleKind;
  color: string;
  stockColor?: string | undefined;
  setup: WheelSetup | undefined;
  fallback?: boolean;
}) {
  const blueprint = carBlueprint(model);
  const parts = useMemo(
    () => (fallback || !isGlbCar(model) ? vehicleParts(model, color, false, true) : []),
    [model, color, fallback],
  );
  return (
    <>
      {!fallback && isGlbCar(model) ? (
        <GlbCar model={model} color={color} stockColor={stockColor} setup={setup} />
      ) : (
        <VehicleBatch items={parts} glossy={!!blueprint} setup={setup} />
      )}
      {!fallback && hasMotorcycleBody(model) && (
        <MotorcycleBody setup={setup} model={model} color={color} glossy />
      )}
      {blueprint && !isGlbCar(model) && <VehiclePlates model={blueprint} />}
    </>
  );
}
