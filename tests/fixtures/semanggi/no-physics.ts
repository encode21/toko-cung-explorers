// This viewer only has a camera. Keep all visible geometry and skip the collision world.
import type { ReactNode } from "react";
export const RigidBody = ({ children }: { children: ReactNode }) => children;
export const CuboidCollider = () => null;
export const TrimeshCollider = () => null;
