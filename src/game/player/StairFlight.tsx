/** @jsxImportSource @/game/jsx */
import { useLayoutEffect, useRef } from "react";
import { type Group, Vector3 } from "three";
import { makeFlight, registerFlight } from "./stairs";

type End = [number, number, number];
type Props = { bottom: End; top: End; width: number; count: number };

// Register once in the containing building's frame, including rotated stations
// and villas. No meshes or additional physics queries per foot.
export function StairFlight({ bottom, top, width, count }: Props) {
  const ref = useRef<Group>(null);
  const [x, y, z] = bottom,
    [tx, ty, tz] = top;
  useLayoutEffect(() => {
    const node = ref.current!;
    return registerFlight(
      makeFlight(
        node.localToWorld(new Vector3(x, y, z)),
        node.localToWorld(new Vector3(tx, ty, tz)),
        width,
        count,
      ),
    );
  }, [x, y, z, tx, ty, tz, width, count]);
  return <group ref={ref} visible={false} />;
}

// The common loft hull has a bottom, back and top vertex on each side.
export function LoftFlight({ ramp, count }: { ramp: Float32Array; count: number }) {
  const x = (ramp[0]! + ramp[9]!) / 2;
  return (
    <StairFlight
      bottom={[x, ramp[1]!, ramp[2]!]}
      top={[x, ramp[7]!, ramp[8]!]}
      width={ramp[9]! - ramp[0]!}
      count={count}
    />
  );
}
