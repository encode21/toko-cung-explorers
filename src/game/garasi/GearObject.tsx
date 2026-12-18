/** @jsxImportSource @/game/jsx */
import { useLayoutEffect, useRef } from "react";
import { useThree } from "@react-three/fiber";
import type { Group } from "three";
import { disposeGear, gearModel } from "./racing-gear";
import type { GearFinish, GearKind } from "./racing-livery";

/** One owned set of textures per mounted item. The rack and the preview use the rider's model. */
export function GearObject({ kind, item }: { kind: GearKind; item: GearFinish }) {
  const root = useRef<Group>(null);
  const invalidate = useThree((s) => s.invalidate);
  useLayoutEffect(() => {
    const object = gearModel(kind, item);
    root.current!.add(object);
    invalidate();
    return () => disposeGear(object);
  }, [kind, item, invalidate]);
  return <group ref={root} />;
}
