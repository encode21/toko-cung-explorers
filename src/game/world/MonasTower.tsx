/** @jsxImportSource @/game/jsx */
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useMemo } from "react";
import { Mesh, type MeshStandardMaterial } from "three";
import { sceneLighting } from "../time/lighting";
import { MONAS } from "./expansion-plan";
import { Model } from "./Model";

const url = "/assets/world/monas.glb";
const night = { value: 0 };

/** Floodlights fade up the cup and shaft; the flame glows. Painted, so it costs no real lights. */
function floodlight(material: MeshStandardMaterial) {
  if (material.userData["floodlit"]) return;
  material.userData["floodlit"] = true;
  const flame = material.name === "Emas";
  material.onBeforeCompile = (shader) => {
    shader.uniforms["night"] = night;
    shader.vertexShader =
      "varying float floodY;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nfloodY=(modelMatrix*vec4(transformed,1.)).y;",
      );
    shader.fragmentShader =
      "uniform float night;varying float floodY;\n" +
      shader.fragmentShader.replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        ${
          flame
            ? "totalEmissiveRadiance+=vec3(1.,.46,.08)*.85*night;"
            : `float shaft=step(17.05,floodY)*(.16+.6*exp(-(floodY-17.)/34.));
        float cup=(1.-step(17.05,floodY))*.5*exp(-max(0.,floodY-3.)/9.);
        totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.8,.55)*(shaft+cup)*night;`
        }`,
      );
  };
  material.customProgramCacheKey = () => `monas-flood-${flame}`;
  material.needsUpdate = true;
}

export function MonasTower() {
  const { scene } = useGLTF(url);
  useMemo(
    () =>
      scene.traverse((o) => {
        if (o instanceof Mesh) floodlight(o.material as MeshStandardMaterial);
      }),
    [scene],
  );
  useFrame(() => {
    night.value = sceneLighting.street;
  });
  return <Model url={url} position={[MONAS.x, 0, MONAS.z]} />;
}
