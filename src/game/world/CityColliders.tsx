import { useEffect, useRef } from "react";
import {
  useAfterPhysicsStep,
  useBeforePhysicsStep,
  type RapierRigidBody,
} from "@react-three/rapier";
import { useGame } from "@/state/game-store";
import { cityColliders } from "./near-colliders";

/** Ref for a fixed city body whose colliders only matter near the player. */
export function useCityBody() {
  const ref = useRef<RapierRigidBody>(null);
  useEffect(() => {
    const body = ref.current;
    if (!body) return;
    cityColliders.add(body);
    return () => cityColliders.remove(body);
  }, []);
  return ref;
}

export function CityColliders() {
  useBeforePhysicsStep(() => {
    const { pendingTeleport, playerPos } = useGame.getState();
    cityColliders.update(pendingTeleport ?? playerPos);
  });
  useAfterPhysicsStep(cityColliders.stepped);
  return null;
}
