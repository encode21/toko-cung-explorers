/** @jsxImportSource @/game/jsx */
import { CuboidCollider, RigidBody, TrimeshCollider } from "@react-three/rapier";
import { useMemo } from "react";
import * as T from "three";

/** A building's own mesh carries walkers, so porches, benches and counters are solid too. */
export function MeshGround({
  mesh,
  at,
  yaw = 0,
  scale = 1,
  steps,
}: {
  mesh: T.Mesh;
  at: [number, number, number];
  yaw?: number;
  scale?: number;
  /** Ramp over the front steps: half width, then z and height at the top and the bottom. */
  steps?: readonly [number, number, number, number, number] | undefined;
}) {
  const args = useMemo(() => {
    // Meshopt keeps its dequantization on the node.
    const frame = new T.Matrix4().makeScale(scale, scale, scale).multiply(mesh.matrix);
    const from = mesh.geometry.getAttribute("position"),
      points = new Float32Array(from.count * 3),
      v = new T.Vector3();
    for (let i = 0; i < from.count; i++)
      v.fromBufferAttribute(from, i)
        .applyMatrix4(frame)
        .toArray(points, i * 3);
    return [points, new Uint32Array(mesh.geometry.index!.array)] as [Float32Array, Uint32Array];
  }, [mesh, scale]);
  const ramp = useMemo(() => {
    if (!steps) return;
    const [half, z0, y0, z1, y1] = steps.map((n) => n * scale) as [
      number,
      number,
      number,
      number,
      number,
    ];
    const angle = Math.atan2(y0 - y1, z1 - z0);
    return {
      args: [half, 0.1, Math.hypot(z1 - z0, y0 - y1) / 2] as [number, number, number],
      position: [
        0,
        (y0 + y1) / 2 - 0.1 * Math.cos(angle),
        (z0 + z1) / 2 - 0.1 * Math.sin(angle),
      ] as [number, number, number],
      rotation: [angle, 0, 0] as [number, number, number],
    };
  }, [steps, scale]);
  return (
    <RigidBody type="fixed" colliders={false} position={at} rotation={[0, yaw, 0]}>
      <TrimeshCollider args={args} />
      {ramp && <CuboidCollider {...ramp} />}
    </RigidBody>
  );
}
