/** @jsxImportSource @/game/jsx */
import { useFrame } from "@react-three/fiber";
import { useRef, type ReactNode } from "react";
import type { Group } from "three";
import { turntableStep } from "../vehicles/visual";
import { useWheelSetup } from "../assets/cars/use-wheel-setup";
import { OptionalAsset } from "../engine/OptionalAsset";
import { DisplayVehicle } from "../garasi/DisplayVehicle";
import { VEHICLE_DEFINITIONS } from "../vehicles/definitions";
import type { HomeItem, StandVehicle } from "./design";
import { useHomeDesign } from "./design-store";
import { exhibitFit } from "./stand-vehicles";

function Turntable({ children }: { children: ReactNode }) {
  const pivot = useRef<Group>(null);
  useFrame((_, dt) => {
    // Avoid jumping ahead when the player comes back from a background tab.
    if (pivot.current) pivot.current.rotation.y += turntableStep(Math.min(dt, 0.25));
  });
  return (
    <group ref={pivot} name="StandTurntable">
      {children}
    </group>
  );
}

function Exhibit({ vehicle, item }: { vehicle: StandVehicle; item: HomeItem }) {
  const { model, color, stockColor, tuning } = vehicle;
  const setup = useWheelSetup(model, tuning);
  const { width, length, deck, scale, round } = exhibitFit(item, vehicle);
  const display = (
    <group name={"StandVehicle-" + model} scale={scale} position-y={deck}>
      <mesh rotation-x={-Math.PI / 2} position-y={0.009} scale={[width * 0.53, length * 0.51, 1]}>
        <circleGeometry args={[1, 32]} />
        <meshBasicMaterial color="#131a27" transparent opacity={0.27} depthWrite={false} />
      </mesh>
      <group position-y={setup?.lift ?? 0}>
        <DisplayVehicle
          model={model}
          color={color}
          stockColor={stockColor}
          setup={setup}
          tuning={tuning}
        />
      </group>
    </group>
  );
  return round ? <Turntable>{display}</Turntable> : display;
}

export function StandExhibit({ id, item }: { id: string; item: HomeItem }) {
  const vehicle = useHomeDesign((s) => s.displayVehicles?.[id]);
  if (!vehicle || !Object.hasOwn(VEHICLE_DEFINITIONS, vehicle.model)) return null;
  return (
    <OptionalAsset key={id + ":" + vehicle.model}>
      <Exhibit vehicle={vehicle} item={item} />
    </OptionalAsset>
  );
}
