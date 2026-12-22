/** @jsxImportSource @/game/jsx */
import { useMemo } from "react";
import { isGlbCar, type Lamps } from "@/game/assets/cars/car";
import type { WheelSetup } from "@/game/assets/cars/rims";
import type { VehicleKind } from "@/game/vehicles/definitions";
import type { VehicleTuning } from "@/game/vehicles/tuning";
import { hasMotorcycleBody } from "@/game/vehicles/motorcycles";
import { carBlueprint } from "@/game/vehicles/blueprints";
import { VehiclePlates } from "@/game/assets/VehiclePlates";
import { GlbCar, type AnimateCar } from "@/game/assets/cars/GlbCar";
import { MotorcycleBody } from "@/game/assets/MotorcycleBody";
import { VehicleBatch } from "@/game/assets/cars/VehicleBatch";
import { vehicleParts } from "@/game/assets/vehicles";

/** The showroom, Garasi preview and walk-in garage share the exact same model. */
export function DisplayVehicle({
  model,
  color,
  stockColor,
  setup,
  tuning,
  motion,
  fallback = false,
}: {
  model: VehicleKind;
  color: string;
  stockColor?: string | undefined;
  setup: WheelSetup | undefined;
  tuning?: VehicleTuning | null | undefined;
  motion?: { animate: AnimateCar; lamps: Lamps };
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
        <GlbCar {...motion} model={model} color={color} stockColor={stockColor} setup={setup} />
      ) : (
        <VehicleBatch animate={motion?.animate} items={parts} glossy={!!blueprint} setup={setup} />
      )}
      {!fallback && hasMotorcycleBody(model) && (
        <MotorcycleBody
          {...(motion && { animate: motion.animate, lights: motion.lamps })}
          setup={setup}
          model={model}
          color={color}
          glossy
        />
      )}
      {!fallback && (
        <VehiclePlates
          model={model}
          tuning={tuning}
          blueprint={isGlbCar(model) ? undefined : blueprint}
        />
      )}
    </>
  );
}
