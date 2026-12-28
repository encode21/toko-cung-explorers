/** @jsxImportSource @/game/jsx */
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as T from "three";
import { rodFinish } from "./model";
import { createRodGrip } from "./rod-grip";
import { rodGeometry } from "./rod-model";
const ignoreRay = () => {};

export function useRodVisual(rodId: string) {
  const rod = useRef<T.Group>(null),
    spin = useRef<T.Mesh>(null),
    float = useRef<T.Mesh>(null);
  const grip = useMemo(createRodGrip, []);
  const geo = useMemo(() => rodGeometry(...rodFinish(rodId), rodId === "duck"), [rodId]);
  const line = useMemo(
    () =>
      new T.Line(
        new T.BufferGeometry().setAttribute(
          "position",
          new T.BufferAttribute(new Float32Array(16 * 3), 3),
        ),
        new T.LineBasicMaterial({ color: "#fffadc", transparent: true, opacity: 0.9 }),
      ),
    [],
  );
  useFrame(grip.restore, -2);
  useLayoutEffect(() => grip.restore, [grip]);
  useEffect(
    () => () => {
      geo.pole.dispose();
      geo.reel.dispose();
      geo.float.dispose();
    },
    [geo],
  );
  useEffect(
    () => () => {
      line.geometry.dispose();
      line.material.dispose();
    },
    [line],
  );

  const parts = (
    <>
      <group ref={rod} name="RodGrip">
        <mesh geometry={geo.pole} raycast={ignoreRay}>
          <meshStandardMaterial vertexColors />
        </mesh>
        <mesh ref={spin} geometry={geo.reel} raycast={ignoreRay}>
          <meshStandardMaterial vertexColors />
        </mesh>
      </group>
      <primitive object={line} frustumCulled={false} raycast={ignoreRay} />
      <mesh ref={float} name="Float" geometry={geo.float} visible={false} raycast={ignoreRay}>
        <meshBasicMaterial vertexColors />
      </mesh>
    </>
  );
  return { rod, spin, float, line, grip, parts };
}
