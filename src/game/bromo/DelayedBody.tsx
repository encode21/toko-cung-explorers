import { createContext, useContext, type ComponentProps } from "react";
import { RigidBody } from "@react-three/rapier";

// Outside the junction (including Cawang) attach the collider immediately.
const Solids = createContext(true);
export const CollisionProvider = Solids.Provider;
export function DelayedBody(props: ComponentProps<typeof RigidBody>) {
  return useContext(Solids) ? <RigidBody {...props} /> : null;
}
