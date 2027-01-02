/** @jsxImportSource @/game/jsx */
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as T from "three";
import { waterAt } from "@/game/swimming/model";
import { floodSurfaceAt } from "@/game/weather/flood-surface";
import { currentWeather } from "@/game/weather/store";
import { puff } from "@/game/bromo/puff";
import { sceneLighting } from "@/game/time/lighting";
import type { AvatarV2Props } from "./BaseAvatarV2";

const COUNT = 9;

/** Pooled soft dust, one draw call, anchored at contact rather than following the feet. */
export function JumpPuffs({ animation }: Pick<AvatarV2Props, "animation">) {
  const root = useRef<T.Group>(null);
  const mesh = useRef<T.InstancedMesh>(null);
  const material = useRef<T.MeshBasicMaterial>(null);
  const previous = useRef<string | undefined>(undefined);
  const age = useRef(1);
  const duration = useRef(0.28);
  const scratch = useMemo(
    () => ({ anchor: new T.Vector3(), local: new T.Vector3(), point: new T.Object3D() }),
    [],
  );
  useFrame(({ camera }, delta) => {
    if (!root.current || !mesh.current || !material.current) return;
    const name = typeof animation === "object" ? animation.current : animation;
    const burst = name !== previous.current && (name === "Jump" || name === "JumpLand");
    previous.current = name;
    if (burst) {
      root.current.getWorldPosition(scratch.anchor);
      const { x, y, z } = scratch.anchor;
      const water = waterAt(x, z)?.surface ?? -Infinity;
      const flood = floodSurfaceAt(x, z, currentWeather().flood) ?? -Infinity;
      const dry = y > Math.max(water, flood) + 0.025;
      age.current = dry && camera.position.distanceToSquared(scratch.anchor) < 24 * 24 ? 0 : 1;
      duration.current = name === "JumpLand" ? 0.62 : 0.38;
    }
    age.current += Math.min(delta, 0.05);
    const progress = age.current / duration.current;
    mesh.current.visible = progress < 1;
    if (progress >= 1) return;
    root.current.updateWorldMatrix(true, false);
    root.current.worldToLocal(scratch.local.copy(scratch.anchor));
    // Dust shoots out along the ground, then slows down and thins.
    const out = 1 - (1 - progress) ** 3;
    const size = duration.current > 0.5 ? 1 : 0.6;
    root.current.getWorldQuaternion(scratch.point.quaternion).invert().multiply(camera.quaternion);
    for (let i = 0; i < COUNT; i++) {
      const angle = i * 2.4 + 0.3;
      const radius = 0.12 + out * size * (0.34 + ((i * 7) % COUNT) * 0.035);
      scratch.point.position.set(
        scratch.local.x + Math.cos(angle) * radius,
        scratch.local.y + 0.05 + out * (0.05 + (i % 3) * 0.04),
        scratch.local.z + Math.sin(angle) * radius,
      );
      scratch.point.scale.setScalar(size * (0.16 + (i % 4) * 0.03) * (0.6 + out * 1.9));
      scratch.point.updateMatrix();
      mesh.current.setMatrixAt(i, scratch.point.matrix);
    }
    mesh.current.instanceMatrix.needsUpdate = true;
    material.current.opacity = 0.4 * (1 - progress) ** 1.5;
    material.current.color.set("#d8ccb4").multiplyScalar(1 - 0.8 * sceneLighting.street);
  });
  return (
    <group ref={root} userData={{ ignoreCameraCollision: true }}>
      <instancedMesh
        ref={mesh}
        args={[undefined, undefined, COUNT]}
        visible={false}
        frustumCulled={false}
        raycast={() => {}}
      >
        <planeGeometry />
        <meshBasicMaterial
          ref={material}
          map={puff}
          transparent
          opacity={0}
          depthWrite={false}
          toneMapped={false}
        />
      </instancedMesh>
    </group>
  );
}
