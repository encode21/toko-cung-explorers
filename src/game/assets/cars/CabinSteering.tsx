/** @jsxImportSource @/game/jsx */
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import { Vector3, type Group } from "three";
import { renderedVehicleMotion, rideTelemetry, useVehicleInput } from "../../vehicles/runtime";
import { attachSteeringWheel, COLUMNS } from "./steering-wheel";
import { useSceneTime } from "../../time/scene-time";
import { cabinDisplays, DISPLAYS } from "./cabin-displays";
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
  const projected = useRef(new Vector3());
  const nextCheck = useRef(0);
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
      if (displays) {
        displays.dispose();
        useVehicleInput.setState({ cabinClock: false, cabinGauge: false });
      }
      r34?.dispose();
    };
  }, [model, body]);
  useLayoutEffect(() => {
    return body && column && wheel.current
      ? attachSteeringWheel(body, wheel.current, column)
      : undefined;
  }, [body, column]);
  useFrame(({ camera, size, clock }) => {
    const controls = useVehicleInput.getState();
    const id = controls.cabinVehicleId;
    const input = id ? renderedVehicleMotion.get(id)?.steeringInput : 0;
    if (id) gauges.current?.(rideTelemetry.speed, rideTelemetry.rpm);
    if (wheel.current) wheel.current.rotation.z = hands.pose(input ?? 0);

    // Fall back to the HUD when the driver glances away or the hands cross the display.
    const panels = model && DISPLAYS[model];
    if (!id || !body || !panels || clock.elapsedTime < nextCheck.current) return;
    nextCheck.current = clock.elapsedTime + 0.12;
    // The camera can already have moved with the seat before Three updates its inverse.
    camera.updateMatrixWorld();
    body.updateWorldMatrix(true, false);
    const readable = (panel: (typeof panels)[1], center: boolean) => {
      const [x, y, z, w, h] = panel;
      const point = projected.current
        .set(x, y, z)
        .applyMatrix4(body.matrixWorld)
        .applyMatrix4(camera.matrixWorldInverse);
      if (point.z >= -0.05) return false;
      const scale = (-0.5 * size.height * camera.projectionMatrix.elements[5]!) / point.z;
      point.applyMatrix4(camera.projectionMatrix);
      return (
        w * scale >= 90 &&
        h * scale >= 26 &&
        Math.abs(point.x) < (center ? 0.34 : 0.85) &&
        point.y > -0.68 &&
        point.y < 0.2
      );
    };
    const digital =
      model === "city-car" ||
      model === "cung-taycan" ||
      model === "cung-m4-csl" ||
      model === "sedan" ||
      model === "baja-ev" ||
      model === "cung-velocity";
    const cabinGauge = digital && Math.abs(input ?? 0) < 0.48 && readable(panels[1], true);
    const cabinClock = !!panels[0] && readable(panels[0], false);
    if (controls.cabinGauge !== cabinGauge || controls.cabinClock !== cabinClock)
      useVehicleInput.setState({ cabinGauge, cabinClock });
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
