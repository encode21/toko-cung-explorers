/** @jsxImportSource @/game/jsx */
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { renderedVehicleMotion, rideTelemetry, useVehicleInput } from "../../vehicles/runtime";
import { attachSteeringWheel, COLUMNS } from "./steering-wheel";
import { useSceneTime } from "../../time/scene-time";
import { cabinDisplays } from "./cabin-displays";
import { nsxGauges } from "./nsx-gauges";
import { rx7Gauges } from "./rx7-gauges";
import { r34Gauges } from "./r34-gauges";
import { useDriverHands } from "./use-driver-hands";

type Props =
  | { model: keyof typeof COLUMNS; body: Group; children?: never }
  | { model?: never; body?: never; children: ReactNode };

export function CabinSteering({ model, body, children }: Props) {
  const wheel = useRef<Group>(null);
  const column = model && COLUMNS[model];
  const hands = useDriverHands(column?.radius ?? 0.215);
  const gauges = useRef<((speed: number, rpm: number) => void) | undefined>(undefined);
  useLayoutEffect(() => {
    const r34 = model === "sport" ? r34Gauges(body) : undefined;
    const rx7 = model === "cung-rx7" ? rx7Gauges(body) : undefined;
    const nsx = model === "cung-nsx" ? nsxGauges(body) : undefined;
    const displays = model ? cabinDisplays(body, model) : undefined;
    gauges.current = displays
      ? (speed, rpm) => {
          const { currentTime, timeOfDay } = useSceneTime.getState();
          displays.update(
            speed,
            rpm,
            rideTelemetry.gear,
            currentTime,
            timeOfDay === "NIGHT" || timeOfDay === "EVENING",
          );
        }
      : (r34?.update ?? rx7 ?? nsx);
    return () => {
      gauges.current = undefined;
      nsx?.(0, 0);
      rx7?.(0, 0);
      displays?.dispose();
      r34?.dispose();
    };
  }, [model, body]);
  useLayoutEffect(() => {
    return body && column && wheel.current
      ? attachSteeringWheel(body, wheel.current, column)
      : undefined;
  }, [body, column]);
  useFrame(() => {
    const id = useVehicleInput.getState().cabinVehicleId;
    const input = id ? renderedVehicleMotion.get(id)?.steeringInput : 0;
    if (id) gauges.current?.(rideTelemetry.speed, rideTelemetry.rpm);
    if (wheel.current) wheel.current.rotation.z = hands.pose(input ?? 0);
  });
  return (
    <group position={column?.hub ?? [0, 0, 0]} rotation-x={column?.tilt ?? 0}>
      <group ref={wheel} name="cabin-wheel">
        {children}
      </group>
      <primitive object={hands.root} dispose={null} />
    </group>
  );
}
