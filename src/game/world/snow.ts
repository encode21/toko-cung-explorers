import type { MeshStandardMaterial } from "three";

export const SNOW_ENABLED = false;
export const meadowColors = SNOW_ENABLED
  ? ["#dfe9e4", "#c3d3c2", "#e9f0f0", "#b9c9b4", "#d5dcd0"]
  : ["#9cb969", "#73954c", "#8daa53", "#b3c87d", "#b4ab72"];

/** Shared look of settled snow: a cool white with broad, uneven patches. */
export const snowShader = `
float snowHash(vec2 p){vec3 h=fract(p.xyx*vec3(.1031,.1030,.0973));h+=dot(h,h.yzx+33.33);return fract((h.x+h.y)*h.z);}
float snowNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(snowHash(i),snowHash(i+vec2(1,0)),f.x),mix(snowHash(i+vec2(0,1)),snowHash(i+1.),f.x),f.y);}
vec3 snowColor(vec2 p){return vec3(.77,.84,.95)*(.88+.12*snowNoise(p*.7)+.05*snowNoise(p*6.));}
/** 1 under the blanket, 0 where the ground still shows. */
float snowCover(vec2 p){return smoothstep(.13,.29,snowNoise(p*.13)*.65+snowNoise(p*.8)*.35);}
`;

/** Settle snow on the upward faces of roofs and leaves, `above` metres over the street. */
export function snowTop<M extends MeshStandardMaterial>(material: M, above = 0, amount = 0.95): M {
  if (!SNOW_ENABLED) return material;
  const setup = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    setup.call(material, shader, renderer);
    shader.vertexShader =
      "varying vec4 snowFace;\n" +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `vec3 snowNormal=normal; vec4 snowPoint=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          mat3 snowTurn=mat3(instanceMatrix);
          snowNormal/=vec3(dot(snowTurn[0],snowTurn[0]),dot(snowTurn[1],snowTurn[1]),dot(snowTurn[2],snowTurn[2]));
          snowNormal=snowTurn*snowNormal; snowPoint=instanceMatrix*snowPoint;
        #endif
        snowFace=vec4((modelMatrix*snowPoint).xyz,normalize(mat3(modelMatrix)*snowNormal).y);
        #include <project_vertex>`,
      );
    shader.fragmentShader =
      snowShader +
      "varying vec4 snowFace;\n" +
      shader.fragmentShader.replace(
        "#include <roughnessmap_fragment>",
        `diffuseColor.rgb=mix(diffuseColor.rgb,snowColor(snowFace.xz),${amount.toFixed(2)}
          *smoothstep(.5,.8,snowFace.w)*snowCover(snowFace.xz)*step(${above.toFixed(2)},snowFace.y));
        #include <roughnessmap_fragment>`,
      );
  };
  material.customProgramCacheKey = () => `${key}-snow-${above}-${amount}`;
  return material;
}
