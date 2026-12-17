/** @jsxImportSource @/game/jsx */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { reducedMotion } from "@/game/vehicles/visual";

const point = new THREE.Vector3();

function shapeFlag(geometry: THREE.BufferGeometry, time: number) {
  const position = geometry.attributes["position"]!;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      y = position.getY(i),
      u = x / 2.7;
    position.setZ(
      i,
      (Math.sin(x * 3.6 - time * 2.1 + y * 0.65) * 0.18 +
        Math.sin(x * 7.8 - time * 3.3 + y * 2.1) * 0.045) *
        u,
    );
  }
  position.needsUpdate = true;
  geometry.computeVertexNormals();
}

export function IndonesianFlagCloth({
  position,
  phase = 0,
  name = "RedWhiteFlagCloth",
}: {
  position: [number, number, number];
  phase?: number;
  name?: string;
}) {
  const mesh = useRef<THREE.Mesh>(null);
  const geometry = useMemo(() => {
    const g = new THREE.PlaneGeometry(2.7, 1.8, 18, 10);
    g.translate(1.35, 0, 0);
    g.clearGroups();
    // Shared vertices keep the seam closed. Material groups keep the national colors crisp.
    g.addGroup(0, 18 * 5 * 6, 0);
    g.addGroup(18 * 5 * 6, 18 * 5 * 6, 1);
    shapeFlag(g, 0);
    return g;
  }, []);
  const cloth = useMemo(
    () => [
      new THREE.MeshStandardMaterial({ color: "#d92127", roughness: 0.92, side: THREE.DoubleSide }),
      new THREE.MeshStandardMaterial({ color: "#fffdf3", roughness: 0.92, side: THREE.DoubleSide }),
    ],
    [],
  );
  useEffect(
    () => () => {
      geometry.dispose();
      cloth.forEach((material) => material.dispose());
    },
    [geometry, cloth],
  );
  useFrame(({ clock, camera }) => {
    // Keep the initial cloth fold, or the last pose if the preference changes live.
    if (
      !mesh.current ||
      mesh.current.getWorldPosition(point).distanceToSquared(camera.position) > 100 * 100
    )
      return;
    if (reducedMotion()) return;
    shapeFlag(geometry, clock.elapsedTime + phase);
  });
  return <mesh ref={mesh} name={name} position={position} geometry={geometry} material={cloth} />;
}
