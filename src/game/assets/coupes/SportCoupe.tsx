/** @jsxImportSource @/game/jsx */
import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import type { Object3D } from "three";
import type { VehiclePart } from "../vehicles";
import { useGLTF } from "@react-three/drei";
import { sceneLighting } from "../../time/lighting";
import { VEHICLE_DEFINITIONS } from "../../vehicles/definitions";
import { COUPE_ASSETS, makeCoupe, type Lamps, type CoupeModel } from "./coupe";

function motionJoints(model: CoupeModel) {
  const spec = VEHICLE_DEFINITIONS[model];
  return [
    ...spec.seats.map(({ hinge }, door): VehiclePart => ({
      p: hinge!,
      s: [1, 1, 1],
      color: "",
      door,
    })),
    ...spec.wheels.map((p, wheel): VehiclePart => ({ p, s: [1, 1, 1], color: "", wheel })),
  ];
}
export type AnimateCoupe = (part: VehiclePart, object: Object3D) => boolean;

export function SportCoupe({
  model,
  color,
  animate,
  lamps,
}: {
  model: CoupeModel;
  color: string;
  animate?: AnimateCoupe;
  lamps?: Lamps;
}) {
  const { scene } = useGLTF(COUPE_ASSETS[model], false);
  const joints = useMemo(() => motionJoints(model), [model]);
  const front = lamps?.front,
    rear = lamps?.rear;
  const car = useMemo(
    () => makeCoupe(scene, model, color, front && rear ? { front, rear } : undefined),
    [scene, model, color, front, rear],
  );
  const moving = useMemo(() => [...car.doors, ...car.wheels], [car]);
  useFrame(() => {
    if (!animate) return;
    car.setNight(sceneLighting.street);
    for (let i = 0; i < moving.length; i++) animate(joints[i]!, moving[i]!);
    for (let i = 0; i < car.wheels.length; i++)
      car.calipers[i]!.rotation.y = car.wheels[i]!.rotation.y;
  });
  useEffect(() => () => car.dispose(), [car]);
  return <primitive object={car.root} dispose={null} />;
}
