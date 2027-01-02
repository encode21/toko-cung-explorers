/** @jsxImportSource @/game/jsx */
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as T from "three";
import { useGame } from "@/state/game-store";
import { playScrapeSfx } from "@/game/audio/sfx";
import { trafficVehicles } from "@/game/traffic/traffic-runtime";
import { useMobility } from "@/game/mobility/store";
import { VEHICLE_DEFINITIONS } from "@/game/vehicles/definitions";
import { ownVehicle, renderedVehicles } from "@/game/vehicles/runtime";
import { raise } from "../raised";
import { createCones, hitCone, stepCone } from "./cone-motion";

export type ConeSpot = [x: number, z: number];

/** Light plastic cones: whoever touches one sends it tumbling, and the tape beside it drops. */
export function Cones({
  spots,
  cone,
  tape,
  material,
}: {
  spots: ConeSpot[];
  cone: T.BufferGeometry;
  /** Strung from each cone to the next one. */
  tape?: T.BufferGeometry;
  material: T.Material;
}) {
  const root = useRef<T.Group>(null),
    body = useRef<T.InstancedMesh>(null),
    line = useRef<T.InstancedMesh>(null);
  const cones = useMemo(() => createCones(spots), [spots]);
  const drawn = useRef<unknown>(null);
  const tools = useMemo(
    () => ({ at: new T.Vector3(), turn: new T.Quaternion(), pose: new T.Object3D() }),
    [],
  );
  useFrame((_, raw) => {
    const g = root.current,
      mesh = body.current;
    if (!g || !mesh) return;
    const { at, turn, pose } = tools;
    const dt = Math.min(raw, 0.05);
    const [x, y, z] = useGame.getState().playerPos;
    let moved = drawn.current !== cones;
    drawn.current = cones;
    g.getWorldPosition(at);
    if (Math.hypot(at.x - x, at.z - z) < 90) {
      const yaw = new T.Euler().setFromQuaternion(g.getWorldQuaternion(turn), "YXZ").y;
      const c = Math.cos(yaw),
        s = Math.sin(yaw);
      const touch = (
        px: number,
        pz: number,
        heading: number,
        speed: number,
        half: [number, number],
        heard: boolean,
      ) => {
        const u = px - at.x,
          w = pz - at.z;
        for (const item of cones)
          if (
            hitCone(
              item,
              { x: u * c - w * s, z: u * s + w * c, yaw: heading - yaw, speed },
              half,
            ) &&
            heard
          )
            playScrapeSfx(Math.min(0.5, 0.12 + Math.abs(speed) / 40));
      };
      const mine = ownVehicle()?.id;
      const vehicles = useMobility.getState().vehicles;
      for (const [id, v] of renderedVehicles) {
        if (Math.abs(v.y - at.y) > 3) continue;
        const model = vehicles?.find((vehicle) => vehicle.id === id)?.model;
        const half = VEHICLE_DEFINITIONS[model ?? "scooter"].collision.half;
        touch(v.x, v.z, v.yaw, v.speed, [half[0], half[2]], id === mine);
      }
      for (const v of trafficVehicles.values())
        touch(
          v.x,
          v.z,
          Math.atan2(v.dx, v.dz),
          v.speed,
          [v.halfWidth ?? 0.4, v.halfLength ?? 1],
          false,
        );
      if (!mine && Math.abs(y - 0.83 - at.y) < 1.5) touch(x, z, 0, 1.2, [0.22, 0.22], true);
    }
    for (const item of cones) {
      if (!item.down) continue;
      g.localToWorld(at.set(item.x, 0, item.z));
      moved = stepCone(item, dt, raise(at.x, at.z, at.y) - at.y) || moved;
    }
    if (!moved) return;
    cones.forEach((item, i) => {
      pose.position.set(item.x, item.y, item.z);
      turn.setFromAxisAngle(at.set(item.ax, 0, item.az), item.tilt);
      pose.quaternion.copy(turn);
      pose.rotateY(item.spin);
      pose.scale.setScalar(1);
      pose.updateMatrix();
      mesh.setMatrixAt(i, pose.matrix);
      if (!line.current || i === cones.length - 1) return;
      const [u, w] = spots[i]!;
      pose.position.set(u, 0, w);
      pose.rotation.set(0, 0, 0);
      pose.scale.setScalar(item.down || cones[i + 1]!.down ? 0 : 1);
      pose.updateMatrix();
      line.current.setMatrixAt(i, pose.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (line.current) line.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <group ref={root}>
      <instancedMesh
        ref={body}
        args={[cone, material, spots.length]}
        frustumCulled={false}
        castShadow
        dispose={null}
      />
      {tape && (
        <instancedMesh
          ref={line}
          args={[tape, material, spots.length - 1]}
          frustumCulled={false}
          dispose={null}
        />
      )}
    </group>
  );
}
