/** @jsxImportSource @/game/jsx */
import { useSceneryModel } from "../engine/model-memory";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { AnimationMixer, type Mesh, type MeshStandardMaterial, type DataTexture } from "three";
import { reducedMotion } from "../vehicles/visual";
import { WaterMaterial } from "./WaterMaterial";
import { OCEAN_VISUAL_EXTENT, type WaterBody } from "./model";
import { WaterEffects } from "./WaterEffects";
import { OCEAN_SCALE, waveContacts } from "./wave-contact";

/** The animated grid is authored in XY. The simulation still uses the nominal waterline. */
export function Ocean({
  name,
  position,
  body,
  shore,
  depthMap,
  lagoon = false,
}: {
  name: string;
  position: [number, number, number];
  body: WaterBody;
  shore?: [number, number, number, number];
  lagoon?: boolean;
  depthMap?: DataTexture;
}) {
  const { scene, animations } = useSceneryModel("/assets/world/plane_water_low.glb");
  const horizon = lagoon
    ? 650
    : depthMap
      ? 4400
      : shore
        ? 450
        : "mountain" in body
          ? 500
          : OCEAN_VISUAL_EXTENT;
  const surface = useMemo(() => {
    const mesh = (scene.getObjectByName("water") as Mesh).clone();
    const source = mesh.material as MeshStandardMaterial;
    mesh.frustumCulled = false;
    const mixer = new AnimationMixer(mesh);
    return { mesh, source, mixer, waveAt: waveContacts(mesh, horizon) };
  }, [scene, horizon]);
  useEffect(() => {
    // Effect replay needs a fresh action after uncacheRoot removes the previous bindings.
    const waves = surface.mixer.clipAction(animations[0]!).play();
    return () => {
      waves.stop();
      surface.mixer.uncacheRoot(surface.mesh);
    };
  }, [surface, animations]);
  useFrame((_, delta) => {
    if (!reducedMotion()) surface.mixer.update(Math.min(delta, 0.1) * 0.72);
  });
  return (
    <>
      <group name={name} position={position} rotation-x={-Math.PI / 2}>
        <primitive object={surface.mesh} scale={OCEAN_SCALE} dispose={null}>
          <WaterMaterial
            body={body}
            shore={shore}
            depthMap={depthMap}
            lagoon={lagoon}
            source={surface.source}
            horizon={horizon}
          />
        </primitive>
      </group>
      <WaterEffects waveAt={surface.waveAt} renderOrder={shore ? 2 : 0} />
    </>
  );
}
