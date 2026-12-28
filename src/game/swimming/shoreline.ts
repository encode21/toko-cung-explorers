import type { MeshStandardMaterial } from "three";

// The sea and the film running up the beach use one clock and the same foam
// pattern. Height is measured above still water, independent of avatar buoyancy.
export const tideTime = { value: 0 };
export const surfShader = `
uniform float tideTime;
float tideHash(vec2 p) {
  vec3 v=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  v+=dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z);
}
float tideNoise(vec2 p) {
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(tideHash(i),tideHash(i+vec2(1.,0.)),f.x),
             mix(tideHash(i+vec2(0.,1.)),tideHash(i+1.),f.x),f.y);
}
vec3 shoreWash(vec3 base, vec2 p, float h) {
  float t=tideTime;
  float bend=tideNoise(p*.115);
  float pulse=.5+.5*sin(t*1.34+3.6*bend+sin(p.x*.2+p.y*.27-t*.45));
  float lobe=tideNoise(p*.6+vec2(t*.13,-t*.19));
  float cells=tideNoise(p*3.6+vec2(lobe,t*.47));
  float grain=tideNoise(p*10.-vec2(t*.54,lobe));
  float edge=.225+.43*pulse+.36*(bend-.5)+.23*(lobe-.5)+.095*(cells-.5);
  float front=edge-h;
  // Damp sand remains visible behind the receding wave.
  float wet=1.-smoothstep(.62,.84,h-.22*(bend-.5)-.09*lobe);
  base*=1.-wet*.33;
  float film=max(1.-smoothstep(.04,.16,h),smoothstep(-.025,.17,front));
  vec3 shallows=vec3(.18,.56,.51)*(.84+cells*.15+lobe*.16);
  base=mix(base,shallows,film);
  float crest=1.-smoothstep(.012,.11,abs(front-.038));
  float lace=smoothstep(.32,.62,cells*.6+grain*.4);
  float residue=(1.-smoothstep(.0,.38,abs(front-.12)))*lace;
  float breaker=1.-smoothstep(.015,.14,abs(h+.65-.37*sin(t*1.34+3.*bend)-.24*lobe));
  float foam=crest*(.55+.45*lace)+residue*.63+breaker*lace*smoothstep(.3,.65,lobe);
  return mix(base,vec3(.96,1.,.97),clamp(foam,0.,.98));
}
`;

// World-space ripples line up across sand and submerged objects.
export const caustics = `
vec3 causticLight(vec2 point) {
  vec2 p=point*2.25;
  p+=.58*sin(p.yx*1.33+tideTime*.62)+.28*cos(p*1.95-tideTime*.48);
  float bands=sin(p.x+sin(p.y+tideTime*.42))+sin(p.y*1.16)+.48*cos(p.x-p.y+tideTime*.6);
  float lace=1.-smoothstep(.02,.26,abs(bands));
  float shallows=1.-smoothstep(4.,18.,length(cameraPosition.xz-point));
  return mix(vec3(1.),vec3(.75,.9,.97)+(.11*bands+.42*lace)*vec3(.65,1.,.95),shallows);
}
`;

export function beachWash(material: MeshStandardMaterial, level: number) {
  const setup = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    setup.call(material, shader, renderer);
    shader.uniforms["tideTime"] = tideTime;
    shader.uniforms["seaLevel"] = { value: level };
    shader.vertexShader =
      "varying vec3 sandPoint;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nsandPoint=vec3((modelMatrix*vec4(position,1.)).xz,position.y);",
      );
    shader.fragmentShader =
      surfShader +
      caustics +
      "varying vec3 sandPoint; uniform float seaLevel;\n" +
      shader.fragmentShader.replace(
        "#include <roughnessmap_fragment>",
        `
        #include <roughnessmap_fragment>
        float hSand=sandPoint.z-seaLevel;
        // Refract light across the seabed only while viewing it from underwater.
        if(cameraPosition.y<seaLevel && hSand<-.35){
          diffuseColor.rgb*=causticLight(sandPoint.xy);
        }
        if(hSand<1.06 && hSand>-.35){
          diffuseColor.rgb=shoreWash(diffuseColor.rgb,sandPoint.xy,hSand);
          roughnessFactor=mix(.19,roughnessFactor,smoothstep(0.,1.03,hSand));
        }
      `,
      );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <normal_fragment_maps>",
      `#include <normal_fragment_maps>
      if(hSand>-.35 && hSand<.45)
        normal=normalize(mix(viewMatrix[1].xyz,normal,smoothstep(.06,.45,hSand)));`,
    );
  };
  material.customProgramCacheKey = () => key + "-surf";
  return material;
}
