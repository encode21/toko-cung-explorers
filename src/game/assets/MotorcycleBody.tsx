/** @jsxImportSource @/game/jsx */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { Group, Mesh, type MeshStandardMaterial, type Object3D } from "three";
import { frontAxle } from "../vehicles/motorcycle-fit";
import { splitHandlebar } from "./motorcycle-bars";
import { LOW_QUALITY } from "../engine/quality";
import type { AnimateCar } from "./cars/GlbCar";
import type { VehiclePart } from "./vehicles";
import {
  hasIntegratedBikeWheels,
  motorcycleAsset,
  type MotorcycleModel,
} from "../vehicles/motorcycles";
import { VEHICLE_DEFINITIONS } from "../vehicles/definitions";
import { carReflections } from "./cars/car";
import { makeRims, type WheelSetup } from "./cars/rims";
import { useWheelBlur } from "./cars/wheel-blur";
import { useVehicleAsset } from "./cars/vehicle-memory";
import { VehiclePaint } from "./StyledBatch";

// Each vehicle needs independent pivots. The GLB cache still owns the meshes' resources.
function BikeWheel({
  source,
  model,
  setup,
  wheel,
  animate,
  rideId,
}: {
  rideId?: string | undefined;
  source?: Object3D;
  model: MotorcycleModel | "viar";
  setup?: WheelSetup | undefined;
  wheel: number;
  animate?: AnimateCar | undefined;
}) {
  const p = VEHICLE_DEFINITIONS[model].wheels[wheel]!;
  const { hub, dispose } = useMemo(() => {
    const hub = source?.clone() ?? new Group();
    hub.position.set(...p);
    const rims = setup?.source && makeRims(setup.source, setup.color, carReflections());
    let paint: MeshStandardMaterial | undefined;
    hub.traverse((part) => {
      if (!(part instanceof Mesh)) return;
      part.castShadow = part.receiveShadow = true;
      if (part.material.name !== "Wheel") return;
      if (rims) part.visible = false;
      else if (setup?.color) {
        paint = (part.material as MeshStandardMaterial).clone();
        paint.color.set(setup.color);
        paint.map = null;
        part.material = paint;
      }
    });
    if (rims) {
      // Match the bead and width of each original rim, not the tyre's outer diameter.
      const [diameter, width] =
        model === "sport-bike"
          ? wheel === 0
            ? [0.541, 0.088]
            : [0.599, 0.068]
          : model === "cung-eclipse"
            ? [0.512, wheel === 0 ? 0.21 : 0.166]
            : [p[1] * 1.44, 0.13];
      const rim = rims.mount(hub, diameter, width, false);
      if (!source && !p[0]) rim.rotation.y = Math.PI;
    }
    return {
      hub,
      dispose: () => {
        paint?.dispose();
        rims?.dispose();
      },
    };
  }, [model, p, source, setup, wheel]);
  useEffect(() => dispose, [dispose]);
  const wheels = useMemo(() => [hub], [hub]);
  useWheelBlur(wheels, rideId, true);
  const joint = useMemo<VehiclePart>(() => ({ wheel, p, s: [1, 1, 1], color: "" }), [wheel, p]);
  useFrame(() => {
    animate?.(joint, hub);
  });
  return <primitive object={hub} dispose={null} />;
}

export function MotorcycleBody({
  model,
  color,
  glossy = false,
  setup,
  lights,
  animate,
  rideId,
}: {
  rideId?: string | undefined;
  animate?: AnimateCar | undefined;
  model: MotorcycleModel | "viar";
  color: string;
  glossy?: boolean;
  setup?: WheelSetup | undefined;
  lights?: { front: MeshStandardMaterial; rear: MeshStandardMaterial };
}) {
  const url = motorcycleAsset(model, LOW_QUALITY);
  const { scene } = useGLTF(url, false);
  useVehicleAsset(url, scene, useGLTF.clear);

  const steering = useRef<Group>(null);
  const pivot = frontAxle(model);
  const joint = useMemo<VehiclePart>(
    () => ({ fork: true, p: pivot, s: [1, 1, 1], color: "" }),
    [pivot],
  );
  useFrame(() => {
    if (steering.current) animate?.(joint, steering.current);
  });
  const controls: React.ReactNode[] = [];
  return (
    <group name={`body-${model}`} dispose={null}>
      {setup?.source &&
        !hasIntegratedBikeWheels(model) &&
        VEHICLE_DEFINITIONS[model].wheels.map((_, wheel) => (
          <BikeWheel
            key={wheel}
            model={model}
            setup={setup}
            wheel={wheel}
            animate={animate}
            rideId={rideId}
          />
        ))}
      {scene.children.map((part) => {
        if (part.name === "RearWheel" || part.name === "FrontWheel")
          return (
            <BikeWheel
              key={part.uuid}
              model={model}
              setup={setup}
              source={part}
              wheel={part.name === "FrontWheel" ? 1 : 0}
              animate={animate}
              rideId={rideId}
            />
          );
        if (!(part instanceof Mesh)) return null;
        const source = part.material as MeshStandardMaterial;
        const material =
          lights && source.name === "Headlight"
            ? lights.front
            : lights && source.name === "TailLight"
              ? lights.rear
              : source;
        const draw = (geometry: Mesh["geometry"]) => (
          <mesh
            key={part.uuid}
            geometry={geometry}
            material={material}
            position={part.position}
            quaternion={part.quaternion}
            scale={part.scale}
            castShadow
            receiveShadow
          >
            {source.name.startsWith("Paint.") && (
              <VehiclePaint
                color={color}
                glossy={glossy}
                doff={setup?.paintFinish === "doff"}
                solid={hasIntegratedBikeWheels(model) || model === "motorcycle"}
              />
            )}
          </mesh>
        );
        if (!animate) return draw(part.geometry);
        const { body, bars } = splitHandlebar(part, model, LOW_QUALITY);
        if (bars) controls.push(draw(bars));
        return body ? draw(body) : null;
      })}
      {controls.length > 0 && (
        <group name="FrontAssembly" position={pivot} ref={steering}>
          <group position={[-pivot[0], -pivot[1], -pivot[2]]}>{controls}</group>
        </group>
      )}
    </group>
  );
}
