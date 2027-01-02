/** @jsxImportSource @/game/jsx */
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import type { Object3D } from "three";
import type { VehiclePart } from "../vehicles";
import { useGLTF } from "@react-three/drei";
import {
  PATROL_WAGON,
  patrolAsset,
  patrolBeacons,
  type PatrolSignal,
} from "../../traffic/patrol-car";
import { sceneLighting } from "../../time/lighting";
import { visualDefinition, type VehicleDefinition } from "../../vehicles/definitions";
import { CabinSteering } from "./CabinSteering";
import { clearCabinGlass } from "../../player/cabin-camera";
import { FAST_TABLET, LOW_QUALITY, MOBILE_TABLET } from "../../engine/quality";
import { useRenderBudget } from "../../engine/AdaptiveQuality";
import { useGameSettings } from "@/state/game-settings";
import { isVehicleMesh, type WheelSetup } from "./rims";
import { batchWheels } from "./wheel-batches";
import { useWheelBlur } from "./wheel-blur";
import { useVehicleAsset } from "./vehicle-memory";
import { carPath, carDoors, makeCar, trafficCarPath, type Lamps, type GlbCarModel } from "./car";

function motionJoints(model: GlbCarModel, spec: VehicleDefinition) {
  return [
    ...carDoors(model, spec).map((joint): VehiclePart => ({ ...joint, s: [1, 1, 1], color: "" })),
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
  lite = false,
  showroomDisplay = false,
  distant = false,
  npcTraffic = false,
  patrol,
  cabin = false,
  occupants = false,
  cargoOpen = false,
  lamps,
  rideId,
}: {
  /** A player's ride, whose wheels blur at speed. */
  rideId?: string | undefined;
  model: GlbCarModel;
  color: string;
  stockColor?: string | undefined;
  setup?: WheelSetup | undefined;
  lite?: boolean;
  showroomDisplay?: boolean;
  distant?: boolean;
  npcTraffic?: boolean;
  patrol?: PatrolSignal | undefined;
  cabin?: boolean;
  occupants?: boolean;
  animate?: AnimateCar;
  cargoOpen?: boolean;
  lamps?: Lamps;
}) {
  const spec = patrol ? PATROL_WAGON : visualDefinition(model, setup?.bodyKit);
  const url = patrol
    ? patrolAsset(LOW_QUALITY)
    : npcTraffic
      ? trafficCarPath(model, setup?.bodyKit, stockColor ?? color)
      : carPath(model, lite || LOW_QUALITY, setup?.bodyKit, stockColor ?? color);
  const { scene } = useGLTF(url, false);
  useVehicleAsset(url, scene, useGLTF.clear);
  const joints = useMemo(() => motionJoints(model, spec), [model, spec]);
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
      makeCar(
        scene,
        model,
        color,
        front && rear ? { front, rear } : undefined,
        stockColor,
        {
          model,
          source,
          brakes,
          color: rimColor,
          caliper,
          lift: 0,
          bodyKit,
          paintFinish,
        },
        spec,
      ),
    [
      scene,
      spec,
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
  const auto = useGameSettings((s) => s.graphics === "AUTO");
  const reduced = useRenderBudget((s) => MOBILE_TABLET && !s.sharp);
  const lightShadows = ((FAST_TABLET && auto) || reduced) && (!!animate || showroomDisplay);
  useLayoutEffect(() => {
    if (!lightShadows) return;
    // The city sun needs the silhouette, not a second draw of the cabin and wheel hardware.
    const skipped: Object3D[] = [];
    car.root.traverse((part) => {
      if (!part.castShadow || !isVehicleMesh(part)) return;
      const bodyTrim = part.name === "gt-body-trim";
      if (
        !showroomDisplay &&
        !bodyTrim &&
        (Array.isArray(part.material) ||
          /^(paint|roof|trim|rubber|livery|cab)$/.test(part.material.name))
      )
        return;
      part.castShadow = false;
      skipped.push(part);
    });
    return () => {
      for (const part of skipped) part.castShadow = true;
    };
  }, [car, lightShadows, showroomDisplay]);
  useLayoutEffect(() => (cabin ? clearCabinGlass(car.root) : undefined), [car, cabin]);
  useLayoutEffect(() => {
    // Players' rides keep every part. Only distant cars lose exterior brake hardware.
    if (cabin || !(distant || (MOBILE_TABLET && npcTraffic))) return;
    const hidden: Object3D[] = [];
    car.root.traverseVisible((part) => {
      if (
        (distant && /^gt-caliper-\d+$|^gt-wheel-\d+-(disc|rim-badge)$/.test(part.name)) ||
        /^r34-(instruments|steering|tach-pivot|digital)$|^nsx-(tach|speed)$/.test(part.name) ||
        /^gt-body-vs-(carrozzeria|n2o_|momo|dash_|stalk|button|gauge|indicators|radio|alpine|vent|needles|stwh|cluster)/.test(
          part.name,
        )
      ) {
        hidden.push(part);
        part.visible = false;
      }
    });
    return () => {
      for (const part of hidden) part.visible = true;
    };
  }, [car, distant, cabin, npcTraffic]);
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
  const batches = useRef<ReturnType<typeof batchWheels> | null>(null);
  useLayoutEffect(() => {
    if (!MOBILE_TABLET || !animate) return;
    const wheels = batchWheels([...car.wheels, ...car.calipers]);
    batches.current = wheels;
    return () => {
      batches.current = null;
      wheels.dispose();
    };
  }, [car, animate, wheelSizes, lift, lightShadows, distant, cabin]);
  useWheelBlur(car.wheels, rideId, false, wheelSizes);
  const moving = useMemo(() => [...car.doors, ...car.wheels], [car]);
  const beacons = useMemo(() => (patrol ? patrolBeacons(car.root) : null), [car, patrol]);
  useFrame(({ clock }, dt) => {
    if (beacons && patrol) {
      beacons(clock.elapsedTime, patrol.pursuing, patrol.still);
    }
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
        const travel = car.wheels[i]!.position.y - spec.wheels[i]![1];
        car.wheels[i]!.position.y = car.calipers[i]!.position.y = restY[i]! + travel;
      } else if (lift || wheelSizes) car.wheels[i]!.position.y = car.calipers[i]!.position.y;
      car.calipers[i]!.rotation.y = car.wheels[i]!.rotation.y;
    }
    batches.current?.update();
  });
  useEffect(() => () => car.dispose(), [car]);
  return (
    <>
      <primitive object={car.root} dispose={null} />
      {showroomDisplay && lightShadows && (
        <mesh castShadow position-y={spec.collision.centerY} scale={spec.collision.half}>
          <boxGeometry args={[2, 2, 2]} />
          <meshBasicMaterial colorWrite={false} depthWrite={false} />
        </mesh>
      )}
      {cabin && model !== "angkot" && <CabinSteering model={model} body={car.root} />}
    </>
  );
}
