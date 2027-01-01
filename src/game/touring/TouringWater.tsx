/** @jsxImportSource @/game/jsx */
import { useEffect, useMemo, useRef } from "react";
import * as T from "three";
import { WaveGrid } from "../swimming/WaveGrid";
import { WaterEffects } from "../swimming/WaterEffects";
import { lakeScale, waveContacts } from "../swimming/wave-contact";
import { tideTime } from "../swimming/shoreline";
import { applyWaves } from "../swimming/wave-surface";
import { LAKE_Y, lakeMirror, type shoreField } from "./mirror";

export function TouringWater({
  field,
  x,
  z,
}: {
  field: ReturnType<typeof shoreField>;
  x: number;
  z: number;
}) {
  const surface = useRef<T.Mesh>(null);
  const { lake, level, map } = field;
  useEffect(() => {
    if (lake) lakeMirror.mesh = surface.current;
    return () => {
      if (lake) lakeMirror.mesh = null;
      map.dispose();
    };
  }, [lake, map]);
  const material = useMemo(() => {
    const m = new T.MeshStandardMaterial({ roughness: 0.24, metalness: 0.02 });
    m.customProgramCacheKey = () => (lake ? "patenggang" : "southern-sea");
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, {
        depthField: { value: map },
        mirrorMap: lakeMirror.map,
        mirrorAt: lakeMirror.matrix,
        mirrored: lakeMirror.amount,
      });
      shader.vertexShader =
        "varying vec2 waterXZ;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nwaterXZ=(modelMatrix*vec4(transformed,1.)).xz;",
        );
      shader.fragmentShader =
        `
        varying vec2 waterXZ;
        uniform mat4 modelMatrix;
        uniform float tideTime,mirrored;
        uniform sampler2D depthField,mirrorMap;
        uniform mat4 mirrorAt;
      ` +
        shader.fragmentShader.replace(
          "#include <color_fragment>",
          `
        #include <color_fragment>
        if(max(abs(waterXZ.x-modelMatrix[3].x),abs(waterXZ.y-modelMatrix[3].z))>431.) discard;
        float depth=(texture2D(depthField,(waterXZ/4.+.5)/216.).r*255.-64.)/40.;
        if(depth<-.32) discard;
        vec3 shallow=vec3(.065,.44,.36);
        vec3 deep=${lake ? "vec3(.008,.145,.153)" : "vec3(.003,.084,.176)"};
        diffuseColor.rgb=mix(shallow,deep,smoothstep(.02,2.,depth));`,
        );
      applyWaves(shader, lake);
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <emissivemap_fragment>",
        `
        #include <emissivemap_fragment>
        float breakLine=depth+swell.x+.084*sin(waterXZ.x*.6+waterXZ.y*.4-tideTime*1.3);
        float surf=1.-smoothstep(.04,.46,abs(breakLine-.19+.22*(grain-.5)));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.87,.98,.96),surf*smoothstep(.14,.55,grain));
      `,
      );
      if (lake)
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <fog_fragment>",
          `
        // The planar mirror has already passed through display conversion.
        if(mirrored>0.) {
          vec4 seen=mirrorAt*vec4(waterXZ.x,${LAKE_Y},waterXZ.y,1.);
          vec2 uv=seen.xy/seen.w+waveSlope*vec2(.032,.087);
          float reflection=(.045+.17*fresnel)*(1.-whitecap)*(1.-surf);
          gl_FragColor.rgb=mix(gl_FragColor.rgb,texture2D(mirrorMap,clamp(uv,.001,.999)).rgb,reflection);
        }
        #include <fog_fragment>`,
        );
    };
    return m;
  }, [lake, map]);
  useEffect(() => () => material.dispose(), [material]);
  const waveAt = useMemo(() => {
    const contact = waveContacts(level, tideTime);
    return (px: number, y: number, pz: number) => {
      const wave = contact(px, y, pz);
      return wave && (() => wave() * (lake ? lakeScale : 1));
    };
  }, [level, lake]);
  return (
    <>
      <WaveGrid
        surface={surface}
        name={lake ? "SituPatenggang" : "PantaiSelatan"}
        position={[x, level, z]}
        reach={950}
      >
        <primitive object={material} attach="material" />
      </WaveGrid>
      <WaterEffects waveAt={waveAt} renderOrder={0} />
    </>
  );
}
