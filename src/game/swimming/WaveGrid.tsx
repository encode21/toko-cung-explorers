/** @jsxImportSource @/game/jsx */
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, type ReactNode, type Ref } from "react";
import * as T from "three";
import { LOW_QUALITY } from "../engine/quality";
import { mobilityNow } from "../mobility/store";
import { reducedMotion } from "../vehicles/visual";
import { tideTime } from "./shoreline";
import { waterGrid, waveSeconds } from "./wave-contact";
import { skyRadiance, shutter } from "./wave-surface";

export function WaveGrid({
  name,
  position,
  reach,
  surface,
  children,
}: {
  name: string;
  position: [number, number, number];
  reach: number;
  surface?: Ref<T.Mesh>;
  children: ReactNode;
}) {
  const hdr = useThree(
    ({ gl }) =>
      gl.extensions.has("EXT_color_buffer_float") ||
      gl.extensions.has("EXT_color_buffer_half_float"),
  );
  const grid = useMemo(() => waterGrid(reach, LOW_QUALITY), [reach]);
  // Capture only the live sky, before display conversion. This keeps clouds, dawn,
  // rain and night in the HDR reflection without rendering the whole world six times.
  const sky = useMemo(() => {
    const target = new T.WebGLCubeRenderTarget(LOW_QUALITY ? 64 : 128, {
      type: hdr ? T.HalfFloatType : T.UnsignedByteType,
      depthBuffer: false,
    });
    return {
      target,
      eye: new T.CubeCamera(0.1, 10, target),
      scene: new T.Scene(),
      next: 0,
      previous: new T.Vector3(),
    };
  }, [hdr]);
  useEffect(
    () => () => {
      if (skyRadiance.value === sky.target.texture) skyRadiance.value = null;
      sky.target.dispose();
      grid.dispose();
    },
    [sky, grid],
  );
  useFrame(({ gl, camera, scene, clock }, dt) => {
    const still = reducedMotion();
    tideTime.value = still ? 0 : waveSeconds(mobilityNow());
    if (!LOW_QUALITY) {
      shutter.value.subVectors(camera.position, sky.previous);
      if (still || shutter.value.lengthSq() > 9) shutter.value.setScalar(0);
      else shutter.value.multiplyScalar(Math.min(0.5, 1 / (100 * dt)));
      sky.previous.copy(camera.position);
    }
    if (clock.elapsedTime < sky.next) return;
    const dome = scene.getObjectByName("TimeOfDaySky");
    if (!dome) return;
    if (!sky.scene.children.length) sky.scene.add(dome.clone());
    sky.eye.update(gl, sky.scene);
    skyRadiance.value = sky.target.texture;
    sky.next = clock.elapsedTime + (LOW_QUALITY ? 1 : 0.35);
  }, -1);
  return (
    <mesh
      name={name}
      ref={surface ?? null}
      position={position}
      rotation-x={-Math.PI / 2}
      geometry={grid}
      frustumCulled={false}
    >
      {children}
    </mesh>
  );
}
