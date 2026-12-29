/** @jsxImportSource @/game/jsx */
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Group, Mesh, MeshStandardMaterial } from "three";
import { StyledBatch } from "../StyledBatch";
import { showroomTireGeometry } from "../showroom-car-geometry";
import type { VehiclePart } from "../vehicles";
import { VEHICLE_DEFINITIONS } from "../../vehicles/definitions";
import { hasMotorcycleBody } from "../../vehicles/motorcycles";
import { carReflections } from "./car";
import type { AnimateCar } from "./GlbCar";
import { MOBILE_TABLET } from "../../engine/quality";
import { batchWheels } from "./wheel-batches";
import { makeBrakeKit } from "./brakes";
import { hasWheelMods, makeCalipers, makeRims, tunedWheelParts, type WheelSetup } from "./rims";
import { fitBead, wheelDimensions } from "./wheel-sizing";

type BatchProps = {
  items: VehiclePart[];
  animate?: AnimateCar | undefined;
  glossy?: boolean | undefined;
};

export function VehicleBatch({ setup, ...props }: BatchProps & { setup?: WheelSetup | undefined }) {
  // Changing the finish alone must keep the stock wheel geometry and materials.
  if (!setup || !hasWheelMods(setup))
    return <StyledBatch {...props} doff={setup?.paintFinish === "doff"} />;
  if (hasMotorcycleBody(setup.model)) return <BikeBatch {...props} setup={setup} />;
  return <TunedBatch {...props} setup={setup} />;
}

function BikeBatch({ items, setup, ...props }: BatchProps & { setup: WheelSetup }) {
  const parts = useMemo(
    () =>
      setup.source
        ? items.filter((part) => !part.rim)
        : items.map((part) => (part.rim && setup.color ? { ...part, color: setup.color } : part)),
    [items, setup],
  );
  return <StyledBatch items={parts} {...props} />;
}

const tireGeometry = showroomTireGeometry.clone().rotateZ(Math.PI / 2);

function TunedBatch({ items, animate, glossy, setup }: BatchProps & { setup: WheelSetup }) {
  const body = useMemo(() => items.filter((p) => p.wheel === undefined), [items]);
  const { model, source, color, caliper, brakes, wheelSizes } = setup;
  const kit = useMemo(() => {
    const parts = tunedWheelParts(items, { model, source, color, caliper, brakes, lift: 0 });
    const rims = source && makeRims(source, color, carReflections());
    const upgrade = brakes && makeBrakeKit(brakes, caliper, carReflections());
    const fallback =
      !upgrade && (rims || caliper) ? makeCalipers(caliper, carReflections()) : undefined;
    const d = VEHICLE_DEFINITIONS[model];
    const rubber = new MeshStandardMaterial({
      color: parts.find((p) => p.finish === "rubber")?.color ?? "#191d21",
      roughness: 0.96,
    });
    const joints = d.wheels.map((p, wheel) => {
      const pivot = new Group();
      pivot.name = "rim-pivot-" + wheel;
      pivot.rotation.order = "YZX";
      pivot.position.set(...p);
      const diameter = d.wheelRadius * 1.38;
      rims?.mount(pivot, diameter, 0.238, !upgrade);
      const brake = fallback?.mount(pivot, diameter) ?? new Group();
      brake.position.copy(pivot.position);
      upgrade?.mount(pivot, brake, diameter, 0.238);
      rims?.insetBrakes(pivot, brake, 0.238);
      brake.name = "gt-caliper-" + wheel;
      const part: VehiclePart = { p, wheel, s: [1, 1, 1], color: "" };
      // Keep the stock spokes in hub-local coordinates, so turning and
      // resizing the pivot never requires rebuilding the merged geometry.
      const metal = parts
        .filter((item) => item.wheel === wheel && item.finish !== "rubber")
        .map((item): VehiclePart => ({
          ...item,
          p: [item.p[0] - p[0], item.p[1] - p[1], item.p[2] - p[2]],
        }));
      const tire = new Mesh(tireGeometry, rubber);
      tire.name = pivot.name + "-rubber";
      tire.castShadow = tire.receiveShadow = true;
      const width =
        parts.find((item) => item.wheel === wheel && item.finish === "rubber")?.s[1] ?? 0.23;
      pivot.add(tire);
      return { pivot, part, brake, tire, width, metal };
    });
    return { joints, rims, brakes: upgrade ?? fallback, rubber };
  }, [items, source, model, color, caliper, brakes]);
  useEffect(
    () => () => {
      kit.rims?.dispose();
      kit.brakes?.dispose();
      kit.rubber.dispose();
    },
    [kit],
  );
  const invalidate = useThree((s) => s.invalidate);
  useLayoutEffect(() => {
    for (const { pivot, part, brake, tire, width } of kit.joints) {
      const [, radius, z] = part.p;
      const size = wheelDimensions(wheelSizes, z);
      part.s = [size.width, size.rim, size.rim];
      pivot.scale.set(...part.s);
      brake.scale.copy(pivot.scale);
      const diameter = (2 * radius * size.tire) / size.rim;
      tire.scale.set(width, diameter, diameter);
      fitBead(tire, size.bead);
      pivot.position.y = brake.position.y = radius * size.tire - setup.lift;
    }
    invalidate();
  }, [kit, wheelSizes, setup.lift, invalidate]);
  const batches = useRef<ReturnType<typeof batchWheels> | null>(null);
  useLayoutEffect(() => {
    if (!MOBILE_TABLET || !animate || !(source || brakes)) return;
    const wheels = batchWheels(kit.joints.flatMap(({ pivot, brake }) => [pivot, brake]));
    batches.current = wheels;
    return () => {
      batches.current = null;
      wheels.dispose();
    };
  }, [kit, animate, source, brakes, wheelSizes, setup.lift]);
  useFrame(() => {
    if (!animate) return;
    for (const { pivot, part, brake } of kit.joints) {
      animate(part, pivot);
      pivot.position.y = brake.position.y;
      brake.rotation.y = pivot.rotation.y;
    }
    batches.current?.update();
  });
  return (
    <>
      <StyledBatch
        items={body}
        animate={animate}
        glossy={glossy}
        doff={setup.paintFinish === "doff"}
      />
      {kit.joints.map(({ pivot, brake, metal }) => (
        <Fragment key={pivot.name}>
          <primitive object={pivot} dispose={null}>
            {metal.length > 0 && <StyledBatch items={metal} glossy={glossy} />}
          </primitive>
          <primitive object={brake} dispose={null} />
        </Fragment>
      ))}
    </>
  );
}
