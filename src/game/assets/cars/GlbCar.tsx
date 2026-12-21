/** @jsxImportSource @/game/jsx */
import { useEffect, useLayoutEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import type { Object3D } from "three";
import type { VehiclePart } from "../vehicles";
import { useGLTF } from "@react-three/drei";
import { sceneLighting } from "../../time/lighting";
import { VEHICLE_DEFINITIONS } from "../../vehicles/definitions";
import { isWoodenTruck } from "../../vehicles/engkel";
import { CabinSteering } from "./CabinSteering";
import { clearCabinGlass } from "../../player/cabin-camera";
import { LOW_QUALITY } from "../../engine/quality";
import type { WheelSetup } from "./rims";
import { ENGKEL_BAK, carPath, carDoors, makeCar, type Lamps, type GlbCarModel } from "./car";

function motionJoints(model: GlbCarModel) {
  const spec = VEHICLE_DEFINITIONS[model];
  return [
    ...carDoors(model).map((joint): VehiclePart => ({ ...joint, s: [1, 1, 1], color: "" })),
    ...spec.wheels.map((p, wheel): VehiclePart => ({ p, s: [1, 1, 1], color: "", wheel })),
  ];
}
export type AnimateCar = (part: VehiclePart, object: Object3D) => boolean;

export function GlbCar({
  model,
  color,
  stockColor,
  setup,
  animate,
  traffic = false,
  cabin = false,
  occupants = false,
  cargoOpen = false,
  lamps,
}: {
  model: GlbCarModel;
  color: string;
  stockColor?: string | undefined;
  setup?: WheelSetup | undefined;
  traffic?: boolean;
  cabin?: boolean;
  occupants?: boolean;
  animate?: AnimateCar;
  cargoOpen?: boolean;
  lamps?: Lamps;
}) {
  const { scene } = useGLTF(
    isWoodenTruck(model, stockColor ?? color) ? ENGKEL_BAK : carPath(model, traffic || LOW_QUALITY),
    false,
  );
  const joints = useMemo(() => motionJoints(model), [model]);
  const front = lamps?.front,
    rear = lamps?.rear;
  // Slider changes reuse the assembled body, wheel meshes and materials.
  const {
    source,
    brakes,
    color: rimColor,
    caliper,
    lift,
    wheelSizes,
    bodyKit,
    paintFinish,
  } = setup ?? {};
  const car = useMemo(
    () =>
      makeCar(scene, model, color, front && rear ? { front, rear } : undefined, stockColor, {
        model,
        source,
        brakes,
        color: rimColor,
        caliper,
        lift: 0,
        bodyKit,
        paintFinish,
      }),
    [
      scene,
      model,
      color,
      front,
      rear,
      stockColor,
      source,
      brakes,
      rimColor,
      caliper,
      bodyKit,
      paintFinish,
    ],
  );
  useLayoutEffect(() => (cabin ? clearCabinGlass(car.root) : undefined), [car, cabin]);
  const invalidate = useThree((s) => s.invalidate);
  const restY = useMemo(() => car.calipers.map((brake) => brake.position.y), [car]);
  useLayoutEffect(() => {
    // Keep temporary suspension travel out of the workshop's stored wheel size.
    if (model === "cung-raptor")
      car.wheels.forEach((wheel, i) => {
        wheel.position.y = car.calipers[i]!.position.y = restY[i]!;
      });
    car.resizeWheels(lift, wheelSizes);
    car.calipers.forEach((brake, i) => {
      restY[i] = brake.position.y;
    });
    invalidate();
  }, [car, lift, wheelSizes, invalidate, model, restY]);
  useLayoutEffect(() => {
    if (car.occupants) car.occupants.visible = occupants;
  }, [car, occupants]);
  const moving = useMemo(() => [...car.doors, ...car.wheels], [car]);
  useFrame((_, dt) => {
    // Fold each rear leaf against the box so the loading point stays clear.
    for (const door of car.cargoDoors) {
      const goal = cargoOpen ? -Math.sign(door.position.x) * 4.66 : 0;
      const gap = goal - door.rotation.y;
      if (gap) door.rotation.y += Math.sign(gap) * Math.min(Math.abs(gap), 5.4 * dt);
    }
    if (!animate) return;
    car.setNight(sceneLighting.street);
    for (let i = 0; i < moving.length; i++) animate(joints[i]!, moving[i]!);
    for (let i = 0; i < car.wheels.length; i++) {
      // The steering callback resets each pivot. Keep it level with its caliper.
      if (model === "cung-raptor") {
        const travel = car.wheels[i]!.position.y - VEHICLE_DEFINITIONS[model].wheels[i]![1];
        car.wheels[i]!.position.y = car.calipers[i]!.position.y = restY[i]! + travel;
      } else if (lift || wheelSizes) car.wheels[i]!.position.y = car.calipers[i]!.position.y;
      car.calipers[i]!.rotation.y = car.wheels[i]!.rotation.y;
    }
  });
  useEffect(() => () => car.dispose(), [car]);
  return (
    <>
      <primitive object={car.root} dispose={null} />
      {cabin && model !== "angkot" && <CabinSteering model={model} body={car.root} />}
    </>
  );
}
