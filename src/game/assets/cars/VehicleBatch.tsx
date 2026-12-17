/** @jsxImportSource @/game/jsx */
import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { Group } from "three";
import { StyledBatch } from "../StyledBatch";
import type { VehiclePart } from "../vehicles";
import { VEHICLE_DEFINITIONS } from "../../vehicles/definitions";
import { carReflections } from "./car";
import type { AnimateCar } from "./GlbCar";
import { makeCalipers, makeRims, tunedWheelParts, type WheelSetup } from "./rims";

type BatchProps = {
  items: VehiclePart[];
  animate?: AnimateCar | undefined;
  glossy?: boolean | undefined;
};

export function VehicleBatch({ setup, ...props }: BatchProps & { setup?: WheelSetup | undefined }) {
  if (!setup) return <StyledBatch {...props} />;
  return <TunedBatch {...props} setup={setup} />;
}

function TunedBatch({ items, animate, glossy, setup }: BatchProps & { setup: WheelSetup }) {
  const body = useMemo(() => items.filter((p) => p.wheel === undefined), [items]);
  const tires = useMemo(() => tunedWheelParts(items, setup), [items, setup]);
  const { model, source, color, caliper } = setup;
  const kit = useMemo(() => {
    if (!source && !caliper) return null;
    const rims = source && makeRims(source, color, carReflections());
    const brakes = makeCalipers(caliper, carReflections());
    const d = VEHICLE_DEFINITIONS[model];
    const joints = d.wheels.map((p, wheel) => {
      const pivot = new Group();
      pivot.name = "rim-pivot-" + wheel;
      pivot.rotation.order = "YZX";
      pivot.position.set(...p);
      const diameter = d.wheelRadius * 1.38;
      rims?.mount(pivot, diameter, 0.238);
      const brake = brakes.mount(pivot, diameter);
      brake.name = "gt-caliper-" + wheel;
      const part: VehiclePart = { p, wheel, s: [1, 1, 1], color: "" };
      return { pivot, part, brake };
    });
    return { joints, rims, brakes };
  }, [source, model, color, caliper]);
  useEffect(
    () => () => {
      kit?.rims?.dispose();
      kit?.brakes.dispose();
    },
    [kit],
  );
  useFrame(() => {
    if (!kit || !animate) return;
    for (const { pivot, part, brake } of kit.joints) {
      animate(part, pivot);
      brake.rotation.y = pivot.rotation.y;
    }
  });
  return (
    <>
      <StyledBatch items={body} animate={animate} glossy={glossy} />
      <group position-y={-setup.lift}>
        <StyledBatch items={tires} animate={animate} glossy={glossy} />
        {kit?.joints.map(({ pivot, brake }) => (
          <group key={pivot.name}>
            {source && <primitive object={pivot} dispose={null} />}
            <primitive object={brake} dispose={null} />
          </group>
        ))}
      </group>
    </>
  );
}
